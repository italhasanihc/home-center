import { useState } from 'react';
import { motion } from 'framer-motion';
import ChairScene from '../components/ChairScene';
import { useT } from '../i18n/LanguageContext';

const FINISHES = [
  { id: 'beige', hex: '#c5b9ab' },
  { id: 'ivory', hex: '#ece2d3' },
  { id: 'taupe', hex: '#a89b8c' },
  { id: 'walnut', hex: '#5a4030' },
  { id: 'charcoal', hex: '#2a241e' },
  { id: 'gold', hex: '#b89968' },
];

const MATERIALS = ['beige', 'ivory', 'walnut', 'taupe', 'charcoal', 'gold'];

export default function Atelier() {
  const { t } = useT();
  const [finish, setFinish] = useState(FINISHES[0]);
  const [material, setMaterial] = useState('beige');

  return (
    <section id="atelier" className="relative overflow-hidden bg-[#d8cdbc] px-6 py-28 text-ink md:px-12 lg:py-36">
      <div className="absolute inset-x-12 top-0 h-px bg-ink/15" />
      <div className="absolute inset-x-12 bottom-0 h-px bg-ink/15" />

      <div className="mx-auto max-w-container">
        <div className="mb-12 grid items-end gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="mb-6 flex items-center gap-3.5 text-[0.7rem] uppercase tracking-[0.34em] text-stone-deep">
              <span className="font-display text-[1.15rem] tracking-[0.1em] text-crimson">02</span>
              <span>{t('atelier.eyebrow')}</span>
            </div>
            <h2 className="display-title max-w-[660px] text-[clamp(2.55rem,5vw,4.9rem)] leading-[1.02]">
              {t('atelier.title').split(',').map((part, i, arr) => (
                <span key={i}>
                  {i === arr.length - 1 ? <span className="italic text-stone-deep">{part}</span> : <>{part},</>}
                </span>
              ))}
            </h2>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.12 }}
            className="max-w-[420px] justify-self-start border-l border-ink/20 pl-6 text-sm leading-[1.85] text-stone-deep lg:justify-self-end"
          >
            {t('atelier.intro')}
          </motion.p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_390px] xl:gap-10">
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            className="relative min-h-[680px] overflow-hidden border border-ink/12 bg-[#1f1712] shadow-[0_34px_90px_rgba(34,24,16,0.22)]"
          >
            <img
              src="/showcase/atelier-room-backdrop.png"
              alt=""
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(20,13,9,0.18),rgba(20,13,9,0.02)_42%,rgba(20,13,9,0.28)),linear-gradient(180deg,rgba(255,246,226,0.06),rgba(28,18,12,0.18))]" />
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#160f0b]/72 to-transparent" />
            <div className="absolute inset-x-10 top-8 h-px bg-bone/20" />
            <div className="absolute inset-y-10 left-8 w-px bg-bone/18" />

            <div className="absolute inset-0 z-[1]">
              <ChairScene finishHex={finish.hex} materialId={material} />
            </div>

            <div className="absolute left-7 top-7 z-10 flex items-center gap-3 border border-bone/22 bg-ink/28 px-4 py-2 backdrop-blur-md">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-stone opacity-70" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-stone" />
              </span>
              <span className="text-[0.62rem] uppercase tracking-[0.28em] text-bone/82">
                {t('atelier.hint')}
              </span>
            </div>

            <div className="absolute bottom-7 left-7 right-7 z-10 flex flex-col gap-4 border-t border-bone/18 pt-5 text-bone md:flex-row md:items-end md:justify-between">
              <div>
                <div className="mb-2 text-[0.62rem] uppercase tracking-[0.3em] text-bone/62">
                  {t('atelier.piece.ref')}
                </div>
                <div className="font-display text-[clamp(2.1rem,4vw,4.4rem)] leading-none">
                  {t('atelier.piece.name')}
                </div>
              </div>
              <div className="flex items-center gap-3 text-right text-[0.66rem] uppercase tracking-[0.2em] text-bone/72">
                <span
                  className="h-6 w-6 border border-bone/30 shadow-[0_8px_24px_rgba(0,0,0,0.25)]"
                  style={{ background: finish.hex }}
                />
                <span>
                  {t(`mat.${finish.id}`)} / {t(`mat.${material}`)}
                </span>
              </div>
            </div>
          </motion.div>

          <motion.aside
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.12 }}
            className="border border-ink/14 bg-[#e7ded1]/88 p-7 shadow-[0_24px_70px_rgba(34,24,16,0.12)] backdrop-blur-sm lg:p-8"
          >
            <header className="border-b border-ink/12 pb-7">
              <div className="mb-3 text-[0.62rem] uppercase tracking-[0.34em] text-crimson">
                {t('atelier.piece.ref')}
              </div>
              <h3 className="font-display text-4xl leading-none text-ink">{t('atelier.piece.name')}</h3>
              <p className="mt-5 font-serif text-base italic leading-relaxed text-stone-deep">
                {t('atelier.piece.note')}
              </p>
            </header>

            <dl className="divide-y divide-ink/12 border-b border-ink/12">
              {[
                { k: 'atelier.spec.origin', v: 'atelier.spec.origin.v' },
                { k: 'atelier.spec.dim', v: 'atelier.spec.dim.v' },
                { k: 'atelier.spec.lead', v: 'atelier.spec.lead.v' },
              ].map((row) => (
                <div key={row.k} className="grid grid-cols-[1fr_auto] gap-5 py-4 text-sm">
                  <dt className="text-[0.66rem] uppercase tracking-[0.22em] text-stone-deep/70">{t(row.k)}</dt>
                  <dd className="text-right text-ink/82">{t(row.v)}</dd>
                </div>
              ))}
            </dl>

            <div className="py-7">
              <div className="mb-4 flex items-baseline justify-between">
                <div className="text-[0.66rem] uppercase tracking-[0.24em] text-stone-deep/75">{t('atelier.finish.lbl')}</div>
                <div className="font-serif text-sm italic text-stone-deep">{t(`mat.${finish.id}`)}</div>
              </div>
              <div className="grid grid-cols-6 gap-2.5">
                {FINISHES.map((f) => {
                  const isActive = finish.id === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => setFinish(f)}
                      title={t(`mat.${f.id}`)}
                      aria-label={t(`mat.${f.id}`)}
                      aria-pressed={isActive}
                      className="relative aspect-square border border-ink/15 transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
                      style={{ background: f.hex }}
                    >
                      <span className={`absolute inset-[-5px] border border-crimson transition-opacity ${isActive ? 'opacity-100' : 'opacity-0'}`} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-ink/12 py-7">
              <div className="mb-4 text-[0.66rem] uppercase tracking-[0.24em] text-stone-deep/75">{t('atelier.material.lbl')}</div>
              <div className="grid grid-cols-2 gap-2">
                {MATERIALS.map((m) => {
                  const isActive = material === m;
                  return (
                    <button
                      key={m}
                      onClick={() => setMaterial(m)}
                      aria-pressed={isActive}
                      className={`border px-3 py-3 text-[0.68rem] uppercase tracking-[0.18em] transition-all duration-200 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson
                        ${isActive
                          ? 'border-crimson bg-crimson/7 text-crimson'
                          : 'border-ink/14 bg-paper/35 text-ink/75 hover:border-ink/35 hover:bg-paper/70'}`}
                    >
                      {t(`mat.${m}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            <button className="group relative mt-1 inline-flex w-full items-center justify-between overflow-hidden border border-ink px-6 py-5 text-[0.7rem] uppercase tracking-[0.3em] text-ink transition-all duration-500 hover:border-crimson active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson">
              <span className="absolute inset-0 translate-y-full bg-crimson transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0" />
              <span className="relative z-10 group-hover:text-bone">{t('atelier.cta')}</span>
              <span className="relative z-10 transition-transform duration-500 group-hover:translate-x-1.5 group-hover:text-bone">&rarr;</span>
            </button>
          </motion.aside>
        </div>
      </div>
    </section>
  );
}
