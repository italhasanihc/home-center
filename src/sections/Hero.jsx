/* =====================================================================
   Hero.jsx
   ---------------------------------------------------------------------
   Full-bleed maison opening. Art direction notes:

     · ONE dominant statement (the Italiana headline), everything else
       subordinate — the luxury houses (RH, Minotti, Poliform) never
       let two elements fight.
     · The official Home Center logo anchors the brand column — it is
       designed for dark grounds, and the hero is the site's dark room.
     · The image settles in slowly (2.4s scale glide) instead of
       popping; frame hairlines draw themselves; content rises in a
       quiet stagger. Nothing bounces, nothing loops except the
       scroll cue.
     · CTAs never shift layout on hover — fill sweeps and the arrow
       glides, the box itself stays put.
   ===================================================================== */

import { motion, useReducedMotion } from 'framer-motion';
import { useT } from '../i18n/LanguageContext';

const EASE = [0.16, 1, 0.3, 1];

function FrameLine({ className, axis = 'x', delay = 0.3 }) {
  return (
    <motion.div
      className={`${className} ${axis === 'x' ? 'origin-left rtl:origin-right' : 'origin-top'}`}
      initial={{ [axis === 'x' ? 'scaleX' : 'scaleY']: 0 }}
      animate={{ [axis === 'x' ? 'scaleX' : 'scaleY']: 1 }}
      transition={{ duration: 1.6, delay, ease: EASE }}
    />
  );
}

