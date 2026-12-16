import type { ReactNode } from "react";
import Link from "next/link";

export function PageHero({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <section className="mx-auto max-w-5xl px-4 pb-8 pt-14 sm:pt-20">
      {eyebrow && <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold">{eyebrow}</p>}
      <h1 className="mt-3 font-display text-4xl leading-tight text-white sm:text-5xl">{title}</h1>
      {children && <div className="mt-5 max-w-3xl text-lg text-ink/85">{children}</div>}
    </section>
  );
}

export function Section({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`mx-auto max-w-5xl px-4 py-8 ${className}`}>{children}</section>;
}

export function DraftBanner({ what = "page" }: { what?: string }) {
  return (
    <div role="note" className="mx-auto mt-6 max-w-5xl rounded-xl border border-amber-400/50 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
      <strong>Draft preview.</strong> This {what} has not yet completed founder, editorial and compliance approval. It is not
      indexed by search engines and may change.
    </div>
  );
}

export function CtaBand({ title = "Ready to explore an opportunity?" }: { title?: string }) {
  return (
    <section className="mx-auto my-12 max-w-5xl px-4">
      <div className="card flex flex-col items-start gap-5 p-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl text-white">{title}</h2>
          <p className="mt-2 text-muted">Minimum opportunity USD 250,000. Every engagement is reviewed by a person before any terms are offered.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/find-an-opportunity" className="btn-gold">Find an Opportunity</Link>
          <Link href="/network" className="btn-outline">Join Our Network</Link>
        </div>
      </div>
    </section>
  );
}
