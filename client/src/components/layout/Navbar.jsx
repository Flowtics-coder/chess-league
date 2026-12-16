import React, { useState } from 'react';
import {
  Trophy,
  Users,
  Crown,
  History,
  Grid3X3,
  MessageSquareText,
  Clock,
  Sun,
  Moon,
  Lock,
  ShieldCheck,
  Menu,
  X,
  Swords,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useAdmin } from '../../context/AdminContext';

const NAV_ITEMS = [
  { id: 'current', labelKey: 'navCurrent', icon: Swords },
  { id: 'players', labelKey: 'navPlayers', icon: Users },
  { id: 'champions', labelKey: 'navChampions', icon: Crown },
  { id: 'history', labelKey: 'navHistory', icon: History },
  { id: 'h2h', labelKey: 'navH2H', icon: Grid3X3 },
  { id: 'bulletin', labelKey: 'navBulletin', icon: MessageSquareText },
  { id: 'clock', labelKey: 'navClock', icon: Clock },
];

export default function Navbar({ activeTab, onChangeTab }) {
  const { lang, toggleLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { isAdmin, openPinModal, lockAdmin, showToast } = useAdmin();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleAdminClick = () => {
    if (isAdmin) {
      lockAdmin();
      showToast(t('adminLockedSuccess'), 'warning');
    } else {
      openPinModal();
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-[#242C3D] bg-white/90 dark:bg-[#0B0E14]/90 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand Logo */}
          <button
            onClick={() => onChangeTab('current')}
            className="flex items-center gap-2.5 shrink-0 group text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-105 transition">
              <Trophy className="w-5 h-5 text-slate-950" />
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
                {t('appName')}
              </div>
              <div className="text-[11px] font-medium text-amber-600 dark:text-amber-400/90 mt-0.5 leading-none">
                {t('appTagline')}
              </div>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden xl:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onChangeTab(item.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#151A23] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t(item.labelKey)}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: VI | EN, Theme, Admin PIN */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Bilingual VI | EN toggle */}
            <button
              onClick={toggleLang}
              title="Switch Language (VI / EN)"
              className="flex items-center rounded-xl border border-slate-200 dark:border-[#242C3D] bg-slate-100 dark:bg-[#151A23] p-0.5 text-xs font-bold overflow-hidden"
            >
              <span
                className={`px-2 py-1 rounded-lg transition ${
                  lang === 'vi'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                VI
              </span>
              <span
                className={`px-2 py-1 rounded-lg transition ${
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
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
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

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-[#242C3D] bg-slate-100 dark:bg-[#151A23] text-slate-700 dark:text-slate-200"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Tablet Multi-Row Nav (no horizontal clipping or scrollbar) */}
        <div className="hidden md:flex xl:hidden items-center flex-wrap gap-1 pb-2.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onChangeTab(item.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#151A23] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}
        </div>

        {mobileOpen && (
          <div className="md:hidden pb-3 pt-1 border-t border-slate-200 dark:border-[#242C3D] grid grid-cols-2 gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onChangeTab(item.id);
                    setMobileOpen(false);
                  }}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35'
                      : 'text-slate-700 dark:text-slate-300 bg-slate-100/70 dark:bg-[#151A23] border border-slate-200/70 dark:border-[#242C3D]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate">{t(item.labelKey)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}
