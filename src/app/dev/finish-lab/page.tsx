import { notFound } from 'next/navigation';
import EngineJewelryViewer from '@/components/EngineJewelryViewer';
// Finish lab: one piece on the AMES emerald stage, the camera and turn set by the review script (?lab), to compare the
// studio finish with reference films frame for frame. Development only.
export default async function FinishLab({ searchParams }: { searchParams: Promise<{ src?: string; h?: string; finish?: string }> }) {
  if (process.env.NODE_ENV !== 'development') notFound();
  const { src = '/ames-engine/jewellery-samples/stone-emerald-mixed-ring.gltf?metal=gold', h = '100dvh', finish } = await searchParams;
  return <div className="ames-app-shell" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }} data-finish-lab>
    <div style={{ width: '100%', height: h }}><EngineJewelryViewer key={src} src={src} alt="Finish lab" autoLoad opticsProfile="mounted-gem-studio" cameraPreset="three_quarter" finish={finish === 'studio' ? 'studio' : finish === 'photo' ? 'photo' : undefined} turntableEnabled={false} style={{ width: '100%', height: '100%' }} /></div>
  </div>;
}
