import React from 'react';
import { Trophy, Sun, Moon, Lock, ShieldCheck, Menu } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useAdmin } from '../../context/AdminContext';

export default function Navbar({ onGoHome, onOpenMobileMenu }) {
  const { lang, toggleLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { isAdmin, openPinModal, lockAdmin, showToast } = useAdmin();

  const handleAdminClick = () => {
    if (isAdmin) {
      lockAdmin();
      showToast(t('adminLockedSuccess'), 'warning');
    } else {
      openPinModal();
    }
  };

  return (
    <header className="sticky top-0 z-40 h-16 w-full border-b border-slate-200 dark:border-[#242C3D] bg-white/95 dark:bg-[#0B0E14]/95 backdrop-blur-md">
      <div className="h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Mobile Sidebar Trigger + Brand Logo */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            aria-label="Open Navigation Menu"
            className="lg:hidden p-1.5 sm:p-2 rounded-xl border border-slate-200 dark:border-[#242C3D] bg-slate-100 dark:bg-[#151A23] text-slate-700 dark:text-slate-200 hover:border-amber-500/40 transition shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            onClick={onGoHome}
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 group text-left focus:outline-none"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-105 transition shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-none truncate">
                {t('appName')}
              </div>
              <div className="hidden sm:block text-[11px] font-medium text-amber-600 dark:text-amber-400/90 mt-0.5 leading-none truncate">
                {t('appTagline')}
              </div>
            </div>
          </button>
        </div>

        {/* Right Controls ONLY: VI | EN, Light/Dark Theme, Admin PIN */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Bilingual VI | EN toggle */}
          <button
            onClick={toggleLang}
            title="Switch Language (VI / EN)"
            className="flex items-center rounded-xl border border-slate-200 dark:border-[#242C3D] bg-slate-100 dark:bg-[#151A23] p-0.5 text-[11px] sm:text-xs font-bold overflow-hidden"
          >
            <span
              className={`px-1.5 sm:px-2 py-1 rounded-lg transition ${
                lang === 'vi'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              VI
            </span>
            <span
              className={`px-1.5 sm:px-2 py-1 rounded-lg transition ${
                lang === 'en'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              EN
            </span>
          </button>

          {/* Light / Dark Mode toggle */}
          <button
            onClick={toggleTheme}
            title={isDark ? t('themeLight') : t('themeDark')}
            aria-label={isDark ? t('themeLight') : t('themeDark')}
            className="p-2 rounded-xl border border-slate-200 dark:border-[#242C3D] bg-slate-100 dark:bg-[#151A23] text-slate-700 dark:text-amber-300 hover:bg-slate-200 dark:hover:bg-[#1E2534] transition"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Admin PIN Unlock / Lock Button */}
          <button
            onClick={handleAdminClick}
            title={isAdmin ? t('lockAdmin') : t('unlockAdmin')}
            className={`flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-xl text-xs font-semibold border transition ${
              isAdmin
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25'
                : 'bg-slate-100 dark:bg-[#151A23] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#242C3D] hover:border-amber-500/40 hover:text-amber-600 dark:hover:text-amber-300'
            }`}
          >
            {isAdmin ? (
              <>
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span className="hidden sm:inline">{t('adminUnlocked')}</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('adminLocked')}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
