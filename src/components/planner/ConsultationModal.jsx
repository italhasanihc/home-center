/* =====================================================================
   ConsultationModal.jsx
   ---------------------------------------------------------------------
   A small luxury form: name, phone, preferred branch, notes.
   Submission is local-only for now (logs to console + closes modal +
   shows a thank-you state). Replace handleSubmit with your API call
   when ready.

   Accessibility: focus moves to the modal on open; Escape closes;
   clicking the backdrop closes; the form is keyboard-navigable.
   ===================================================================== */

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useT } from '../../i18n/LanguageContext';

const BRANCHES = [
  'planner.consult.branch.mansour',
  'planner.consult.branch.karrada',
  'planner.consult.branch.harthiya',
  'planner.consult.branch.zayouna',
  'planner.consult.branch.basra',
  'planner.consult.branch.erbil',
];

export default function ConsultationModal({ open, onClose, designSummary }) {
  const { t } = useT();
  const [form, setForm] = useState({ name: '', phone: '', branch: BRANCHES[0], notes: '' });
  const [submitted, setSubmitted] = useState(false);
  const firstFieldRef = useRef(null);

  // Focus the first input when the modal opens.
  useEffect(() => {
    if (open && firstFieldRef.current) {
      // Delay slightly so the animation has begun
      setTimeout(() => firstFieldRef.current?.focus(), 80);
    }
    if (!open) setSubmitted(false);
  }, [open]);

  // Escape to close
  useEffect(() => {
    if (!open) return;
    function onKey(e) { if (e.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  function handleChange(field, value) { setForm((f) => ({ ...f, [field]: value })); }

  function handleSubmit(e) {
    e.preventDefault();
    // Replace with a real API call when backend exists:
    // await fetch('/api/consultations', { method: 'POST', body: JSON.stringify({ ...form, design: designSummary }) });
    console.log('[consultation] Submitted:', { ...form, design: designSummary });
    setSubmitted(true);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-6"
          style={{ background: 'rgba(20,17,14,0.78)', backdropFilter: 'blur(10px)' }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-lg bg-paper text-ink shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top accent line */}
            <div className="absolute top-0 inset-x-0 h-0.5 bg-crimson" />

            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center text-stone-deep hover:text-crimson transition-colors text-xl active:scale-90 focus:outline-none focus-visible:ring-1 focus-visible:ring-crimson"
            >
              ×
            </button>

            {!submitted ? (
              <form onSubmit={handleSubmit} className="px-10 py-10">
                <div className="meta-label text-crimson mb-3">
                  <span className="font-display normal-case tracking-normal mr-2">▲</span>
                  {t('planner.consult.eyebrow')}
                </div>
                <h3 className="display-title text-3xl mb-3">{t('planner.consult.title')}</h3>
                <p className="text-sm text-stone-deep leading-relaxed mb-7">
                  {t('planner.consult.intro')}
                </p>

                <div className="space-y-5">
                  <Field
                    label={t('planner.consult.name')}
                    type="text"
                    value={form.name}
                    onChange={(v) => handleChange('name', v)}
                    inputRef={firstFieldRef}
                    required
                  />
                  <Field
                    label={t('planner.consult.phone')}
                    type="tel"
                    value={form.phone}
                    onChange={(v) => handleChange('phone', v)}
                    placeholder="+964 7XX XXX XXXX"
                    required
                  />
                  <div>
                    <label className="block meta-label text-stone-deep mb-2">{t('planner.consult.branch')}</label>
                    <select
                      value={form.branch}
                      onChange={(e) => handleChange('branch', e.target.value)}
                      className="w-full bg-bone border border-stone/30 px-4 py-3 text-sm focus:outline-none focus:border-crimson"
                    >
                      {BRANCHES.map((b) => (
                        <option key={b} value={b}>{t(b)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block meta-label text-stone-deep mb-2">{t('planner.consult.notes')}</label>
                    <textarea
                      value={form.notes}
                      onChange={(e) => handleChange('notes', e.target.value)}
                      rows={3}
                      className="w-full bg-bone border border-stone/30 px-4 py-3 text-sm focus:outline-none focus:border-crimson resize-none"
                    />
                  </div>
                </div>

                {/* Design summary chip */}
                {designSummary && (
                  <div className="mt-6 px-4 py-3 bg-bone border-l-2 border-crimson text-xs text-stone-deep">
                    <span className="meta-label text-crimson mr-2">{t('planner.consult.design')}:</span>
                    {designSummary}
                  </div>
                )}

                <button
                  type="submit"
                  className="relative overflow-hidden group w-full mt-7 py-4 bg-ink text-bone text-[0.72rem] tracking-[0.35em] uppercase transition-all duration-300 active:scale-[0.985]"
                >
                  <span className="absolute inset-0 bg-crimson translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" />
                  <span className="relative z-10">{t('planner.consult.submit')} →</span>
                </button>
                <p className="text-[0.65rem] tracking-wide text-stone-deep/70 text-center mt-3 italic">
                  {t('planner.consult.note')}
                </p>
              </form>
            ) : (
              // Thank-you state
              <div className="px-10 py-14 text-center">
                <div className="text-crimson font-display text-4xl mb-4">▲</div>
                <h3 className="display-title text-3xl mb-3">{t('planner.consult.thanks.title')}</h3>
                <p className="text-base text-stone-deep leading-relaxed mb-7">
                  {t('planner.consult.thanks.body')}
                </p>
                <button
                  onClick={onClose}
                  className="px-8 py-3 border border-ink text-ink text-[0.72rem] tracking-[0.3em] uppercase hover:bg-ink hover:text-bone transition-all active:scale-[0.98]"
                >
                  {t('planner.consult.thanks.close')}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Field({ label, type, value, onChange, placeholder, required, inputRef }) {
  return (
    <div>
      <label className="block meta-label text-stone-deep mb-2">{label}</label>
      <input
        ref={inputRef}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full bg-bone border border-stone/30 px-4 py-3 text-sm focus:outline-none focus:border-crimson transition-colors"
      />
    </div>
  );
}
