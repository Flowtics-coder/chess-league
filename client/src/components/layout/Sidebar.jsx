import React from 'react';
import {
  Swords,
  Users,
  Crown,
  History,
  Grid3X3,
  MessageSquareText,
  Clock,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export const NAV_ITEMS = [
  { id: 'current', labelKey: 'navCurrent', icon: Swords, group: 'main' },
  { id: 'players', labelKey: 'navPlayers', icon: Users, group: 'main' },
  { id: 'champions', labelKey: 'navChampions', icon: Crown, group: 'main' },
  { id: 'history', labelKey: 'navHistory', icon: History, group: 'main' },
  { id: 'h2h', labelKey: 'navH2H', icon: Grid3X3, group: 'main' },
  { id: 'bulletin', labelKey: 'navBulletin', icon: MessageSquareText, group: 'tools' },
  { id: 'clock', labelKey: 'navClock', icon: Clock, group: 'tools' },
];

export default function Sidebar({
  activeTab,
  onChangeTab,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const { t } = useLanguage();

  const mainItems = NAV_ITEMS.filter((i) => i.group === 'main');
  const toolItems = NAV_ITEMS.filter((i) => i.group === 'tools');

  const renderItem = (item, isCompact = false) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        onClick={() => {
          onChangeTab(item.id);
          onCloseMobile?.();
        }}
        title={isCompact ? t(item.labelKey) : undefined}
        className={`group relative w-full flex items-center ${
          isCompact ? 'justify-center px-2' : 'gap-3 px-3.5'
        } py-2.5 rounded-xl text-sm font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 ${
          isActive
            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35 shadow-sm'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#18202D] border border-transparent'
        }`}
      >
        {isActive && (
          <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-amber-500" />
        )}
        <Icon
          className={`w-[18px] h-[18px] shrink-0 ${
            isActive
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-slate-400 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200'
          }`}
        />
        {!isCompact && <span className="truncate">{t(item.labelKey)}</span>}
      </button>
    );
  };

  return (
    <>
      {/* Desktop Sticky Left Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-16 h-[calc(100vh-4rem)] border-r border-slate-200 dark:border-[#242C3D] bg-white dark:bg-[#10141C] transition-all duration-200 ${
          collapsed ? 'w-[74px]' : 'w-60'
        }`}
      >
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
          {mainItems.map((item) => renderItem(item, collapsed))}

          <div className="my-3 border-t border-slate-200/80 dark:border-[#242C3D]" />

          {toolItems.map((item) => renderItem(item, collapsed))}
        </nav>

        {/* Bottom Collapse / Expand Toggle */}
        <div className="p-3 border-t border-slate-200 dark:border-[#242C3D]">
          <button
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center' : 'justify-between px-3'
            } py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#18202D] transition`}
          >
            {!collapsed && <span>Menu</span>}
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Slide-Over Left Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-white dark:bg-[#10141C] border-r border-slate-200 dark:border-[#242C3D] shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-4 h-16 border-b border-slate-200 dark:border-[#242C3D]">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {t('appName')}
              </span>
              <button
                onClick={onCloseMobile}
                aria-label="Close Menu"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#18202D]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
              {mainItems.map((item) => renderItem(item, false))}
              <div className="my-3 border-t border-slate-200/80 dark:border-[#242C3D]" />
              {toolItems.map((item) => renderItem(item, false))}
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}
