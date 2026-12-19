import React, { useState, useMemo } from 'react';
import { Calendar, ChevronRight, AlertCircle, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatDateTime, formatScore, localizeRoundName } from '../../utils/formatters';
import Avatar from '../common/Avatar';
import { StatusBadge, TitleBadge } from '../common/Badge';

export default function ScheduleView({ tournament, matches = [], onSelectMatch }) {
  const { t, lang } = useLanguage();
  const [selectedRound, setSelectedRound] = useState('all');

  const groupedRounds = useMemo(() => {
    const map = new Map();
    for (const m of matches) {
      const r = m.round || 1;
      if (!map.has(r)) map.set(r, []);
      map.get(r).push(m);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [matches]);

  const visibleRounds =
    selectedRound === 'all'
      ? groupedRounds
      : groupedRounds.filter(([r]) => String(r) === String(selectedRound));

  return (
    <div className="space-y-5">
      {/* Round Filter Pills */}
      {groupedRounds.length > 1 && (
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setSelectedRound('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
              selectedRound === 'all'
                ? 'bg-amber-500 text-slate-950 border-amber-500'
                : 'bg-white dark:bg-[#151A23] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#242C3D] hover:border-amber-500/40'
            }`}
          >
            {t('allRounds')}
          </button>
          {groupedRounds.map(([roundNum, rMatches]) => (
            <button
              key={roundNum}
              onClick={() => setSelectedRound(String(roundNum))}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                String(selectedRound) === String(roundNum)
                  ? 'bg-amber-500 text-slate-950 border-amber-500'
                  : 'bg-white dark:bg-[#151A23] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#242C3D] hover:border-amber-500/40'
              }`}
            >
              {localizeRoundName(rMatches[0]?.roundName || `Round ${roundNum}`, t)}
            </button>
          ))}
        </div>
      )}

      {/* Rounds List */}
      {visibleRounds.map(([roundNum, roundMatches]) => {
        const firstLeg = roundMatches[0]?.leg;
        const roundTitle = localizeRoundName(roundMatches[0]?.roundName || `Round ${roundNum}`, t);

        return (
          <div key={roundNum} className="space-y-3">
            <div className="flex items-center gap-2.5">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                {roundTitle}
              </h3>
              {tournament?.format === 'round_robin' && tournament?.legs === 2 && firstLeg && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  {t('legLabel', { n: firstLeg })}
                </span>
              )}
              <div className="flex-1 h-px bg-slate-200 dark:bg-[#242C3D]" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {roundMatches.map((match) => {
                if (match.isBye) {
                  return (
                    <div
                      key={match._id}
                      className="rounded-2xl p-4 bg-white dark:bg-[#151A23] border border-dashed border-purple-500/35 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          src={match.playerA?.avatar}
                          name={match.playerA?.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {match.playerA?.name || t('tbdPlayer')}
                          </div>
                          <div className="text-xs text-purple-600 dark:text-purple-300 flex items-center gap-1 mt-0.5">
                            <Sparkles className="w-3 h-3" />
                            <span>
                              {tournament?.format === 'swiss'
                                ? t('byeSwissPoint')
                                : tournament?.format === 'knockout'
                                  ? t('byeAdvance')
                                  : t('byeRestRound')}
                            </span>
                          </div>
                        </div>
                      </div>
                      <StatusBadge status="bye" />
                    </div>
                  );
                }

                const pA = match.playerA;
                const pB = match.playerB;
                const activeSubGames = (match.subGames || []).filter((sg) => !sg.isCancelled);
                const doneGames = activeSubGames.filter((sg) => sg.result !== null).length;
                const totalGames = activeSubGames.length;
                const winnerId = match.winner?._id || match.winner;
                const aWon = winnerId && pA && String(winnerId) === String(pA._id);
                const bWon = winnerId && pB && String(winnerId) === String(pB._id);

                return (
                  <button
                    key={match._id}
                    onClick={() => onSelectMatch?.(match)}
                    className="group text-left rounded-2xl p-4 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] hover:border-amber-500/50 hover:shadow-lg hover:shadow-amber-500/5 transition-all flex flex-col justify-between gap-3"
                  >
                    {/* Top meta row */}
                    <div className="flex items-center justify-between gap-2 w-full">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <Calendar className="w-3.5 h-3.5 text-amber-500" />
                        <span>
                          {match.scheduledAt
                            ? formatDateTime(match.scheduledAt, lang)
                            : t('notScheduled')}
                        </span>
                      </div>
                      <StatusBadge status={match.status} />
                    </div>

                    {/* Players & Series Score */}
                    <div className="space-y-2 w-full">
                      <div
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl ${
                          aWon
                            ? 'bg-emerald-500/10 border border-emerald-500/30'
                            : 'bg-slate-50 dark:bg-[#0E121A] border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar src={pA?.avatar} name={pA?.name} size="xs" />
                          <TitleBadge title={pA?.title} />
                          <span
                            className={`text-sm truncate ${
                              aWon
                                ? 'font-extrabold text-emerald-700 dark:text-emerald-300'
                                : 'font-semibold text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {pA?.name || t('tbdPlayer')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {match.eloChangeA ? (
                            <span
                              className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                                match.eloChangeA > 0
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {match.eloChangeA > 0 ? `+${match.eloChangeA}` : match.eloChangeA}
                            </span>
                          ) : null}
                          <span
                            className={`font-mono text-base font-extrabold ${
                              aWon
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {formatScore(match.scoreA)}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl ${
                          bWon
                            ? 'bg-emerald-500/10 border border-emerald-500/30'
                            : 'bg-slate-50 dark:bg-[#0E121A] border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar src={pB?.avatar} name={pB?.name} size="xs" />
                          <TitleBadge title={pB?.title} />
                          <span
                            className={`text-sm truncate ${
                              bWon
                                ? 'font-extrabold text-emerald-700 dark:text-emerald-300'
                                : 'font-semibold text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {pB?.name || t('tbdPlayer')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {match.eloChangeB ? (
                            <span
                              className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                                match.eloChangeB > 0
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {match.eloChangeB > 0 ? `+${match.eloChangeB}` : match.eloChangeB}
                            </span>
                          ) : null}
                          <span
                            className={`font-mono text-base font-extrabold ${
                              bWon
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {formatScore(match.scoreB)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Footer row */}
                    <div className="flex items-center justify-between w-full pt-1 border-t border-slate-100 dark:border-[#242C3D]/70 text-xs">
                      <span className="text-slate-500 dark:text-slate-400 font-mono">
                        {t('gamesDoneShort', { done: doneGames, total: totalGames })}
                      </span>

                      {match.needsTiebreak ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-500 animate-pulse">
                          <AlertCircle className="w-3.5 h-3.5" />
                          {t('tiebreakNeededBadge')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400 group-hover:translate-x-0.5 transition">
                          {t('openMatchDetail')}
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
