import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "./env";
import { pool, q, q1 } from "@/lib/server/db";
import { createAdmin } from "@/lib/server/admin-users";
import * as ops from "@/lib/server/admin-ops";

describe.skipIf(!hasDb)("CMS workflow (database)", () => {
  let owner: string, editor: string;
  beforeAll(async () => {
    owner = await createAdmin("cms-owner@example.test", "Owner", "correct horse battery staple", ["owner"]);
    editor = await createAdmin("cms-editor@example.test", "Editor", "correct horse battery staple", ["editor"]);
  });
  afterAll(async () => { await pool().end(); });

  it("imports all repository pages as draft revisions, idempotently", async () => {
    const first = await ops.importContentFromFiles(owner);
    expect(first.created).toBe(59);
    const again = await ops.importContentFromFiles(owner);
    expect(again).toEqual({ created: 0, revised: 0 });
    const published = await q1<{ n: string }>("select count(*) as n from content_pages where status = 'published'");
    expect(published!.n).toBe("0");
  });

  it("blocks compliance approval while external references are unverified, and publication without all approvals", async () => {
    const p = await q1<{ id: string }>("select id from content_pages where kind = 'service' order by slug limit 1");
    await ops.approveContent(owner, p!.id, "founder");
    await ops.approveContent(editor, p!.id, "editorial");
    await expect(ops.approveContent(owner, p!.id, "compliance")).rejects.toThrow(/references must be verified/);
    await expect(ops.publishContent(owner, p!.id, null)).rejects.toThrow(/approvals are all required/);
  });

  it("publishes only after three approvals; a new revision resets approvals", async () => {
    const p = await q1<{ id: string; frontmatter: { externalReferences: { verified: boolean }[] }; body_md: string }>(
      "select p.id, r.frontmatter, r.body_md from content_pages p join content_revisions r on r.id = p.current_revision_id where p.kind = 'hub' order by p.slug limit 1");
    const fm = { ...p!.frontmatter, externalReferences: p!.frontmatter.externalReferences.map((r) => ({ ...r, verified: true })) };
    await ops.saveRevision(owner, p!.id, JSON.stringify(fm), p!.body_md);
    for (const k of ["founder", "editorial", "compliance"] as const) await ops.approveContent(k === "editorial" ? editor : owner, p!.id, k);
    const approved = await q1<{ status: string }>("select status from content_pages where id = $1", [p!.id]);
    expect(approved!.status).toBe("approved");
    await ops.publishContent(owner, p!.id, null);
    expect((await q1<{ status: string }>("select status from content_pages where id = $1", [p!.id]))!.status).toBe("published");
    await ops.saveRevision(owner, p!.id, JSON.stringify(fm), p!.body_md + "\n\nEdited.");
    const after = await q1<{ status: string; founder_approved_at: Date | null }>("select status, founder_approved_at from content_pages where id = $1", [p!.id]);
    expect(after).toEqual({ status: "draft", founder_approved_at: null });
    await expect(q("update content_revisions set body_md = 'x' where page_id = $1", [p!.id])).rejects.toThrow();
  });
});
