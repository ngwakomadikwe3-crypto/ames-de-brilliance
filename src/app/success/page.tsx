import Link from 'next/link';

export default function SuccessPage() {
  return (
    <div className="px-4 md:px-6 py-16 max-w-lg mx-auto w-full text-center">
      <div className="rounded-2xl border border-border p-8">
        <p className="text-[13px] font-bold mb-3">Your mandate has been received.</p>
        <p className="text-[12px] text-muted mb-6">Our desk responds within one business day.</p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center px-5 rounded-full bg-white text-[#0c3b2e] border border-[#0c3b2e]/15 shadow-sm text-[13px] font-medium"
        >
          Back to stock
        </Link>
      </div>
    </div>
  );
}
