'use client';
// Stone stories on the Gemstones page (Dec 2026): the stone of the month, a birthstone finder, and a short quiz that
// teaches what sets the house's stones apart. Each stone links to a collection set in it.
import { useEffect, useState } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';
import { BIRTHSTONES, stoneOfMonth } from '../lib/house-week';
import { STONE_TINT } from '../lib/house-stones';
import { PER_DAY, questionsForDay, quizDay, quizScore, readStreak, readToday, saveToday, type QuizQuestion } from '../lib/stone-quiz';

const swatch = (stone: string) => ({ background: `radial-gradient(circle at 35% 30%, #ffffff, ${STONE_TINT[stone] ?? '#e8eef5'} 58%, rgba(0,0,0,.35))` });
const setLink = (stone: string) => `/app?category=collections&creation=&stone=${encodeURIComponent(stone)}`;

function StoneCard({ month, stone, note, label }: { month: string; stone: string; note: string; label: string }) {
  const { t } = useAtelierLanguage();
  return (
    <div className="flex items-center gap-4 rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.16)' }} data-stone-card={stone}>
      <span aria-hidden className="h-16 w-16 shrink-0 rounded-full" style={swatch(stone)} />
      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-[0.16em] opacity-80">{t(label)} · {t(month)}</p>
        <p className="text-[19px]" style={{ fontFamily: 'var(--font-satoshi)' }}>{t(stone)}</p>
        <p className="text-[12px] opacity-90">{t(note)}</p>
        <a href={setLink(stone)} className="mt-2 inline-flex min-h-9 items-center rounded-full px-4 text-[12px] font-medium" style={{ background: '#ffffff', color: '#0c3b2e' }}>{t('Set a collection in')} {t(stone)}</a>
      </div>
    </div>
  );
}

/** Know your stones: five questions a day from the bank of over a thousand, the same five for everyone that day. */
function Quiz() {
  const { t } = useAtelierLanguage();
  const [day, setDay] = useState<number | null>(null), [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [at, setAt] = useState(0), [answers, setAnswers] = useState<number[]>([]), [streak, setStreak] = useState(0);
  useEffect(() => {   // the customer's own date, so this runs in the browser only
    const d = quizDay(), saved = readToday(d), qs = questionsForDay(d);
    queueMicrotask(() => { setDay(d); setQuestions(qs); setAnswers(saved.answers); setStreak(readStreak(d));
      setAt(Math.min(saved.answers.filter(a => a !== undefined).length, PER_DAY - 1)); });
  }, []);
  if (day === null || !questions.length) return <div className="min-h-40 rounded-2xl" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.16)' }} data-stone-quiz aria-busy />;
  const q = questions[at], picked = answers[at], done = answers.filter(a => a !== undefined).length === PER_DAY;
  const score = quizScore(answers, questions);
  const choose = (i: number) => {
    if (picked !== undefined) return;
    const next = [...answers]; next[at] = i; setAnswers(next); saveToday(next, day);
    if (next.filter(a => a !== undefined).length === PER_DAY) setStreak(readStreak(day));
  };
  return (
    <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.16)' }} data-stone-quiz data-quiz-day={day}>
      <div className="flex items-center justify-between text-[11px] opacity-85"><span>{t('Know your stones')} · {t("Today's five")} · {at + 1}/{PER_DAY}</span>{streak > 0 && <span data-quiz-streak>{t('Days in a row')}: {streak}</span>}</div>
      <p className="mt-2 text-[16px]" style={{ fontFamily: 'var(--font-satoshi)' }}>{t(q.question)}</p>
      <div className="mt-3 grid gap-2">
        {q.choices.map((c, i) => {
          const state = picked === undefined ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : '';
          return <button key={c} type="button" onClick={() => choose(i)} disabled={picked !== undefined} aria-pressed={picked === i} data-quiz-choice={state || undefined}
            className="min-h-11 rounded-full px-4 text-left text-[13px]" style={{ background: state === 'right' ? '#ffffff' : 'rgba(0,0,0,0.22)', color: state === 'right' ? '#0c3b2e' : '#ffffff',
              border: `1px solid ${state === 'wrong' ? 'rgba(255,170,170,0.9)' : 'rgba(255,255,255,0.28)'}` }}>
            {state === 'right' ? '✓ ' : state === 'wrong' ? '✗ ' : ''}{t(c)}</button>;
        })}
      </div>
      {picked !== undefined && <p className="mt-3 text-[12px]" role="status">{t(picked === q.answer ? 'Right.' : 'Not quite.')} {t(q.why)}</p>}
      <div className="mt-3 flex items-center justify-end gap-2">
        {at > 0 && <button type="button" onClick={() => setAt(at - 1)} className="min-h-10 rounded-full px-4 text-[13px]" style={{ border: '1px solid rgba(255,255,255,0.4)', color: '#ffffff' }}>{t('Back')}</button>}
        {picked !== undefined && at < PER_DAY - 1 && <button type="button" onClick={() => setAt(at + 1)} className="min-h-10 rounded-full px-5 text-[13px] font-medium" style={{ background: '#ffffff', color: '#0c3b2e' }}>{t('Next')}</button>}
        {done && at === PER_DAY - 1 && <p className="mr-auto self-center text-[13px]" data-quiz-score>{t('You scored')} {score}/{PER_DAY} {t('today')}. {t('Five new questions tomorrow.')}</p>}
      </div>
    </div>
  );
}

export default function StoneStories() {
  const { t } = useAtelierLanguage();
  const month = stoneOfMonth();
  const [born, setBorn] = useState<number | null>(null);
  return (
    <section className="mx-auto mt-10 grid max-w-3xl gap-4" aria-label={t('Stone stories')} data-stone-stories>
      <StoneCard month={month.month} stone={month.stone} note={month.note} label="Stone of the month" />
      <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.16)' }} data-birthstones>
        <p className="text-[16px]" style={{ fontFamily: 'var(--font-satoshi)' }}>{t('Find a birthstone')}</p>
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
          {BIRTHSTONES.map((b, i) => <button key={b.month} type="button" onClick={() => setBorn(i)} aria-pressed={born === i}
            className="min-h-10 rounded-full text-[12px]" style={{ background: born === i ? '#ffffff' : 'rgba(0,0,0,0.22)', color: born === i ? '#0c3b2e' : '#ffffff', border: '1px solid rgba(255,255,255,0.28)' }}>{t(b.month.slice(0, 3))}</button>)}
        </div>
        {born !== null && <div className="mt-3"><StoneCard month={BIRTHSTONES[born].month} stone={BIRTHSTONES[born].stone} note={BIRTHSTONES[born].note} label="Birthstone" /></div>}
      </div>
      <Quiz />
    </section>
  );
}
