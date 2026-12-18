import AppAccountShell from "@/components/AppAccountShell";
import { LEGAL, contactLines } from "@/lib/legal-details";

export type LegalSection = { title: string; text?: string[]; list?: string[]; contact?: boolean };

/** One quiet layout for the Terms, Privacy and Our standards pages: an opening line, numbered sections, who to contact. */
export default function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: LegalSection[] }) {
  return (
    <AppAccountShell title={title}>
      <div className="ames-editorial-copy">
        <p className="ames-editorial-intro">{intro}</p>
        {sections.map((s, i) => (
          <section key={s.title}>
            <h2 className="font-bold mb-1">{i + 1}. {s.title}</h2>
            {s.text?.map(p => <p key={p} className="mt-1">{p}</p>)}
            {s.list && <ul className="list-disc ml-4 mt-1 space-y-0.5">{s.list.map(l => <li key={l}>{l}</li>)}</ul>}
            {s.contact && contactLines().map(l => <p key={l} className="mt-1 font-medium">{l}</p>)}
          </section>
        ))}
        <p>Last updated: {LEGAL.updated}</p>
      </div>
    </AppAccountShell>
  );
}
