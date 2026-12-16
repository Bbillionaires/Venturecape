import Link from "next/link";
export default function NotFound() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-24 text-center">
      <h1 className="font-display text-4xl text-white">Page not found</h1>
      <p className="mt-3 text-muted">This page doesn&apos;t exist or isn&apos;t published yet.</p>
      <Link href="/" className="btn-gold mt-6">Go home</Link>
    </section>
  );
}
