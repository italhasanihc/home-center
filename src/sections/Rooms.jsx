/* =====================================================================
   Rooms.jsx
   ---------------------------------------------------------------------
   Section 03 — Room Inspirations. Five editorial cards (Living, Bedroom,
   Dining, Office, Outdoor). Each card now uses real luxury interior
   photography with cinematic crops, warm materials, and premium lighting.
   ===================================================================== */

import { motion } from 'framer-motion';
import { useT } from '../i18n/LanguageContext';

// Asymmetric grid like a print magazine layout — sizes vary, not a uniform grid.
const ROOMS = [
  {
    id: 'living',
    size: 'lg',
    image: 'https://plus.unsplash.com/premium_photo-1661962841993-99a07c27c9f4?fm=jpg&q=80&w=1920&auto=format&fit=crop',
    objectPosition: '50% 50%',
  },
  {
    id: 'bedroom',
    size: 'md',
    image: 'https://plus.unsplash.com/premium_photo-1661902026036-27a0ef055a68?fm=jpg&q=80&w=1920&auto=format&fit=crop',
    objectPosition: '50% 40%',
  },
  {
    id: 'dining',
    size: 'sm',
    image: 'https://plus.unsplash.com/premium_photo-1661939339730-8b7fbc04ce50?fm=jpg&q=80&w=1920&auto=format&fit=crop',
    objectPosition: '50% 50%',
  },
  {
    id: 'office',
    size: 'sm',
    image: 'https://plus.unsplash.com/premium_photo-1661914082480-4e9c89baa3be?fm=jpg&q=80&w=1920&auto=format&fit=crop',
    objectPosition: '50% 40%',
  },
  {
    id: 'outdoor',
    size: 'wide',
    image: 'https://plus.unsplash.com/premium_photo-1661962769148-fbe587e60fb8?fm=jpg&q=80&w=1920&auto=format&fit=crop',
    objectPosition: '50% 55%',
  },
];

const SIZE_CLASSES = {
  lg:   'md:col-span-8 md:row-span-2 min-h-[440px] md:min-h-[560px]',
  md:   'md:col-span-4 md:row-span-2 min-h-[420px] md:min-h-[520px]',
  sm:   'md:col-span-4 min-h-[340px]',
  wide: 'md:col-span-8 min-h-[340px]',
};

export default function Rooms() {
  const { t } = useT();

  return (
    <section
      id="rooms"
      className="relative bg-bone py-40 px-12 text-ink"
    >
      <div className="max-w-container mx-auto">
        {/* Section head */}
        <div className="grid md:grid-cols-2 gap-20 items-end mb-16">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-center gap-3.5 mb-7 meta-label">
              <span className="meta-number">03</span>
              <span>{t('rooms.eyebrow')}</span>
            </div>
            <h2 className="display-title text-[clamp(2.2rem,4.8vw,4.2rem)]">
              {t('rooms.title').split('.').map((part, i, arr) =>
                i < arr.length - 1
                  ? <span key={i}>{part}.<br/></span>
                  : <span key={i} className="italic text-stone-deep">{part}</span>
              )}
            </h2>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
            className="text-base leading-[1.7] text-stone-deep max-w-[460px]"
          >
            {t('rooms.intro')}
          </motion.p>
        </div>

        {/* Cards grid */}
        <div className="grid md:grid-cols-12 gap-4">
          {ROOMS.map((room, i) => (
            <motion.a
              key={room.id}
              href={`#room-${room.id}`}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: i * 0.08 }}
              className={`group relative overflow-hidden rounded-[1.75rem] cursor-pointer border border-stone/10 bg-[#f7efe5] shadow-[0_28px_80px_rgba(101,78,53,0.09)] ${SIZE_CLASSES[room.size]}`}
            >
              <div className="absolute inset-0 overflow-hidden">
                <img
                  src={room.image}
                  alt={t(`rooms.${room.id}.ttl`)}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                  style={{ objectPosition: room.objectPosition }}
                />
              </div>

              <div className="absolute left-6 top-6 rounded-full bg-white/90 px-4 py-2 text-[0.65rem] uppercase tracking-[0.3em] text-[#4e3d30] shadow-sm">
                {t(`rooms.${room.id}.tag`)}
              </div>

              <div className="absolute left-6 right-6 bottom-6 z-10">
                <div className="max-w-[12rem] rounded-full bg-white/90 px-5 py-3 text-sm leading-6 text-[#241b14] shadow-sm backdrop-blur-sm transition duration-300 group-hover:-translate-y-1.5">
                  {t(`rooms.${room.id}.ttl`)}
                </div>
              </div>
            </motion.a>
          ))}
        </div>
      </div>
    </section>
  );
}
