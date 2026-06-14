/* =====================================================================
   Footer.jsx
   ---------------------------------------------------------------------
   Minimal luxury footer — strips the old Houses / Atelier / Visit
   columns and replaces them with a single quiet brand block:

     [chevron]  HOME CENTER
                ALHASANI

     11 Branches across Iraq · Since 1999

     [ Request Consultation ]   [ Visit our nearest branch ]

     ─────────────────────────────────────────────
     © MMXXVI · Al Hasani Group     Composed with intention

   Anchors: id="visit" so the navbar's "Visit" link still scrolls here.
   The CTAs are simple anchors — wire them up to the Consultation modal
   or a /branches page when those exist.
   ===================================================================== */

import Chevron from '../components/Chevron';
import { useT } from '../i18n/LanguageContext';

export default function Footer() {
  const { t } = useT();
  return (
    <footer
      id="visit"
      className="bg-ink-deep text-bone py-24 px-12 border-t border-stone/20"
    >
      <div className="max-w-container mx-auto text-center">
        {/* Brand lockup — chevron + wordmark, centred */}
        <div className="inline-flex items-center gap-4 mb-8">
          <span className="text-crimson">
            <Chevron size={18} className="" />
          </span>
          <span className="flex flex-col gap-1.5 leading-none">
            <span className="font-display text-2xl tracking-editorial text-stone">
              {t('brand.main')}
            </span>
            <span className="font-sans text-[0.6rem] tracking-[0.5em] text-stone/65">
              {t('brand.sub')}
            </span>
          </span>
        </div>

        {/* Legacy line — branches + year, set on one quiet line */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-10 text-stone-soft/80">
          <span className="font-display text-base tracking-[0.18em]">
            {t('ft.branches')}
          </span>
          <span className="text-crimson/60">·</span>
          <span className="font-serif italic text-base">
            {t('ft.since')}
          </span>
        </div>

        {/* Two CTAs — primary (crimson sweep) + secondary (ghost outline) */}
        <div className="inline-flex flex-wrap items-center justify-center gap-3 mb-16">
          <a
            href="#planner"
            className="relative overflow-hidden group inline-flex items-center gap-3 px-8 py-4 border border-bone text-bone text-[0.7rem] tracking-[0.35em] uppercase transition-all duration-500 hover:tracking-[0.42em]"
          >
            <span className="absolute inset-0 bg-crimson translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" />
            <span className="relative z-10">{t('ft.cta.consult')}</span>
            <span className="relative z-10 transition-transform duration-500 group-hover:translate-x-1.5">→</span>
          </a>

          <a
            href="mailto:concierge@alhasani.iq"
            className="inline-flex items-center gap-3 px-8 py-4 border border-stone/40 text-stone-soft text-[0.7rem] tracking-[0.35em] uppercase transition-all duration-500 hover:border-bone hover:text-bone hover:tracking-[0.4em]"
          >
            <span>{t('ft.cta.visit')}</span>
            <span>→</span>
          </a>
        </div>

        {/* Quiet contact line — email + address as plain copy */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-x-5 gap-y-2 text-[0.78rem] text-stone-soft/65 mb-10">
          <a
            href="mailto:concierge@alhasani.iq"
            className="hover:text-crimson-soft transition-colors duration-300"
          >
            concierge@alhasani.iq
          </a>
          <span className="hidden sm:inline text-stone/30">·</span>
          <span>{t('ft.visit.addr')}</span>
        </div>

        {/* Hairline */}
        <div className="w-full h-px bg-stone/12 mb-6" />

        {/* Bottom strip — copyright + coda */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[0.65rem] tracking-[0.25em] uppercase text-stone/45">
          <span>{t('ft.copyright')}</span>
          <span className="italic normal-case tracking-[0.1em] text-stone/55 font-serif">
            {t('ft.coda')}
          </span>
        </div>
      </div>
    </footer>
  );
}
