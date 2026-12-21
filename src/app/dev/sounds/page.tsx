import { notFound } from 'next/navigation';
import SoundBoard from './SoundBoard';
// Sound board: every jewellery sound (jewellery-sound.ts), one button each, to hear and tune them. Development only.
export default function Sounds() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <SoundBoard />;
}
