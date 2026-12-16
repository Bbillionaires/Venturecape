import Link from "next/link";
import { PageHero, Section } from "@/components/site/PageShell";
import { SITE } from "@/lib/site";

export const metadata = { title: "Application received", robots: { index: false, follow: false } };

export default async function ConfirmationPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  const valid = typeof ref === "string" && /^VC-\d{6}-[A-Z0-9]{6}$/.test(ref);
  return (
    <>
      <PageHero eyebrow="Confirmation" title="Application received" />
      <Section>
        <div className="card max-w-3xl space-y-4 p-6" data-testid="confirmation">
          {valid ? <p className="text-lg">Your reference ID is <strong className="font-mono text-gold-light">{ref}</strong>. Keep it safe.</p> : <p>Thank you for applying.</p>}
          <h2 className="font-display text-xl text-white">What happens next</h2>
          <ol className="list-decimal space-y-2 pl-5 text-ink/85">
            <li>A person reviews your application, including identity, authority and compliance screening.</li>
            <li>If there&apos;s a fit, we&apos;ll contact you to discuss scope and next steps.</li>
            <li>Proposals: {SITE.proposalsEmail ? <>email them to <a className="underline" href={`mailto:${SITE.proposalsEmail}`}>{SITE.proposalsEmail}</a> with your reference ID in the subject line.</> : <>we&apos;ll send you the secure address for proposals once your application is reviewed. Always include your reference ID.</>} Nothing is shared with any third party until you approve it.</li>
          </ol>
          <p className="text-sm text-muted">Applying does not create any agreement or guarantee.</p>
          <Link href="/" className="btn-outline">Back to home</Link>
        </div>
      </Section>
    </>
  );
}
