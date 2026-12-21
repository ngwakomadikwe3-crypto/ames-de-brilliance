import HouseWordmark from '@/components/HouseWordmark';
import AccessCodeForm from '@/components/AccessCodeForm';

export const metadata = { title: 'HOUSEofAMES · By invitation', robots: { index: false, follow: false } };

/** The door for anyone without an invitation: HOUSEofAMES is private. */
export default async function PrivatePage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const { invite } = await searchParams;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center text-white">
      <HouseWordmark size={22} />
      <h1 className="text-3xl">By invitation</h1>
      <p className="max-w-md text-sm">HOUSEofAMES is open to invited guests. Enter your access code, or open the invitation link you were sent.</p>
      <AccessCodeForm />
      {invite === 'invalid' && <p role="alert" className="max-w-md text-sm">That invitation link is no longer valid. Ask the House for a new one.</p>}
    </main>
  );
}
