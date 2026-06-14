/* =====================================================================
   Navbar.jsx
   ---------------------------------------------------------------------
   Fixed top nav. Transparent over the hero (which is the only deep dark
   section), turns paper/blurred on scroll over light sections.

   Brand wordmark uses Italiana (display) — same family as the hero
   title, so the two read as one editorial voice.
   ===================================================================== */

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Chevron from './Chevron';
import { useT } from '../i18n/LanguageContext';

export default function Navbar() {
  const { lang, setLang, t } = useT();
  const [scrolled, setScrolled] = useState(false);

  // Watch scroll position — past 80px the nav becomes "light mode".
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Anchor links scroll smoothly to sections.
  const navItems = [
    { key: 'nav.rooms',   href: '#rooms' },
    { key: 'nav.atelier', href: '#atelier' },
    { key: 'nav.planner', href: '#planner' },
    { key: 'nav.visit',   href: '#visit' },
  ];

  // Two tone schemes — one for over-hero (light text on dark), one for scrolled (dark on light).
  const textColor = scrolled ? 'text-ink' : 'text-bone';
  const linkHover = scrolled ? 'hover:text-crimson' : 'hover:text-stone-soft';

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.4 }}
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500
        ${scrolled
          ? 'bg-paper/85 backdrop-blur-xl border-b border-stone/15 py-4 px-12'
          : 'bg-transparent py-6 px-12'}`}
    >
      <div className="flex items-center justify-between gap-7">
        {/* Brand — the official logo over the dark hero; the editorial ink
            wordmark once the nav sits on light sections (the beige/red logo
            is designed for dark grounds, so each context gets the correct
            brand expression). */}
        <a href="#" className="relative flex h-11 min-w-[176px] items-center flex-shrink-0 group">
          <img
            src="/brand/homecenter-logo-sm.png"
            alt={`${t('brand.main')} — ${t('brand.sub')}`}
            draggable={false}
            className={`absolute start-0 top-1/2 h-11 w-auto -translate-y-1/2 select-none transition-opacity duration-500 ${scrolled ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
          />
          <span className={`absolute start-0 top-1/2 flex -translate-y-1/2 items-center gap-4 transition-opacity duration-500 ${scrolled ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
            <span className="text-crimson group-hover:text-crimson-soft transition-colors">
              <Chevron size={13} className="" />
            </span>
            <span className="flex flex-col gap-1 leading-none">
              <span className="font-display text-[1.05rem] tracking-editorial text-ink whitespace-nowrap">
                {t('brand.main')}
              </span>
              <span className="font-sans text-[0.55rem] tracking-[0.5em] text-ink/65">
                {t('brand.sub')}
              </span>
            </span>
          </span>
        </a>

        {/* Nav links — hidden on mobile */}
        <ul className="hidden md:flex items-center gap-10">
          {navItems.map((item) => (
            <li key={item.key}>
              <a
                href={item.href}
                className={`relative text-[0.72rem] tracking-[0.3em] uppercase font-light pb-1.5
                  ${textColor} ${linkHover} transition-colors
                  after:absolute after:bottom-0 after:left-0 after:h-px after:w-0 after:bg-crimson
                  after:transition-all after:duration-500 hover:after:w-full
                  ${lang === 'ar' ? 'tracking-normal text-sm font-normal normal-case' : ''}`}
              >
                {t(item.key)}
              </a>
            </li>
          ))}
        </ul>

        {/* Language switcher */}
        <div className={`flex items-center gap-2.5 text-[0.72rem] tracking-[0.2em] ${textColor}`}>
          <button
            onClick={() => setLang('en')}
            className={`transition-opacity duration-300
              ${lang === 'en' ? 'opacity-100 text-crimson-soft' : 'opacity-55 hover:opacity-100'}`}
          >
            EN
          </button>
          <span className={`${scrolled ? 'text-ink/40' : 'text-bone/40'}`}>·</span>
          <button
            onClick={() => setLang('ar')}
            className={`font-arabic transition-opacity duration-300
              ${lang === 'ar' ? 'opacity-100 text-crimson-soft' : 'opacity-55 hover:opacity-100'}`}
          >
            عربي
          </button>
        </div>
      </div>
    </motion.nav>
  );
}
