import React from 'react';
import { useLanguage } from '../../i18n/LanguageContext';

export function FormatBadge({ format, className = '' }) {
  const { t } = useLanguage();
  const styles = {
    round_robin:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    swiss:
      'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    knockout:
      'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    tctky_league:
      'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/35',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[format] || styles.round_robin
      } ${className}`}
    >
      {t(`format_${format}`)}
    </span>
  );
}

export function StatusBadge({ status, className = '' }) {
  const { t } = useLanguage();
  const styles = {
    ongoing: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    completed: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-400/30 dark:border-slate-600/50',
    in_progress: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    scheduled: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    pending: 'bg-slate-400/15 text-slate-600 dark:text-slate-400 border-slate-400/25',
    bye: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        styles[status] || styles.scheduled
      } ${className}`}
    >
      {(status === 'ongoing' || status === 'in_progress') && (
        <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
      )}
      {t(`status_${status}`)}
    </span>
  );
}

export function TimeControlBadge({ category, timeControl, isTiebreak = false }) {
  const styles = {
    bullet: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    blitz: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    rapid: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    classical: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    tiebreak: 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30',
    custom: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
    unselected: 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-dashed border-slate-400/40',
  };

  const key = isTiebreak ? 'tiebreak' : category || 'custom';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold font-mono border ${
        styles[key] || styles.custom
      }`}
    >
      {isTiebreak ? 'TB' : ''} {timeControl}
    </span>
  );
}

export function TitleBadge({ title }) {
  if (!title) return null;
  return (
    <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-extrabold tracking-wide bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/35">
      {title}
    </span>
  );
}
