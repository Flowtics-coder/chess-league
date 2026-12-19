import React, { useState, useEffect, useCallback } from 'react';
import {
  History,
  Crown,
  ChevronDown,
  ChevronUp,
  Trash2,
  Calendar,
  Users,
  Trophy,
  GitBranch,
  Swords,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAdmin } from '../../context/AdminContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatDateOnly, formatScore, formatTiebreak } from '../../utils/formatters';
import Avatar from '../common/Avatar';
import { FormatBadge } from '../common/Badge';
import ConfirmModal from '../common/ConfirmModal';
import StandingsTable from '../tournament/StandingsTable';
import BracketView from '../tournament/BracketView';
import ScheduleView from '../tournament/ScheduleView';
import MatchDetailModal from '../tournament/MatchDetailModal';
import TctkyFinalCard from '../tournament/TctkyFinalCard';

function PodiumStep({ entry, place, onOpenPlayerProfile }) {
  const { t } = useLanguage();
  if (!entry?.player) {
    return <div className="hidden md:block" />;
  }

  const p = entry.player;
  const config = {
    1: {
      height: 'md:min-h-[250px]',
      order: 'order-1 md:order-2',
      pedestal: 'bg-gradient-to-b from-amber-400/25 via-amber-500/10 to-transparent border-amber-400/60',
      badge: 'bg-gradient-to-br from-yellow-300 to-amber-500 text-slate-950',
      label: t('place1'),
      avatarSize: 'xl',
    },
    2: {
      height: 'md:min-h-[210px] md:mt-10',
      order: 'order-2 md:order-1',
      pedestal: 'bg-gradient-to-b from-slate-300/20 via-slate-400/5 to-transparent border-slate-400/50',
      badge: 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-950',
      label: t('place2'),
      avatarSize: 'lg',
    },
    3: {
      height: 'md:min-h-[195px] md:mt-14',
      order: 'order-3 md:order-3',
      pedestal: 'bg-gradient-to-b from-orange-500/20 via-orange-600/5 to-transparent border-orange-500/45',
      badge: 'bg-gradient-to-br from-orange-400 to-amber-700 text-white',
      label: t('place3'),
      avatarSize: 'lg',
    },
  }[place];

  return (
    <div
      className={`${config.order} ${config.height} rounded-2xl p-5 border ${config.pedestal} bg-white/70 dark:bg-[#151A23]/90 flex flex-col items-center justify-between text-center shadow-lg transition hover:-translate-y-1`}
    >
      <div className="flex flex-col items-center">
        {place === 1 && <Crown className="w-7 h-7 text-amber-400 mb-1.5 drop-shadow" />}
        <span
          className={`px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider mb-3 shadow-sm ${config.badge}`}
        >
          {config.label}
        </span>

        <button
          onClick={() => onOpenPlayerProfile?.(p._id)}
          className="group flex flex-col items-center"
        >
          <Avatar src={p.avatar} name={p.name} size={config.avatarSize} ring={place === 1} />
          <div className="mt-3 text-base sm:text-lg font-extrabold text-slate-900 dark:text-white group-hover:text-amber-500 transition">
            {p.name}
          </div>
          {p.chessUsername && (
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              @{p.chessUsername}
            </div>
          )}
        </button>
      </div>

      <div className="mt-4 pt-3 w-full border-t border-slate-200/80 dark:border-[#242C3D] flex items-center justify-center gap-3 text-xs font-mono">
        <span className="font-extrabold text-amber-600 dark:text-amber-400">
          {formatScore(entry.matchPoints)} pts
        </span>
        {entry.tiebreakLabel && (
          <span className="text-slate-500 dark:text-slate-400">
            {entry.tiebreakLabel}:{' '}
            {typeof entry.tiebreakValue === 'number'
              ? formatTiebreak(entry.tiebreakValue)
              : entry.tiebreakValue}
          </span>
        )}
      </div>
    </div>
  );
}

