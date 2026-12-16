import React, { useState, useEffect, useMemo } from 'react';
import { Grid3X3, Award, TrendingUp, Gamepad2, Zap, X, Play } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAdmin } from '../../context/AdminContext';
import { formatScore, formatResultShort } from '../../utils/formatters';
import Avatar from '../common/Avatar';
import { FormatBadge, TimeControlBadge } from '../common/Badge';

export default function HeadToHeadView({ onOpenPlayerProfile, onOpenPgnViewer }) {
  const { t } = useLanguage();
  const { showToast } = useAdmin();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [metric, setMetric] = useState('matches'); // 'matches' | 'games'
  const [selectedPair, setSelectedPair] = useState(null); // { pA, pB, cell }

  useEffect(() => {
    setLoading(true);
    api
      .getHeadToHead()
      .then((res) => setData(res))
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const records = useMemo(() => {
    if (!data?.players?.length) return null;
    const players = data.players;
    const totals = data.playerTotals || {};

    const topInternal = [...players].sort((a, b) => (b.internalElo ?? 0) - (a.internalElo ?? 0))[0];

    const withGames = players
      .map((p) => {
        const st = totals[p._id] || { gamesPlayed: 0, gamePoints: 0 };
        const rate = st.gamesPlayed > 0 ? Math.round((st.gamePoints / st.gamesPlayed) * 1000) / 10 : 0;
        return { player: p, ...st, rate };
      });

    const bestRate = [...withGames]
      .filter((x) => x.gamesPlayed > 0)
      .sort((a, b) => b.rate - a.rate)[0];

    const mostGames = [...withGames].sort((a, b) => b.gamesPlayed - a.gamesPlayed)[0];

    const topChessCom = [...players]
      .map((p) => ({
        player: p,
        maxElo: Math.max(p.chessElo?.rapid || 0, p.chessElo?.blitz || 0, p.chessElo?.bullet || 0),
      }))
      .sort((a, b) => b.maxElo - a.maxElo)[0];

    return { topInternal, bestRate, mostGames, topChessCom };
  }, [data]);

  const players = data?.players || [];
  const matrix = data?.matrix || {};

  const getCellColor = (cell) => {
    if (!cell || (cell.matchesPlayed === 0 && cell.gamesPlayed === 0)) {
      return 'bg-slate-50 dark:bg-[#0E121A] text-slate-400';
    }
    const diff =
      metric === 'matches'
        ? cell.matchWins - cell.matchLosses
        : cell.gamePointsFor - cell.gamePointsAgainst;

    if (diff > 0) {
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25';
    }
    if (diff < 0) {
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/25';
    }
    return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/25';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <Grid3X3 className="w-7 h-7 text-amber-500" />
            <span>{t('h2hTitle')}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('h2hSubtitle')}</p>
        </div>

        {/* Metric Switcher */}
        <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-[#242C3D] bg-white dark:bg-[#151A23] p-1 text-xs font-bold">
          <button
            onClick={() => setMetric('matches')}
            className={`px-3.5 py-2 rounded-lg transition ${
              metric === 'matches'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t('h2hMetricMatches')}
          </button>
          <button
            onClick={() => setMetric('games')}
            className={`px-3.5 py-2 rounded-lg transition ${
              metric === 'games'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t('h2hMetricGames')}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-slate-500">{t('loading')}</div>
      ) : players.length === 0 ? (
        <div className="rounded-3xl p-12 text-center bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <Grid3X3 className="w-7 h-7" />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {t('h2hEmpty')}
          </p>
        </div>
      ) : (
        <>
          {/* 4 Club Record Highlight Cards */}
          {records && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="rounded-2xl p-4 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D]">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  <span>{t('clubRecordTopElo')}</span>
                  <Award className="w-4 h-4 text-amber-500" />
                </div>
                {records.topInternal && (
                  <button
                    onClick={() => onOpenPlayerProfile?.(records.topInternal._id)}
                    className="flex items-center gap-3 text-left group w-full"
                  >
                    <Avatar src={records.topInternal.avatar} name={records.topInternal.name} size="sm" ring />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-amber-500 truncate">
                        {records.topInternal.name}
                      </div>
                      <div className="font-mono text-base font-extrabold text-amber-600 dark:text-amber-400">
                        {records.topInternal.internalElo}
                      </div>
                    </div>
                  </button>
                )}
              </div>

              <div className="rounded-2xl p-4 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D]">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  <span>{t('clubRecordBestRate')}</span>
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                </div>
                {records.bestRate?.player ? (
                  <button
                    onClick={() => onOpenPlayerProfile?.(records.bestRate.player._id)}
                    className="flex items-center gap-3 text-left group w-full"
                  >
                    <Avatar src={records.bestRate.player.avatar} name={records.bestRate.player.name} size="sm" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-amber-500 truncate">
                        {records.bestRate.player.name}
                      </div>
                      <div className="font-mono text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                        {records.bestRate.rate}%
                      </div>
                    </div>
                  </button>
                ) : (
                  <div className="text-slate-400 text-sm">—</div>
                )}
              </div>

              <div className="rounded-2xl p-4 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D]">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  <span>{t('clubRecordMostGames')}</span>
                  <Gamepad2 className="w-4 h-4 text-sky-500" />
                </div>
                {records.mostGames?.player ? (
                  <button
                    onClick={() => onOpenPlayerProfile?.(records.mostGames.player._id)}
                    className="flex items-center gap-3 text-left group w-full"
                  >
                    <Avatar src={records.mostGames.player.avatar} name={records.mostGames.player.name} size="sm" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-amber-500 truncate">
                        {records.mostGames.player.name}
                      </div>
                      <div className="font-mono text-base font-extrabold text-sky-600 dark:text-sky-400">
                        {records.mostGames.gamesPlayed}
                      </div>
                    </div>
                  </button>
                ) : (
                  <div className="text-slate-400 text-sm">—</div>
                )}
              </div>

              <div className="rounded-2xl p-4 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D]">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  <span>{t('clubRecordTopChessCom')}</span>
                  <Zap className="w-4 h-4 text-rose-500" />
                </div>
                {records.topChessCom?.player && records.topChessCom.maxElo > 0 ? (
                  <button
                    onClick={() => onOpenPlayerProfile?.(records.topChessCom.player._id)}
                    className="flex items-center gap-3 text-left group w-full"
                  >
                    <Avatar src={records.topChessCom.player.avatar} name={records.topChessCom.player.name} size="sm" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-amber-500 truncate">
                        {records.topChessCom.player.name}
                      </div>
                      <div className="font-mono text-base font-extrabold text-rose-500">
                        {records.topChessCom.maxElo}
                      </div>
                    </div>
                  </button>
                ) : (
                  <div className="text-slate-400 text-sm">—</div>
                )}
              </div>
            </div>
          )}

          {/* N x N Head-to-Head Matrix */}
          <div className="rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#10141C] border-b border-slate-200 dark:border-[#242C3D]">
                    <th className="p-3.5 text-left font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 sticky left-0 z-10 bg-slate-50 dark:bg-[#10141C] min-w-[180px]">
                      {t('colPlayer')}
                    </th>
                    {players.map((colP) => (
                      <th key={colP._id} className="p-2.5 text-center min-w-[104px]">
                        <button
                          onClick={() => onOpenPlayerProfile?.(colP._id)}
                          className="flex flex-col items-center gap-1 mx-auto group"
                        >
                          <Avatar src={colP.avatar} name={colP.name} size="xs" />
                          <span className="font-bold text-[11px] text-slate-700 dark:text-slate-300 group-hover:text-amber-500 max-w-[92px] truncate">
                            {colP.name.split(' ').slice(-1)[0]}
                          </span>
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-[#242C3D]/70">
                  {players.map((rowP) => (
                    <tr key={rowP._id} className="hover:bg-slate-50/50 dark:hover:bg-[#1B2230]/40">
                      <td className="p-3 sticky left-0 z-10 bg-white dark:bg-[#151A23] border-r border-slate-200 dark:border-[#242C3D]">
                        <button
                          onClick={() => onOpenPlayerProfile?.(rowP._id)}
                          className="flex items-center gap-2.5 text-left group"
                        >
                          <Avatar src={rowP.avatar} name={rowP.name} size="xs" />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white group-hover:text-amber-500 truncate max-w-[130px]">
                              {rowP.name}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500">
                              Elo {rowP.internalElo}
                            </div>
                          </div>
                        </button>
                      </td>

                      {players.map((colP) => {
                        if (rowP._id === colP._id) {
                          return (
                            <td
                              key={colP._id}
                              className="p-2 text-center bg-slate-100/70 dark:bg-[#0B0E14]/90 text-slate-400 select-none font-mono"
                            >
                              —
                            </td>
                          );
                        }

                        const cell = matrix[rowP._id]?.[colP._id] || null;
                        const hasData = cell && (cell.matchesPlayed > 0 || cell.gamesPlayed > 0);

                        return (
                          <td key={colP._id} className="p-1.5 text-center">
                            <button
                              onClick={() => setSelectedPair({ pA: rowP, pB: colP, cell })}
                              className={`w-full py-2.5 px-2 rounded-xl border font-mono transition ${getCellColor(cell)}`}
                            >
                              {!hasData ? (
                                <span className="opacity-40">·</span>
                              ) : metric === 'matches' ? (
                                <div>
                                  <div className="font-extrabold text-xs">
                                    {cell.matchWins}-{cell.matchDraws}-{cell.matchLosses}
                                  </div>
                                  <div className="text-[10px] opacity-75">
                                    ({formatScore(cell.gamePointsFor)}-{formatScore(cell.gamePointsAgainst)})
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div className="font-extrabold text-xs">
                                    {formatScore(cell.gamePointsFor)} - {formatScore(cell.gamePointsAgainst)}
                                  </div>
                                  <div className="text-[10px] opacity-75">
                                    {cell.gamesPlayed}g
                                  </div>
                                </div>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Pairwise Breakdown Modal */}
      {selectedPair && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden my-auto max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#242C3D] bg-slate-50 dark:bg-[#10141C]">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {t('h2hModalTitle')}
              </h3>
              <button
                onClick={() => setSelectedPair(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Summary Banner */}
              <div className="grid grid-cols-3 items-center gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D] text-center">
                <div className="flex flex-col items-center gap-1.5">
                  <Avatar src={selectedPair.pA.avatar} name={selectedPair.pA.name} size="md" />
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {selectedPair.pA.name}
                  </span>
                </div>

                <div>
                  <div className="font-mono text-2xl font-black text-amber-500">
                    {selectedPair.cell?.matchWins || 0} - {selectedPair.cell?.matchDraws || 0} -{' '}
                    {selectedPair.cell?.matchLosses || 0}
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
                    {t('colGamePts')}: {formatScore(selectedPair.cell?.gamePointsFor || 0)} -{' '}
                    {formatScore(selectedPair.cell?.gamePointsAgainst || 0)}
                  </div>
                </div>

                <div className="flex flex-col items-center gap-1.5">
                  <Avatar src={selectedPair.pB.avatar} name={selectedPair.pB.name} size="md" />
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {selectedPair.pB.name}
                  </span>
                </div>
              </div>

              {/* Encounters List */}
              {!selectedPair.cell?.encounters?.length ? (
                <p className="text-sm text-center text-slate-500 py-6">{t('h2hNoEncounters')}</p>
              ) : (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {t('h2hEncounters', { count: selectedPair.cell.encounters.length })}
                  </h4>
                  {selectedPair.cell.encounters.map((enc, idx) => (
                    <div
                      key={enc.matchId || idx}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <FormatBadge format={enc.tournamentFormat || 'round_robin'} />
                          <span className="font-bold text-sm text-slate-900 dark:text-white">
                            {enc.tournamentName} · {enc.roundName}
                          </span>
                        </div>
                        <span className="font-mono font-extrabold text-sm text-amber-600 dark:text-amber-400">
                          {formatScore(enc.scoreFor)} - {formatScore(enc.scoreAgainst)}
                        </span>
                      </div>

                      {enc.pgnSubGames?.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {enc.pgnSubGames.map((g) => (
                            <button
                              key={g._id}
                              onClick={() => onOpenPgnViewer?.(g)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition"
                            >
                              <Play className="w-3 h-3" />
                              <span>
                                #{g.gameNumber} ({g.timeControl}) {formatResultShort(g.result)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
