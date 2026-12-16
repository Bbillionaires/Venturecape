export type AdminRole = "owner" | "admin" | "legal" | "compliance" | "editor" | "viewer";

export type Permission =
  | "applications.read" | "applications.write"
  | "network.read" | "network.write"
  | "formula.read" | "formula.approve"
  | "compliance.write"
  | "ai.run" | "legal.verify"
  | "agreements.draft" | "agreements.approve" | "agreements.countersign"
  | "content.edit" | "content.approve.founder" | "content.approve.editorial" | "content.approve.compliance" | "content.publish"
  | "audit.read" | "settings.write" | "admins.manage";

const ALL: Permission[] = [
  "applications.read", "applications.write", "network.read", "network.write", "formula.read", "formula.approve",
  "compliance.write", "ai.run", "legal.verify", "agreements.draft", "agreements.approve", "agreements.countersign",
  "content.edit", "content.approve.founder", "content.approve.editorial", "content.approve.compliance", "content.publish",
  "audit.read", "settings.write", "admins.manage",
];

/** Least privilege. Only the owner approves formulas/agreements, countersigns, and gives founder content approval. */
export const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  owner: ALL,
  admin: ["applications.read", "applications.write", "network.read", "network.write", "formula.read", "ai.run", "agreements.draft", "content.edit", "content.publish", "audit.read"],
  legal: ["applications.read", "formula.read", "ai.run", "legal.verify", "agreements.draft", "content.approve.compliance", "audit.read"],
  compliance: ["applications.read", "network.read", "formula.read", "compliance.write", "ai.run", "content.approve.compliance", "audit.read"],
  editor: ["content.edit", "content.approve.editorial"],
  viewer: ["applications.read", "network.read", "formula.read"],
};

export function hasPermission(roles: AdminRole[], p: Permission): boolean {
  return roles.some((r) => ROLE_PERMISSIONS[r]?.includes(p));
}
