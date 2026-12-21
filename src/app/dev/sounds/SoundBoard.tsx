'use client';
import { chain, clasp, crystal, jingle, tink, ticking, type SoundMetal } from '@/lib/jewellery-sound';

const METALS: SoundMetal[] = ['platinum', 'white', 'yellow', 'rose', 'silver', 'steel'];
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Every sound in turn, with a pause between: what the recording in the review is made from. */
async function playAll() {
  for (const m of METALS) { tink(m, 0.8); await wait(700); }
  crystal(); await wait(600); crystal(); await wait(700);
  for (const s of [0.3, 0.6, 1]) { chain('yellow', s); await wait(650); }
  jingle('white', 0.6); await wait(700);
  clasp('yellow'); await wait(900);
  let on = true; const stop = ticking(() => on); await wait(2000); on = false; stop();
}

export default function SoundBoard() {
  const b = 'rounded-full bg-white px-4 py-2 text-sm text-[#0b3b30]';
  return <main className="ames-app-shell grid min-h-dvh place-items-center p-6 text-white">
    <div className="flex max-w-md flex-wrap justify-center gap-3">
      {METALS.map(m => <button key={m} className={b} onClick={() => tink(m)}>Tink · {m}</button>)}
      <button className={b} onClick={() => crystal()}>Stone</button>
      <button className={b} onClick={() => chain('yellow', 0.6)}>Chain</button>
      <button className={b} onClick={() => jingle('white')}>Earrings</button>
      <button className={b} onClick={() => clasp('yellow')}>Clasp</button>
      <button className={b} data-play-all onClick={() => void playAll()}>Play all</button>
    </div>
  </main>;
}
