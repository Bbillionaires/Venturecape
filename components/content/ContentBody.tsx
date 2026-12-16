import { renderMarkdown } from "@/lib/content/markdown";

export function ContentBody({ markdown }: { markdown: string }) {
  const { html, headings } = renderMarkdown(markdown);
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_16rem]">
      <div className="prose-vc min-w-0" dangerouslySetInnerHTML={{ __html: html }} />
      {headings.length > 2 && (
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-24 text-sm">
            <p className="font-semibold text-white">On this page</p>
            <ul className="mt-3 space-y-2 text-muted">
              {headings.filter((h) => h.level === 2).map((h) => (
                <li key={h.id}><a href={`#${h.id}`} className="hover:text-gold-light">{h.text}</a></li>
              ))}
            </ul>
          </div>
        </nav>
      )}
    </div>
  );
}

export function Faqs({ faqs }: { faqs: { q: string; a: string }[] }) {
  if (!faqs.length) return null;
  return (
    <section aria-labelledby="faq-heading" className="mt-12">
      <h2 id="faq-heading" className="font-display text-2xl text-gold-light">Frequently asked questions</h2>
      <div className="mt-4 divide-y divide-white/10 rounded-xl border border-white/10">
        {faqs.map((f) => (
          <details key={f.q} className="group p-4">
            <summary className="cursor-pointer font-semibold text-white">{f.q}</summary>
            <p className="mt-2 text-ink/80">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function References({ refs }: { refs: { title: string; url: string }[] }) {
  if (!refs.length) return null;
  return (
    <section aria-labelledby="refs-heading" className="mt-10">
      <h2 id="refs-heading" className="text-lg font-semibold text-white">External references</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
        {refs.map((r) => (
          <li key={r.url}><a href={r.url} rel="noopener noreferrer" target="_blank" className="underline hover:text-gold-light">{r.title}</a></li>
        ))}
      </ul>
    </section>
  );
}