export default function Hero() {
  const { t } = useT();
  const reduce = useReducedMotion();

  return (
    <section className="relative min-h-screen overflow-hidden bg-ink text-bone">
      {/* ── Image: slow settle-in, layered scrims for readability ── */}
      <div className="absolute inset-0 z-0">
        <motion.img
          src="/malta/room-03.jpeg"
          alt=""
          initial={reduce ? false : { scale: 1.12, opacity: 0.4 }}
          animate={{ scale: 1.03, opacity: 1 }}
          transition={{ duration: 2.4, ease: EASE }}
          className="h-full w-full object-cover object-[58%_50%] will-change-transform"
        />
        {/* lateral scrim — deepest behind the brand column */}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(20,17,14,0.93)_0%,rgba(20,17,14,0.72)_30%,rgba(20,17,14,0.42)_58%,rgba(20,17,14,0.68)_100%)] rtl:bg-[linear-gradient(270deg,rgba(20,17,14,0.93)_0%,rgba(20,17,14,0.72)_30%,rgba(20,17,14,0.42)_58%,rgba(20,17,14,0.68)_100%)]" />
        {/* vertical scrim — settles the headline zone */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,17,14,0.42)_0%,rgba(20,17,14,0.06)_40%,rgba(20,17,14,0.85)_100%)]" />
        {/* breath of vignette so the corners never glare */}
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_68%_32%,transparent_52%,rgba(20,17,14,0.4)_100%)]" />
      </div>

      {/* ── Editorial frame, drawing itself on load ── */}
      <FrameLine axis="x" delay={0.5} className="absolute inset-x-6 md:inset-x-12 top-[96px] h-px bg-bone/22" />
      <FrameLine axis="x" delay={0.7} className="absolute inset-x-6 md:inset-x-12 bottom-12 md:bottom-20 h-px bg-bone/22" />
      <FrameLine axis="y" delay={0.5} className="absolute left-6 md:left-12 inset-y-0 w-px bg-bone/20" />
      <FrameLine axis="y" delay={0.7} className="absolute right-6 md:right-12 inset-y-0 w-px bg-bone/20" />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-container flex-col justify-end px-6 pb-20 pt-32 md:px-12 md:pb-28 lg:px-16">
        <div className="grid items-end gap-14 lg:grid-cols-[minmax(260px,0.78fr)_minmax(0,1.52fr)] lg:gap-16 xl:gap-24">

          {/* ── Brand column — the official mark, then silence ── */}
          <motion.aside
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, delay: 0.55, ease: EASE }}
            className="relative max-w-[340px] pb-2"
          >
            <img
              src="/brand/homecenter-logo.png"
              alt={`${t('brand.main')} — ${t('brand.sub')}`}
              draggable={false}
              className="h-auto w-[min(70vw,252px)] select-none"
            />
            <div className="mt-9 h-px w-24 bg-gradient-to-r from-crimson to-transparent rtl:bg-gradient-to-l" />
            <p className="mt-7 text-[0.65rem] uppercase leading-[2] tracking-[0.38em] rtl:tracking-normal text-stone">
              {t('hero.eyebrow')}
            </p>
            <p className="mt-4 max-w-[300px] text-sm font-light leading-[1.9] text-bone/64">
              {t('hero.sub')}
            </p>
          </motion.aside>

          {/* ── The statement ── */}
          <div className="max-w-[780px] lg:justify-self-end">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.8, ease: EASE }}
              className="mb-8 flex items-center gap-4 text-[0.66rem] uppercase tracking-[0.45em] rtl:tracking-[0.05em] text-stone"
            >
              <span className="h-px w-14 bg-crimson" />
              <span>{t('hero.kicker')}</span>
            </motion.div>

            <h1 className="display-title max-w-[700px] text-[clamp(2.85rem,5.9vw,5.9rem)] leading-[1.03]">
              <span className="block overflow-hidden pb-1">
                <motion.span
                  className="block"
                  initial={{ y: '112%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1.2, delay: 0.95, ease: EASE }}
                >
                  {t('hero.title.l1')}
                </motion.span>
              </span>
              <span className="block overflow-hidden pb-1">
                <motion.span
                  className="block italic text-stone"
                  initial={{ y: '112%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1.2, delay: 1.12, ease: EASE }}
                >
                  {t('hero.title.l2')}
                </motion.span>
              </span>
            </h1>

            {/* ── CTAs — fills sweep, arrows glide, boxes never move ── */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 1.35, ease: EASE }}
              className="mt-11 flex flex-col gap-5 border-s border-bone/22 ps-6 md:flex-row md:items-center md:gap-4"
            >
              <a
                href="#rooms"
                className="group relative inline-flex w-fit items-center justify-center gap-3 overflow-hidden border border-bone/90 px-9 py-[1.05rem] text-[0.67rem] uppercase tracking-[0.34em] rtl:tracking-normal text-bone transition-colors duration-500 hover:border-crimson focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
              >
                <span className="absolute inset-0 translate-y-full bg-crimson transition-transform duration-[560ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0" />
                <span className="relative z-10">{t('hero.cta.primary')}</span>
                <span className="relative z-10 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-1.5" aria-hidden="true">&rarr;</span>
              </a>

              <a
                href="#planner"
                className="group relative inline-flex w-fit items-center justify-center gap-3 overflow-hidden border border-stone/45 px-9 py-[1.05rem] text-[0.67rem] uppercase tracking-[0.34em] rtl:tracking-normal text-stone-soft transition-colors duration-500 hover:border-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bone focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
              >
                <span className="absolute inset-0 translate-y-full bg-bone transition-transform duration-[560ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0" />
                <span className="relative z-10 transition-colors duration-300 group-hover:text-ink">{t('hero.cta.secondary')}</span>
                <span className="relative z-10 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1.5 group-hover:text-ink rtl:-scale-x-100 rtl:group-hover:-translate-x-1.5" aria-hidden="true">&rarr;</span>
              </a>
            </motion.div>
          </div>
        </div>

        {/* ── Scroll cue — the only thing allowed to move forever ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 2.1, ease: EASE }}
          className="pointer-events-none absolute bottom-5 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 md:flex"
        >
          <span className="text-[0.55rem] uppercase tracking-[0.5em] rtl:tracking-normal text-bone/50">{t('hero.scroll')}</span>
          <span className="relative block h-12 w-px overflow-hidden bg-bone/20">
            {!reduce && (
              <motion.span
                className="absolute left-0 top-0 block h-3.5 w-px bg-bone/85"
                animate={{ y: [-14, 48], opacity: [0, 1, 0] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.6 }}
              />
            )}
          </span>
        </motion.div>
      </div>
    </section>
  );
}
