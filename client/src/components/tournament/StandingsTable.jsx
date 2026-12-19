import React from 'react';
import { Info, Medal } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatScore, formatTiebreak } from '../../utils/formatters';
import Avatar from '../common/Avatar';
import { TitleBadge } from '../common/Badge';

export default function StandingsTable({
  standings = [],
  format = 'round_robin',
  startRank = 1,
  onOpenPlayerProfile,
}) {
  const { t } = useLanguage();
  const rows = standings.filter((r) => r.rank >= startRank);
  const isSwiss = format === 'swiss';
  const isTctky = format === 'tctky_league';

  const formatSigned = (val) => {
    const n = Number(val || 0);
    if (n > 0) return `+${formatScore(n)}`;
    if (n < 0) return `-${formatScore(Math.abs(n))}`;
    return '0';
  };

  const diffColor = (val) => {
    const n = Number(val || 0);
    if (n > 0) return 'text-emerald-600 dark:text-emerald-400';
    if (n < 0) return 'text-rose-600 dark:text-rose-400';
    return 'text-slate-500 dark:text-slate-400';
  };

  const getRankBadge = (rank) => {
    if (rank === 1) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 font-extrabold text-xs shadow-sm">
          1
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-slate-200 to-slate-400 text-slate-950 font-extrabold text-xs shadow-sm">
          2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-orange-400 to-amber-700 text-white font-extrabold text-xs shadow-sm">
          3
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#0B0E14] text-slate-600 dark:text-slate-400 font-mono font-bold text-xs">
        {rank}
      </span>
    );
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-[#242C3D] bg-slate-50 dark:bg-[#10141C] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="py-3.5 px-4 w-16 text-center">{t('colRank')}</th>
              <th className="py-3.5 px-4">{t('colPlayer')}</th>
              <th className="py-3.5 px-3 text-center">{t('colMatches')}</th>
              <th className="py-3.5 px-3 text-center">{t('colWDL')}</th>
              <th className="py-3.5 px-4 text-center text-amber-600 dark:text-amber-400">
                {t('colMatchPts')}
              </th>
              {isTctky ? (
                <>
                  <th className="py-3.5 px-3 text-center">{t('colGameDiff')}</th>
                  <th className="py-3.5 px-3 text-center">{t('colColorDiff')}</th>
                  <th className="py-3.5 px-4 text-center">{t('colDirectEncounter')}</th>
                </>
              ) : (
                <>
                  <th className="py-3.5 px-4 text-center">{t('colFideTB')}</th>
                  <th className="py-3.5 px-3 text-center">{t('colGamePts')}</th>
                  <th className="py-3.5 px-4 text-center">{t('colGameWins')}</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80 dark:divide-[#242C3D]/80 text-sm">
            {rows.map((row) => {
              const p = row.player || {};
              return (
                <tr
                  key={row.playerId}
                  className="hover:bg-slate-50/90 dark:hover:bg-[#1B2230]/70 transition"
                >
                  <td className="py-3.5 px-4 text-center">{getRankBadge(row.rank)}</td>

                  <td className="py-3.5 px-4">
                    <button
                      onClick={() => onOpenPlayerProfile?.(row.playerId)}
                      className="flex items-center gap-3 text-left group"
                    >
                      <Avatar src={p.avatar} name={p.name} size="sm" ring={row.rank === 1} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <TitleBadge title={p.title} />
                          <span className="font-bold text-slate-900 dark:text-white group-hover:text-amber-500 transition truncate">
                            {p.name}
                          </span>
                          {isTctky && startRank === 1 && row.rank <= 2 && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/35">
                              {t('tctkyFinalistTag')}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                          {p.chessUsername && <span>@{p.chessUsername}</span>}
                          <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                            Elo {p.internalElo ?? 1200}
                          </span>
                        </div>
                      </div>
                    </button>
                  </td>

                  <td className="py-3.5 px-3 text-center font-mono text-slate-700 dark:text-slate-300">
                    {row.matchesPlayed}
                  </td>

                  <td className="py-3.5 px-3 text-center font-mono text-xs">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      {row.wins}
                    </span>
                    <span className="text-slate-400 mx-0.5">-</span>
                    <span className="text-amber-600 dark:text-amber-400 font-bold">
                      {row.draws}
                    </span>
                    <span className="text-slate-400 mx-0.5">-</span>
                    <span className="text-rose-600 dark:text-rose-400 font-bold">
                      {row.losses}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <span className="inline-flex items-center justify-center min-w-[3rem] px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono font-extrabold text-sm border border-amber-500/30">
                      {formatScore(row.matchPoints)}
                    </span>
                  </td>

                  {isTctky ? (
                    <>
                      <td className="py-3.5 px-3 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span className={`font-mono font-extrabold text-sm ${diffColor(row.gameDiff)}`}>
                            {formatSigned(row.gameDiff)}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {formatScore(row.gamePoints)} - {formatScore(row.gamePointsAgainst)}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <span className={`font-mono font-extrabold text-sm ${diffColor(row.colorDiff)}`}>
                          {formatSigned(row.colorDiff)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono text-xs">
                        {row.directEncounter !== null && row.directEncounter !== undefined ? (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-500/30">
                            DE {formatScore(row.directEncounter)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="py-3.5 px-4 text-center">
                        <div
                          className="inline-flex flex-col items-center gap-0.5"
                          title={
                            isSwiss
                              ? `${t('tbBHC1')}: ${formatTiebreak(row.buchholzCut1)} | ${t('tbBH')}: ${formatTiebreak(row.buchholz)}`
                              : `${t('tbSB')}: ${formatTiebreak(row.sonnebornBerger)} | ${t('tbBlackGames')}: ${row.blackGames}`
                          }
                        >
                          <div className="flex items-center gap-1.5 font-mono text-xs">
                            {row.directEncounter !== null && row.directEncounter !== undefined && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] border border-emerald-500/30">
                                DE {formatScore(row.directEncounter)}
                              </span>
                            )}
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {isSwiss ? 'BH-C1' : 'SB'}:{' '}
                              {formatTiebreak(isSwiss ? row.buchholzCut1 : row.sonnebornBerger)}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {isSwiss
                              ? `BH: ${formatTiebreak(row.buchholz)}`
                              : `${t('tbBlackGames')}: ${row.blackGames}`}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {formatScore(row.gamePoints)}
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {row.gameWins}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Tie-break Legend Footer */}
      <div className="px-4 py-3 bg-slate-50 dark:bg-[#10141C] border-t border-slate-200 dark:border-[#242C3D] flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <span>
          {isTctky
            ? t('tiebreakLegendTctky')
            : isSwiss
              ? t('tiebreakLegendSwiss')
              : t('tiebreakLegendRR')}
        </span>
      </div>
    </div>
  );
}
