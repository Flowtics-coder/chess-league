import React, { useState, useEffect } from 'react';
import {
  X,
  Trophy,
  ExternalLink,
  Play,
  Zap,
  Flame,
  Clock,
  Award,
  BarChart2,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatDateOnly, formatDateTime, formatResultShort, formatScore } from '../../utils/formatters';
import Avatar from '../common/Avatar';
import { TitleBadge, TimeControlBadge, FormatBadge } from '../common/Badge';

function EloChangePill({ delta }) {
  if (!delta) return null;
  const pos = delta > 0;
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono font-bold ${
        pos
          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
      }`}
    >
      {pos ? `+${delta}` : delta}
    </span>
  );
}

export default function PlayerProfileModal({ playerId, onClose, onOpenPgnViewer }) {
  const { t, lang } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!playerId) return;
    setLoading(true);
    setError('');
    api
      .getPlayerProfile(playerId)
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [playerId]);

  if (!playerId) return null;

  const player = data?.player;
  const stats = data?.stats;
  const trophies = data?.trophies || [];
  const recentMatches = data?.recentMatches || [];
  const pgnGames = data?.pgnGames || [];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-[#242C3D] bg-slate-50 dark:bg-[#10141C]">
          <span className="text-sm font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            {t('viewProfile')}
          </span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#242C3D]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {loading ? (
            <div className="py-16 text-center text-slate-500">{t('loading')}</div>
          ) : error ? (
            <div className="py-10 text-center text-rose-500">{error}</div>
          ) : player ? (
            <>
              {/* Hero Header */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 p-5 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-50 dark:from-[#1B2230] dark:to-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                <Avatar src={player.avatar} name={player.name} size="xl" ring={trophies.length > 0} />

                <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
                  <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                    <TitleBadge title={player.title} />
                    <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                      {player.name}
                    </h2>
                    {player.country && (
                      <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-slate-200 dark:bg-[#242C3D] text-slate-700 dark:text-slate-300">
                        {player.country}
                      </span>
                    )}
                  </div>

                  {player.chessUsername && (
                    <div className="flex items-center justify-center sm:justify-start gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                      <span className="font-mono">@{player.chessUsername}</span>
                      {player.profileUrl && (
                        <a
                          href={player.profileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline font-semibold"
                        >
                          <span>{t('openChessCom')}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}

                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {player.bio || t('profileNoBio')}
                  </p>
                </div>
              </div>

              {/* Elo Ratings Grid + Auto-Sync Status */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-center">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center justify-center gap-1">
                      <Award className="w-3.5 h-3.5" />
                      <span>{t('internalElo')}</span>
                    </div>
                    <div className="flex items-center justify-center gap-1.5 mt-1">
                      <span className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">
                        {player.internalElo ?? 1200}
                      </span>
                      {stats && <EloChangePill delta={stats.eloChange} />}
                    </div>
                    {stats && (
                      <div className="mt-1 flex items-center justify-center gap-1.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        <span>{t('profilePeakElo', { elo: stats.peakInternalElo })}</span>
                        <span>·</span>
                        <span>{t('profileFideK', { k: stats.currentKFactor })}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D] text-center flex flex-col justify-center">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{t('rapid')}</span>
                    </div>
                    <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                      {player.chessElo?.rapid ?? '—'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D] text-center flex flex-col justify-center">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center justify-center gap-1">
                      <Zap className="w-3.5 h-3.5" />
                      <span>{t('blitz')}</span>
                    </div>
                    <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                      {player.chessElo?.blitz ?? '—'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D] text-center flex flex-col justify-center">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-500 flex items-center justify-center gap-1">
                      <Flame className="w-3.5 h-3.5" />
                      <span>{t('bullet')}</span>
                    </div>
                    <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                      {player.chessElo?.bullet ?? '—'}
                    </div>
                  </div>
                </div>

                {player.chessUsername && (
                  <div className="flex items-center justify-end gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {player.lastSyncedAt
                        ? t('autoSyncStatusWithTime', {
                            time: formatDateTime(player.lastSyncedAt, lang),
                          })
                        : t('autoSyncStatusReady')}
                    </span>
                  </div>
                )}
              </div>

              {/* Championship Trophy Cabinet */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>{t('profileTrophies')}</span>
                </h3>
                {trophies.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                    {t('profileNoTrophies')}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {trophies.map((tr) => (
                      <div
                        key={tr._id}
                        className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-amber-500/15 to-yellow-500/5 border border-amber-500/35"
                      >
                        <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                          <Trophy className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {tr.seasonName}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <FormatBadge format={tr.format} className="!py-0 !text-[10px]" />
                            {tr.awardedAt && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {formatDateOnly(tr.awardedAt, lang)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Career Aggregated Stats */}
              {stats && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
                    <BarChart2 className="w-4 h-4 text-emerald-500" />
                    <span>{t('profileStats')}</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('profileSeasons')}
                      </div>
                      <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                        {stats.seasonsPlayed}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('profileMatchRecord')}
                      </div>
                      <div className="text-sm font-extrabold font-mono mt-1">
                        <span className="text-emerald-500">{stats.matchWins}W</span> -{' '}
                        <span className="text-amber-500">{stats.matchDraws}D</span> -{' '}
                        <span className="text-rose-500">{stats.matchLosses}L</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('profileGameRecord')}
                      </div>
                      <div className="text-sm font-extrabold font-mono mt-1">
                        <span className="text-emerald-500">{stats.gameWins}W</span> -{' '}
                        <span className="text-amber-500">{stats.gameDraws}D</span> -{' '}
                        <span className="text-rose-500">{stats.gameLosses}L</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('profileWinRate')}
                      </div>
                      <div className="text-lg font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {stats.winRate}%
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Match Elo Change History */}
              {recentMatches.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-amber-500" />
                    <span>{t('profileMatchEloHistory', { count: recentMatches.length })}</span>
                  </h3>
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {recentMatches.map((rm) => (
                      <div
                        key={rm.matchId}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {rm.tournamentName} · {rm.roundName}
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            vs {rm.opponent?.name || '—'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-sm font-extrabold text-slate-800 dark:text-slate-200">
                            {formatScore(rm.scoreFor)} - {formatScore(rm.scoreAgainst)}
                          </span>
                          <EloChangePill delta={rm.eloChange} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PGN Games List */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {t('profilePgnGames', { count: pgnGames.length })}
                </h3>
                {pgnGames.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                    {t('profileNoPgnGames')}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {pgnGames.map((g) => (
                      <div
                        key={g._id}
                        className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D] hover:border-amber-500/40 transition"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <TimeControlBadge
                              category={g.category}
                              timeControl={g.timeControl}
                            />
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                              {g.tournamentName} · {g.roundName}
                            </span>
                            <EloChangePill delta={g.eloChange} />
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            ♔ {g.whitePlayer?.name} vs ♚ {g.blackPlayer?.name}{' '}
                            <span className="ml-1.5 font-mono text-xs text-amber-600 dark:text-amber-400">
                              ({formatResultShort(g.result)})
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => onOpenPgnViewer?.(g)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition shrink-0"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{t('watchReplay')}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
