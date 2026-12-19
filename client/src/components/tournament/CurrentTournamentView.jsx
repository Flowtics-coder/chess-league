import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Shuffle,
  Flag,
  RefreshCw,
  Trophy,
  ListOrdered,
  CalendarDays,
  GitBranch,
  Lock,
  Trash2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAdmin } from '../../context/AdminContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { FormatBadge, StatusBadge } from '../common/Badge';
import ConfirmModal from '../common/ConfirmModal';
import OverviewStats from './OverviewStats';
import StandingsTable from './StandingsTable';
import ScheduleView from './ScheduleView';
import BracketView from './BracketView';
import MatchDetailModal from './MatchDetailModal';
import CreateSeasonModal from './CreateSeasonModal';
import FinishSeasonModal from './FinishSeasonModal';
import TctkyFinalCard from './TctkyFinalCard';

export default function CurrentTournamentView({
  onOpenPgnViewer,
  onOpenPlayerProfile,
  onNavigateTab,
}) {
  const { isAdmin, openPinModal, showToast } = useAdmin();
  const { t } = useLanguage();

  const [ongoingList, setOngoingList] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState('standings');
  const [activeMatchId, setActiveMatchId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingSeason, setDeletingSeason] = useState(false);
  const [pairingSwiss, setPairingSwiss] = useState(false);

  const loadOngoing = useCallback(async (preferredId = null) => {
    setLoading(true);
    try {
      const list = await api.getTournaments('ongoing');
      setOngoingList(list || []);
      const targetId =
        preferredId && list.some((tItem) => tItem._id === preferredId)
          ? preferredId
          : list[0]?._id || null;
      setSelectedId(targetId);
      if (targetId) {
        const payload = await api.getTournament(targetId);
        setDetail(payload);
        setSubTab(payload.tournament.format === 'knockout' ? 'bracket' : 'standings');
      } else {
        setDetail(null);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOngoing();
  }, [loadOngoing]);

  const handleSelectSeason = async (id) => {
    setSelectedId(id);
    setLoading(true);
    try {
      const payload = await api.getTournament(id);
      setDetail(payload);
      setSubTab(payload.tournament.format === 'knockout' ? 'bracket' : 'standings');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePairNextSwiss = async () => {
    if (!isAdmin) return openPinModal();
    if (!detail?.tournament?._id) return;
    setPairingSwiss(true);
    try {
      const updated = await api.pairNextSwissRound(detail.tournament._id);
      setDetail(updated);
      setSubTab('schedule');
      showToast(t('swissRoundPaired', { round: updated.tournament.currentRound }), 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPairingSwiss(false);
    }
  };

  const handleDeleteOngoingSeason = async () => {
    if (!detail?.tournament?._id) return;
    setDeletingSeason(true);
    try {
      await api.deleteTournament(detail.tournament._id);
      showToast(t('seasonDeletedSuccess'), 'success');
      setDeleteOpen(false);
      await loadOngoing();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeletingSeason(false);
    }
  };

  const activeMatch =
    activeMatchId && detail?.matches
      ? detail.matches.find((m) => m._id === activeMatchId) || null
      : null;

  const tournament = detail?.tournament;
  const isKnockout = tournament?.format === 'knockout';
  const isSwiss = tournament?.format === 'swiss';
  const isTctky = tournament?.format === 'tctky_league';
  const tctkyFinalMatch = isTctky
    ? (detail?.matches || []).find((m) => m.stage === 'final') || null
    : null;
  const groupScheduleMatches = isTctky
    ? (detail?.matches || []).filter((m) => m.stage !== 'final')
    : detail?.matches || [];

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            {ongoingList.length > 1 ? (
              <select
                value={selectedId || ''}
                onChange={(e) => handleSelectSeason(e.target.value)}
                className="text-xl sm:text-2xl font-extrabold bg-transparent text-slate-900 dark:text-white border-b-2 border-amber-500/60 pb-0.5 pr-4 focus:outline-none cursor-pointer"
              >
                {ongoingList.map((item) => (
                  <option key={item._id} value={item._id} className="bg-white dark:bg-[#151A23] text-base">
                    {item.name}
                  </option>
                ))}
              </select>
            ) : (
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {tournament?.name || t('navCurrent')}
              </h1>
            )}
            {tournament && <FormatBadge format={tournament.format} />}
            {tournament && <StatusBadge status={tournament.status} />}
          </div>
          {tournament?.description && (
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-3xl">
              {tournament.description}
            </p>
          )}
        </div>

        {/* Admin & Utility Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => loadOngoing(selectedId)}
            title={t('refresh')}
            className="p-2.5 rounded-xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] text-slate-600 dark:text-slate-300 hover:border-amber-500/50 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {isSwiss && tournament && (tournament.currentRound || 1) < tournament.totalRounds && (
            <button
              onClick={handlePairNextSwiss}
              disabled={pairingSwiss || !detail?.overview?.canPairNextSwissRound}
              title={
                detail?.overview?.canPairNextSwissRound
                  ? t('pairNextSwissRound')
                  : t('swissWaitComplete')
              }
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white shadow-sm transition disabled:opacity-45"
            >
              <Shuffle className="w-4 h-4" />
              <span>{t('pairNextSwissRound')}</span>
            </button>
          )}

          {tournament && (
            <button
              onClick={() => (isAdmin ? setFinishOpen(true) : openPinModal())}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition"
            >
              <Flag className="w-4 h-4" />
              <span>{t('finishSeason')}</span>
            </button>
          )}

          {tournament && isAdmin && (
            <button
              onClick={() => setDeleteOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-600 text-rose-600 dark:text-rose-300 hover:text-white border border-rose-500/35 transition"
            >
              <Trash2 className="w-4 h-4" />
              <span>{t('deleteSeasonBtn')}</span>
            </button>
          )}

          <button
            onClick={() => (isAdmin ? setCreateOpen(true) : openPinModal())}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/15 transition"
          >
            <Plus className="w-4 h-4" />
            <span>{t('createNewSeason')}</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      {loading && !detail ? (
        <div className="py-20 text-center text-slate-500 dark:text-slate-400">{t('loading')}</div>
      ) : !detail ? (
        <div className="rounded-3xl p-12 text-center bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <Trophy className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {t('noOngoingTitle')}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {t('noOngoingDesc')}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => (isAdmin ? setCreateOpen(true) : openPinModal())}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950"
            >
              {isAdmin ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>{t('createNewSeason')}</span>
            </button>
            <button
              onClick={() => onNavigateTab?.('history')}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 dark:bg-[#1B2230] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#242C3D]"
            >
              {t('navHistory')}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 4 Required Overview Stat Cards ABOVE Standings / Bracket */}
          <OverviewStats
            tournament={tournament}
            overview={detail.overview}
            onOpenPlayerProfile={onOpenPlayerProfile}
          />

          {/* View Switcher Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#242C3D] pb-3">
            {isKnockout ? (
              <>
                <button
                  onClick={() => setSubTab('bracket')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    subTab === 'bracket'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-[#151A23]'
                  }`}
                >
                  <GitBranch className="w-4 h-4" />
                  <span>{t('tabBracket')}</span>
                </button>
                <button
                  onClick={() => setSubTab('schedule')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    subTab === 'schedule'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-[#151A23]'
                  }`}
                >
                  <CalendarDays className="w-4 h-4" />
                  <span>{t('tabSchedule')}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setSubTab('standings')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    subTab === 'standings'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-[#151A23]'
                  }`}
                >
                  <ListOrdered className="w-4 h-4" />
                  <span>{t('tabStandings')}</span>
                </button>
                <button
                  onClick={() => setSubTab('schedule')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    subTab === 'schedule'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-[#151A23]'
                  }`}
                >
                  <CalendarDays className="w-4 h-4" />
                  <span>{t('tabSchedule')}</span>
                </button>
              </>
            )}
          </div>

          {/* TCTKY League Stage 2 Grand Final Spotlight */}
          {isTctky && (
            <TctkyFinalCard
              finalMatch={tctkyFinalMatch}
              onSelectMatch={(m) => setActiveMatchId(m._id)}
            />
          )}

          {/* Primary Content Area */}
          {isKnockout ? (
            subTab === 'bracket' ? (
              <BracketView
                tournament={tournament}
                matches={detail.matches}
                onSelectMatch={(m) => setActiveMatchId(m._id)}
              />
            ) : (
              <ScheduleView
                tournament={tournament}
                matches={detail.matches}
                onSelectMatch={(m) => setActiveMatchId(m._id)}
              />
            )
          ) : subTab === 'standings' ? (
            <div className="space-y-6">
              <StandingsTable
                standings={detail.standings}
                format={tournament.format}
                onOpenPlayerProfile={onOpenPlayerProfile}
              />
              {/* Also show upcoming / current schedule conveniently right below */}
              <div className="space-y-3 pt-2">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-amber-500" />
                  <span>{t('tabSchedule')}</span>
                </h2>
                <ScheduleView
                  tournament={tournament}
                  matches={groupScheduleMatches}
                  onSelectMatch={(m) => setActiveMatchId(m._id)}
                />
              </div>
            </div>
          ) : (
            <ScheduleView
              tournament={tournament}
              matches={groupScheduleMatches}
              onSelectMatch={(m) => setActiveMatchId(m._id)}
            />
          )}
        </>
      )}

      {/* Match Detail Modal */}
      <MatchDetailModal
        match={activeMatch}
        tournament={tournament}
        onClose={() => setActiveMatchId(null)}
        onTournamentUpdated={(updatedPayload) => setDetail(updatedPayload)}
        onOpenPgnViewer={onOpenPgnViewer}
        onOpenPlayerProfile={onOpenPlayerProfile}
      />

      {/* Create Season Modal */}
      <CreateSeasonModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(newPayload) => {
          loadOngoing(newPayload.tournament._id);
        }}
      />

      {/* Finish Season Modal */}
      <FinishSeasonModal
        open={finishOpen}
        tournament={tournament}
        matches={detail?.matches || []}
        standings={detail?.standings || []}
        onClose={() => setFinishOpen(false)}
        onFinished={() => {
          loadOngoing();
          onNavigateTab?.('history');
        }}
      />

      {/* Delete Ongoing Season Confirm */}
      <ConfirmModal
        open={deleteOpen}
        title={t('deleteSeasonBtn')}
        message={t('deleteOngoingSeasonConfirm', { name: tournament?.name })}
        loading={deletingSeason}
        onConfirm={handleDeleteOngoingSeason}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
