import Link from "next/link";

export const metadata = { title: "Page not found · HOUSEofAMES" };

export default function NotFound() {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center" style={{ color: "var(--site-ink, #ffffff)" }}>
      <h1 className="mb-3 text-[26px]">This room does not exist.</h1>
      <p className="mb-8 text-[14px]">The page you are looking for has moved or is not part of the house.</p>
      <Link href="/app" className="inline-flex min-h-11 items-center rounded-full bg-white px-6 text-[14px] font-medium text-[#0c3b2e] shadow-sm">Back to the Boutique</Link>
    </div>
  );
}
