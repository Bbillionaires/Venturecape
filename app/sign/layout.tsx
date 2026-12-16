import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Review and sign",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

export default function SignLayout({ children }: { children: React.ReactNode }) {
  return <main id="main-content" className="mx-auto max-w-4xl px-4 py-10">{children}</main>;
}
