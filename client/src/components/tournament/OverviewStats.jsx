import React from 'react';
import { BarChart3, Gamepad2, Crown, Layers, GitBranch } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatScore, localizeRoundName } from '../../utils/formatters';
import Avatar from '../common/Avatar';
import { FormatBadge, TimeControlBadge } from '../common/Badge';

export default function OverviewStats({ tournament, overview, onOpenPlayerProfile }) {
  const { t } = useLanguage();
  if (!tournament || !overview) return null;

  const progressPct =
    overview.totalMatches > 0
      ? Math.round((overview.completedMatches / overview.totalMatches) * 100)
      : 0;

  const subGamesPct =
    overview.totalSubGames > 0
      ? Math.round((overview.playedSubGames / overview.totalSubGames) * 100)
      : 0;

  const isKnockout = tournament.format === 'knockout';
  const leader = overview.leader;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* Card 1: Tournament Progress */}
      <div className="rounded-2xl p-5 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-sm hover:border-emerald-500/40 transition">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t('statProgress')}
          </span>
          <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <BarChart3 className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline justify-between">
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono">
            {overview.completedMatches}
            <span className="text-sm font-semibold text-slate-400 dark:text-slate-500">
              {' '}/ {overview.totalMatches}
            </span>
          </div>
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
            {progressPct}%
          </span>
        </div>
        <div className="mt-2.5 h-2 rounded-full bg-slate-100 dark:bg-[#0B0E14] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {t('statProgressSub', { done: overview.completedMatches, total: overview.totalMatches })}
        </p>
      </div>

      {/* Card 2: Total Sub-games Played */}
      <div className="rounded-2xl p-5 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-sm hover:border-amber-500/40 transition">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t('statSubGames')}
          </span>
          <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Gamepad2 className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline justify-between">
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono">
            {overview.playedSubGames}
          </div>
          <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
            {subGamesPct}%
          </span>
        </div>
        <div className="mt-2.5 h-2 rounded-full bg-slate-100 dark:bg-[#0B0E14] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-500"
            style={{ width: `${subGamesPct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {t('statSubGamesSub', { total: overview.totalSubGames })}
        </p>
      </div>

      {/* Card 3: Table Leader (RR/Swiss) OR Current Round (Knockout) */}
      <div className="rounded-2xl p-5 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-sm hover:border-amber-500/40 transition">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isKnockout ? t('statCurrentRound') : t('statLeader')}
          </span>
          <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            {isKnockout ? <GitBranch className="w-4 h-4" /> : <Crown className="w-4 h-4" />}
          </div>
        </div>

        {isKnockout ? (
          <div>
            <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400 truncate">
              {localizeRoundName(overview.currentRoundName, t)}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {t('statRoundOfTotal', {
                current: overview.currentRoundNumber || tournament.currentRound || 1,
                total: tournament.totalRounds || 1,
              })}
            </p>
          </div>
        ) : leader?.player ? (
          <button
            onClick={() => onOpenPlayerProfile?.(leader.player._id)}
            className="flex items-center gap-3 w-full text-left group"
          >
            <Avatar src={leader.player.avatar} name={leader.player.name} size="md" ring />
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-white group-hover:text-amber-500 transition truncate">
                {leader.player.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                {t('statLeaderPts', {
                  pts: formatScore(leader.matchPoints),
                  gp: formatScore(leader.gamePoints),
                })}
              </div>
            </div>
          </button>
        ) : (
          <div className="text-sm text-slate-400">—</div>
        )}
      </div>

      {/* Card 4: Format & Scale */}
      <div className="rounded-2xl p-5 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-sm hover:border-emerald-500/40 transition">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t('statFormatScale')}
          </span>
          <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <Layers className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <FormatBadge format={tournament.format} />
          {tournament.format === 'round_robin' && (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {tournament.legs === 2 ? t('leg2') : t('leg1')}
            </span>
          )}
          {tournament.format === 'tctky_league' && overview.groupStageCompleted && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
              {t('roundFinal')}
            </span>
          )}
        </div>
        <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
          {t('statScaleDetail', {
            players: overview.playerCount,
            games: overview.gamesPerMatch,
          })}
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          {(tournament.seriesConfig || []).map((st, i) => (
            <TimeControlBadge
              key={i}
              category={st.category}
              timeControl={`${st.gamesCount}×${st.timeControl}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
