import { notFound } from 'next/navigation';
import GlbView from './GlbView';
// Model inspection: one GLB, centred, seen from a fixed view (?view=front|back|left|right|top|three). Development only.
export default async function Page({ searchParams }: { searchParams: Promise<{ src?: string; view?: string; zoom?: string; up?: string }> }) {
  if (process.env.NODE_ENV !== 'development') notFound();
  const { src = '', view = 'front', zoom = '1', up = 'z' } = await searchParams;
  return <GlbView src={src} view={view} zoom={Number(zoom)} up={up} />;
}
