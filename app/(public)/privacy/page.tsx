import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { DraftBanner, PageHero, Section } from "@/components/site/PageShell";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Privacy Notice",
  description: "How VentureCape collects, uses, protects and retains information submitted through TheVentureCape.com.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Privacy", href: "/privacy" }]} /></Section>
      <DraftBanner what="privacy notice (pending legal review)" />
      <PageHero eyebrow="Privacy" title="Privacy notice" />
      <Section>
        <div className="prose-vc max-w-3xl">
          <p>This notice explains how {SITE.name}, a division of {SITE.parent}, handles information submitted through this website.</p>
          <h2>What we collect</h2>
          <ul>
            <li><strong>Country choice</strong> — stored only in your browser (local storage) with a timestamp. We never infer it from your IP address.</li>
            <li><strong>Applications</strong> — business, contact, authority and financial details you provide, plus the opportunity description.</li>
            <li><strong>Network applications</strong> — your name, role, contact details, relationship types, resources and reach.</li>
            <li><strong>Signing records</strong> — typed name, authentication evidence, acknowledgments, timestamps and a document hash.</li>
            <li><strong>Security data</strong> — a keyed hash of your IP address (not the address itself) for rate limiting and fraud prevention.</li>
            <li><strong>Analytics</strong> — first-party, cookieless events (page type, selected country code). Disabled when your browser sends Do Not Track or Global Privacy Control.</li>
          </ul>
          <h2>How we use it</h2>
          <p>To review applications, verify identity and authority, screen for compliance, prepare personalized schedules, make authorized
          introductions and maintain legally required records. We do not sell personal information and we never publish a directory of
          our network.</p>
          <h2>Security</h2>
          <p>Data is stored in access-controlled databases with row-level security, sensitive fields are encrypted, administrative access
          requires multi-factor authentication, and access is logged in an append-only audit trail.</p>
          <h2>Retention and your rights</h2>
          <p>We keep application data while it is relevant to an engagement and as required by law; executed agreements are retained for
          the period required by applicable law. Depending on where you live, you may have rights to access, correct or delete your data.
          {SITE.contactEmail ? <> Contact <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.</> : " Contact details will be published here once our mailbox is configured."}</p>
        </div>
      </Section>
    </>
  );
}
