import React, { useState, useEffect, useRef } from 'react';
import { Lock, X, ShieldCheck } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { useLanguage } from '../../i18n/LanguageContext';

export default function AdminPinModal() {
  const { pinModalOpen, closePinModal, unlockAdmin, showToast } = useAdmin();
  const { t } = useLanguage();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (pinModalOpen) {
      setPin('');
      setError('');
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [pinModalOpen]);

  if (!pinModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setLoading(true);
    setError('');
    try {
      const ok = await unlockAdmin(pin.trim());
      if (ok) {
        showToast(t('adminUnlockedSuccess'), 'success');
      } else {
        setError(t('adminPinInvalid'));
      }
    } catch {
      setError(t('adminPinInvalid'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-[#242C3D]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t('adminPinTitle')}
            </h2>
          </div>
          <button
            onClick={closePinModal}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2735]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('adminPinSubtitle')}
          </p>

          <div>
            <input
              ref={inputRef}
              type="password"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError('');
              }}
              placeholder={t('adminPinPlaceholder')}
              className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white font-mono tracking-widest text-center text-lg focus:outline-none focus:ring-2 focus:ring-amber-500/60"
            />
            {error && (
              <p className="mt-2 text-xs font-medium text-rose-500 text-center">{error}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closePinModal}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-[#1B2230] hover:bg-slate-200 dark:hover:bg-[#242C3D] transition"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={loading || !pin.trim()}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{loading ? t('loading') : t('adminPinSubmit')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