export default function TournamentHistoryView({ onOpenPgnViewer, onOpenPlayerProfile }) {
  const { isAdmin, showToast } = useAdmin();
  const { t, lang } = useLanguage();

  const [seasons, setSeasons] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [showAllRanks, setShowAllRanks] = useState(false);
  const [activeMatchId, setActiveMatchId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSeasonDetail = useCallback(async (id) => {
    if (!id) {
      setDetail(null);
      return;
    }
    setLoadingDetail(true);
    setLeaderboardOpen(false);
    setShowAllRanks(false);
    try {
      const payload = await api.getTournament(id);
      setDetail(payload);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingDetail(false);
    }
  }, [showToast]);

  const loadCompletedSeasons = useCallback(async () => {
    setLoadingList(true);
    try {
      const list = await api.getTournaments('completed');
      setSeasons(list || []);
      const firstId = list?.[0]?._id || null;
      setSelectedId(firstId);
      if (firstId) {
        await loadSeasonDetail(firstId);
      } else {
        setDetail(null);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingList(false);
    }
  }, [loadSeasonDetail, showToast]);

  useEffect(() => {
    loadCompletedSeasons();
  }, [loadCompletedSeasons]);

  const handleSelectSeason = (id) => {
    setSelectedId(id);
    loadSeasonDetail(id);
  };

  const handleDeleteSeason = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteTournament(deleteTarget._id);
      showToast(t('seasonDeletedSuccess'), 'success');
      setDeleteTarget(null);
      await loadCompletedSeasons();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const tournament = detail?.tournament;
  const standings = detail?.standings || [];
  const remainingCount = Math.max(0, standings.length - 3);
  const isTctky = tournament?.format === 'tctky_league';
  const tctkyFinalMatch = isTctky
    ? (detail?.matches || []).find((m) => m.stage === 'final') || null
    : null;
  const archiveMatches = isTctky
    ? (detail?.matches || []).filter((m) => m.stage !== 'final')
    : detail?.matches || [];
  const activeMatch =
    activeMatchId && detail?.matches
      ? detail.matches.find((m) => m._id === activeMatchId) || null
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <History className="w-7 h-7 text-amber-500" />
          <span>{t('historyTitle')}</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('historySubtitle')}</p>
      </div>

      {loadingList ? (
        <div className="py-16 text-center text-slate-500">{t('loading')}</div>
      ) : seasons.length === 0 ? (
        <div className="rounded-3xl p-12 text-center bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D]">
          <Trophy className="w-10 h-10 text-amber-500/60 mx-auto mb-3" />
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('historyEmpty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Sidebar: Completed Seasons List */}
          <div className="lg:col-span-4 xl:col-span-3 space-y-2.5">
            {seasons.map((s) => {
              const selected = s._id === selectedId;
              const champ = s.podium?.first?.player;
              return (
                <div
                  key={s._id}
                  onClick={() => handleSelectSeason(s._id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && handleSelectSeason(s._id)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    selected
                      ? 'bg-amber-500/10 border-amber-500 shadow-md shadow-amber-500/10'
                      : 'bg-white dark:bg-[#151A23] border-slate-200 dark:border-[#242C3D] hover:border-amber-500/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <FormatBadge format={s.format} />
                    {isAdmin && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(s);
                        }}
                        title={t('delete')}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <h3 className="mt-2 font-extrabold text-sm text-slate-900 dark:text-white leading-snug">
                    {s.name}
                  </h3>

                  <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {s.players?.length || 0}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDateOnly(s.endDate || s.startDate, lang)}
                    </span>
                  </div>

                  {champ && (
                    <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 dark:border-[#242C3D] flex items-center gap-2 text-xs">
                      <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="font-bold text-amber-700 dark:text-amber-300 truncate">
                        {champ.name}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Main Detail Panel */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-6">
            {loadingDetail || !tournament ? (
              <div className="py-20 text-center text-slate-500">{t('loading')}</div>
            ) : (
              <>
                {/* Season Header Banner */}
                <div className="rounded-2xl p-6 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                          {tournament.name}
                        </h2>
                        <FormatBadge format={tournament.format} />
                      </div>
                      {tournament.description && (
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                          {tournament.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {formatDateOnly(tournament.startDate, lang)} —{' '}
                        {formatDateOnly(tournament.endDate, lang)}
                      </div>
                      {isAdmin && (
                        <button
                          onClick={() => setDeleteTarget(tournament)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-600 text-rose-600 dark:text-rose-300 hover:text-white border border-rose-500/35 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t('deleteSeasonBtn')}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 1. TOP 1 - 2 - 3 PODIUM (1st tallest center, 2nd left, 3rd right) */}
                  <div className="pt-2">
                    <h3 className="text-center text-xs font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-400 mb-5">
                      {t('podiumTitle')}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-3xl mx-auto">
                      <PodiumStep
                        entry={tournament.podium?.second}
                        place={2}
                        onOpenPlayerProfile={onOpenPlayerProfile}
                      />
                      <PodiumStep
                        entry={tournament.podium?.first}
                        place={1}
                        onOpenPlayerProfile={onOpenPlayerProfile}
                      />
                      <PodiumStep
                        entry={tournament.podium?.third}
                        place={3}
                        onOpenPlayerProfile={onOpenPlayerProfile}
                      />
                    </div>
                  </div>
                </div>

                {/* 2. FORMAT-ADAPTIVE SECTION DIRECTLY BELOW PODIUM */}
                {isTctky && tctkyFinalMatch && (
                  <TctkyFinalCard
                    finalMatch={tctkyFinalMatch}
                    onSelectMatch={(m) => setActiveMatchId(m._id)}
                  />
                )}

                {tournament.format === 'knockout' ? (
                  <div className="space-y-3">
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <GitBranch className="w-5 h-5 text-amber-500" />
                      <span>{t('finalBracketTitle')}</span>
                    </h3>
                    <BracketView
                      tournament={tournament}
                      matches={detail.matches}
                      onSelectMatch={(m) => setActiveMatchId(m._id)}
                    />
                  </div>
                ) : (
                  /* Round Robin / Swiss: Dropdown Leaderboard Accordion (Ranks 4+ by default) */
                  <div className="rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] overflow-hidden shadow-sm">
                    <button
                      onClick={() => setLeaderboardOpen((o) => !o)}
                      className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 dark:hover:bg-[#1B2230]/60 transition text-left"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {t('dropdownLeaderboardTitle')}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                          {t('dropdownLeaderboardCount', { count: remainingCount })}
                        </span>
                      </div>
                      {leaderboardOpen ? (
                        <ChevronUp className="w-5 h-5 text-amber-500" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-amber-500" />
                      )}
                    </button>

                    {leaderboardOpen && (
                      <div className="p-4 pt-0 space-y-3 border-t border-slate-200 dark:border-[#242C3D]">
                        <div className="flex justify-end pt-3">
                          <button
                            onClick={() => setShowAllRanks((v) => !v)}
                            className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
                          >
                            {showAllRanks
                              ? t('showFrom4th')
                              : t('showAllRanks', { n: standings.length })}
                          </button>
                        </div>
                        <StandingsTable
                          standings={standings}
                          format={tournament.format}
                          startRank={showAllRanks || remainingCount === 0 ? 1 : 4}
                          onOpenPlayerProfile={onOpenPlayerProfile}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* 3. COMPLETE MATCH & SUB-GAME ARCHIVE (click to view PGN + Clock) */}
                <div className="space-y-3">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Swords className="w-5 h-5 text-emerald-500" />
                    <span>
                      {t('seasonMatchesHistory', {
                        count: (detail.matches || []).filter((m) => !m.isBye).length,
                      })}
                    </span>
                  </h3>
                  <ScheduleView
                    tournament={tournament}
                    matches={archiveMatches}
                    onSelectMatch={(m) => setActiveMatchId(m._id)}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Match Detail Modal for Historical Replay */}
      <MatchDetailModal
        match={activeMatch}
        tournament={tournament}
        onClose={() => setActiveMatchId(null)}
        onTournamentUpdated={(updatedPayload) => setDetail(updatedPayload)}
        onOpenPgnViewer={onOpenPgnViewer}
        onOpenPlayerProfile={onOpenPlayerProfile}
      />

      {/* Delete Season Confirm */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={t('delete')}
        message={t('deleteSeasonConfirm', { name: deleteTarget?.name })}
        loading={deleting}
        onConfirm={handleDeleteSeason}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
