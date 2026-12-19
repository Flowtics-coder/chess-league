import React from 'react';
import { Crown, Calendar, ChevronRight, AlertCircle, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatDateTime, formatScore } from '../../utils/formatters';
import Avatar from '../common/Avatar';
import { StatusBadge, TitleBadge } from '../common/Badge';

export default function TctkyFinalCard({ finalMatch, onSelectMatch }) {
  const { t, lang } = useLanguage();

  if (!finalMatch) {
    return (
      <div className="rounded-2xl p-4 bg-violet-500/5 border border-dashed border-violet-500/35 flex items-center gap-3 text-xs sm:text-sm text-violet-700 dark:text-violet-300">
        <div className="p-2 rounded-xl bg-violet-500/15 text-violet-500 shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>
        <span className="leading-relaxed">{t('tctkyFinalWaiting')}</span>
      </div>
    );
  }

  const pA = finalMatch.playerA;
  const pB = finalMatch.playerB;
  const winnerId = finalMatch.winner?._id || finalMatch.winner;
  const aWon = winnerId && pA && String(winnerId) === String(pA._id);
  const bWon = winnerId && pB && String(winnerId) === String(pB._id);

  const activeGames = (finalMatch.subGames || []).filter((sg) => !sg.isCancelled);
  const doneGames = activeGames.filter((sg) => sg.result !== null).length;

  return (
    <button
      type="button"
      onClick={() => onSelectMatch?.(finalMatch)}
      className="w-full text-left group rounded-2xl p-5 bg-gradient-to-br from-amber-500/10 via-white to-violet-500/10 dark:from-amber-500/10 dark:via-[#151A23] dark:to-violet-500/10 border border-amber-500/45 hover:border-amber-400 shadow-lg shadow-amber-500/5 transition-all space-y-4"
    >
      {/* Top Meta */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-500">
            <Crown className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            {t('tctkyStageFinalTitle')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {finalMatch.scheduledAt && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Calendar className="w-3.5 h-3.5 text-amber-500" />
              {formatDateTime(finalMatch.scheduledAt, lang)}
            </span>
          )}
          <StatusBadge status={finalMatch.status} />
        </div>
      </div>

      {/* Scoreboard */}
      <div className="grid grid-cols-11 items-center gap-2 sm:gap-4">
        {/* Player A */}
        <div className="col-span-4 flex flex-col sm:flex-row items-center gap-2.5 text-center sm:text-left min-w-0">
          <Avatar src={pA?.avatar} name={pA?.name} size="md" ring={aWon} />
          <div className="min-w-0">
            <div className="flex items-center justify-center sm:justify-start gap-1">
              <TitleBadge title={pA?.title} />
              <span
                className={`text-sm sm:text-base font-extrabold truncate ${
                  aWon
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {pA?.name || t('tbdPlayer')}
              </span>
            </div>
            {finalMatch.eloChangeA ? (
              <span
                className={`inline-block mt-0.5 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                  finalMatch.eloChangeA > 0
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                }`}
              >
                {finalMatch.eloChangeA > 0 ? `+${finalMatch.eloChangeA}` : finalMatch.eloChangeA}
              </span>
            ) : null}
          </div>
        </div>

        {/* Center Score */}
        <div className="col-span-3 flex flex-col items-center">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 rounded-2xl bg-white dark:bg-[#0B0E14] border border-amber-500/35 font-mono text-xl sm:text-2xl font-black shadow-inner">
            <span className={aWon ? 'text-amber-500' : 'text-slate-800 dark:text-slate-200'}>
              {formatScore(finalMatch.scoreA)}
            </span>
            <span className="text-slate-400 text-base">-</span>
            <span className={bWon ? 'text-amber-500' : 'text-slate-800 dark:text-slate-200'}>
              {formatScore(finalMatch.scoreB)}
            </span>
          </div>
          <span className="mt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {t('gamesDoneShort', { done: doneGames, total: activeGames.length })}
          </span>
        </div>

        {/* Player B */}
        <div className="col-span-4 flex flex-col sm:flex-row-reverse items-center gap-2.5 text-center sm:text-right min-w-0">
          <Avatar src={pB?.avatar} name={pB?.name} size="md" ring={bWon} />
          <div className="min-w-0">
            <div className="flex items-center justify-center sm:justify-end gap-1">
              <TitleBadge title={pB?.title} />
              <span
                className={`text-sm sm:text-base font-extrabold truncate ${
                  bWon
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {pB?.name || t('tbdPlayer')}
              </span>
            </div>
            {finalMatch.eloChangeB ? (
              <span
                className={`inline-block mt-0.5 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                  finalMatch.eloChangeB > 0
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                }`}
              >
                {finalMatch.eloChangeB > 0 ? `+${finalMatch.eloChangeB}` : finalMatch.eloChangeB}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Bottom Action Hint */}
      <div className="flex items-center justify-between pt-2.5 border-t border-amber-500/20 text-xs">
        {finalMatch.needsTiebreak ? (
          <span className="inline-flex items-center gap-1.5 font-bold text-rose-500 animate-pulse">
            <AlertCircle className="w-4 h-4" />
            {t('tiebreakNeededBadge')}
          </span>
        ) : (
          <span className="text-slate-500 dark:text-slate-400">
            {t('format_tctky_league')}
          </span>
        )}
        <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400 group-hover:translate-x-0.5 transition">
          {t('openMatchDetail')}
          <ChevronRight className="w-4 h-4" />
        </span>
      </div>
    </button>
  );
}
