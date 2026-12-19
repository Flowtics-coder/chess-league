import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Play,
  FileText,
  Download,
  Plus,
  Trash2,
  AlertCircle,
  Save,
  Lock,
  RotateCcw,
  Sparkles,
  Ban,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAdmin } from '../../context/AdminContext';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  formatDateTime,
  formatScore,
  formatResultShort,
  localizeRoundName,
  toDatetimeLocalValue,
} from '../../utils/formatters';
import Avatar from '../common/Avatar';
import { StatusBadge, TimeControlBadge, TitleBadge } from '../common/Badge';
import ConfirmModal from '../common/ConfirmModal';
import ChessComImportModal from './ChessComImportModal';

export default function MatchDetailModal({
  match,
  tournament,
  onClose,
  onTournamentUpdated,
  onOpenPgnViewer,
  onOpenPlayerProfile,
}) {
  const { isAdmin, openPinModal, showToast } = useAdmin();
  const { t, lang } = useLanguage();

  const [scheduleInput, setScheduleInput] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [editingPgnId, setEditingPgnId] = useState(null);
  const [pgnDraft, setPgnDraft] = useState('');
  const [savingSubId, setSavingSubId] = useState(null);
  const [importSubGame, setImportSubGame] = useState(null);

  // Tie-break mini-form
  const [showTbForm, setShowTbForm] = useState(false);
  const [tbTimeControl, setTbTimeControl] = useState('3+0');
  const [tbStageName, setTbStageName] = useState('Tie-break Blitz');
  const [tbCount, setTbCount] = useState(1);
  const [tbWhiteId, setTbWhiteId] = useState('');
  const [tbRandomizeColor, setTbRandomizeColor] = useState(false);
  const [addingTb, setAddingTb] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // 'reset' | 'delete' | null
  const [processingMatchAction, setProcessingMatchAction] = useState(false);

  useEffect(() => {
    if (match) {
      setScheduleInput(toDatetimeLocalValue(match.scheduledAt));
      setEditingPgnId(null);
      setShowTbForm(false);
      setConfirmAction(null);
      setTbRandomizeColor(false);
      if (tournament?.format === 'tctky_league' && match.stage === 'final') {
        const existingTbs = (match.subGames || []).filter((g) => g.isTiebreak);
        if (existingTbs.length === 0) {
          setTbWhiteId(
            match.subGames?.[0]?.whitePlayer?._id ||
              match.subGames?.[0]?.whitePlayer ||
              match.playerA?._id ||
              ''
          );
        } else {
          const lastTb = existingTbs[existingTbs.length - 1];
          setTbWhiteId(lastTb.blackPlayer?._id || lastTb.blackPlayer || match.playerA?._id || '');
        }
        setTbCount(1);
        setTbTimeControl('3+0');
        setTbStageName('Tie-break Blitz');
      } else {
        setTbWhiteId(match.playerA?._id || '');
      }
    }
  }, [match?._id, match?.scheduledAt, match?.subGames?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!match || !tournament) return null;

  const isKnockout = tournament.format === 'knockout';
  const isTctky = tournament.format === 'tctky_league';
  const isTctkyFinal = isTctky && match.stage === 'final';
  const supportsTiebreak = isKnockout || isTctkyFinal;
  const hasEarlyCancelled = isTctky && (match.subGames || []).some((g) => g.isCancelled);
  const canEdit = isAdmin;

  const handleSaveSchedule = async () => {
    if (!isAdmin) return openPinModal();
    setSavingSchedule(true);
    try {
      const updatedPayload = await api.updateMatchSchedule(
        match._id,
        scheduleInput ? new Date(scheduleInput).toISOString() : null
      );
      onTournamentUpdated?.(updatedPayload);
      showToast(t('scheduleSaved'), 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleUpdateSubGame = async (subGameId, body) => {
    if (!isAdmin) return openPinModal();
    setSavingSubId(subGameId);
    try {
      const updatedPayload = await api.updateSubGame(match._id, subGameId, body);
      onTournamentUpdated?.(updatedPayload);
      setEditingPgnId(null);
      showToast(t('pgnSaved'), 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingSubId(null);
    }
  };

  const handleAddTiebreak = async (e) => {
    e.preventDefault();
    if (!isAdmin) return openPinModal();
    setAddingTb(true);
    try {
      const updatedPayload = await api.addTiebreakGame(match._id, {
        stageName: tbStageName || 'Tie-break',
        timeControl: tbTimeControl || '3+0',
        category: 'tiebreak',
        whitePlayerId: isTctkyFinal && tbRandomizeColor ? undefined : tbWhiteId || undefined,
        randomizeColor: isTctkyFinal ? tbRandomizeColor : false,
        count: isTctkyFinal ? 1 : Number(tbCount) || 1,
      });
      onTournamentUpdated?.(updatedPayload);
      setShowTbForm(false);
      showToast(t('tiebreakAdded'), 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAddingTb(false);
    }
  };

  const handleRemoveTiebreak = async (subGameId) => {
    if (!isAdmin) return openPinModal();
    setSavingSubId(subGameId);
    try {
      const updatedPayload = await api.removeTiebreakGame(match._id, subGameId);
      onTournamentUpdated?.(updatedPayload);
      showToast(t('pgnSaved'), 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingSubId(null);
    }
  };

  const handleConfirmMatchAction = async () => {
    if (!confirmAction || !match?._id) return;
    setProcessingMatchAction(true);
    try {
      if (confirmAction === 'reset') {
        const updatedPayload = await api.resetMatchHistory(match._id);
        onTournamentUpdated?.(updatedPayload);
        showToast(t('matchHistoryResetSuccess'), 'success');
        setConfirmAction(null);
      } else if (confirmAction === 'delete') {
        const updatedPayload = await api.deleteMatch(match._id);
        onTournamentUpdated?.(updatedPayload);
        showToast(t('matchDeletedSuccess'), 'success');
        setConfirmAction(null);
        onClose();
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setProcessingMatchAction(false);
    }
  };

  const renderEloDelta = (delta) => {
    if (!delta) return null;
    const pos = delta > 0;
    return (
      <span
        className={`text-[10px] font-mono font-bold px-1 py-0.5 rounded ${
          pos
            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
        }`}
      >
        {pos ? `+${delta}` : delta}
      </span>
    );
  };

  return (
    <>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm overflow-y-auto">
        <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#242C3D] bg-slate-50 dark:bg-[#10141C]">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {t('matchDetailTitle')}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                {localizeRoundName(match.roundName || `Round ${match.round}`, t)}
              </span>
              <StatusBadge status={match.status} />
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#242C3D]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="p-5 overflow-y-auto space-y-5">
            {/* Matchup Scoreboard Banner */}
            <div className="rounded-2xl p-5 bg-gradient-to-br from-slate-100 to-slate-50 dark:from-[#1B2230] dark:to-[#10141C] border border-slate-200 dark:border-[#242C3D]">
              <div className="grid grid-cols-11 items-center gap-3">
                {/* Player A */}
                <button
                  onClick={() => match.playerA?._id && onOpenPlayerProfile?.(match.playerA._id)}
                  className="col-span-4 flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left group"
                >
                  <Avatar
                    src={match.playerA?.avatar}
                    name={match.playerA?.name}
                    size="lg"
                    ring={String(match.winner?._id || match.winner) === String(match.playerA?._id)}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center justify-center sm:justify-start gap-1.5">
                      <TitleBadge title={match.playerA?.title} />
                      <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white group-hover:text-amber-500 transition truncate">
                        {match.playerA?.name || t('tbdPlayer')}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5 flex items-center justify-center sm:justify-start gap-1.5">
                      <span>Elo {match.playerA?.internalElo ?? 1200}</span>
                      {renderEloDelta(match.eloChangeA)}
                    </div>
                  </div>
                </button>

                {/* Aggregate Score */}
                <div className="col-span-3 text-center">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
                    {t('seriesScore')}
                  </div>
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#242C3D] font-mono text-2xl sm:text-3xl font-black shadow-inner">
                    <span className="text-amber-600 dark:text-amber-400">
                      {formatScore(match.scoreA)}
                    </span>
                    <span className="text-slate-400 text-lg">-</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {formatScore(match.scoreB)}
                    </span>
                  </div>
                </div>

                {/* Player B */}
                <button
                  onClick={() => match.playerB?._id && onOpenPlayerProfile?.(match.playerB._id)}
                  className="col-span-4 flex flex-col sm:flex-row-reverse items-center gap-3 text-center sm:text-right group"
                >
                  <Avatar
                    src={match.playerB?.avatar}
                    name={match.playerB?.name}
                    size="lg"
                    ring={String(match.winner?._id || match.winner) === String(match.playerB?._id)}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center justify-center sm:justify-end gap-1.5">
                      <TitleBadge title={match.playerB?.title} />
                      <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white group-hover:text-amber-500 transition truncate">
                        {match.playerB?.name || t('tbdPlayer')}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5 flex items-center justify-center sm:justify-end gap-1.5">
                      {renderEloDelta(match.eloChangeB)}
                      <span>Elo {match.playerB?.internalElo ?? 1200}</span>
                    </div>
                  </div>
                </button>
              </div>

              {/* Schedule editor row */}
              <div className="mt-4 pt-3.5 border-t border-slate-200/80 dark:border-[#242C3D] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Calendar className="w-4 h-4 text-amber-500" />
                  <span className="font-semibold">{t('scheduledTime')}:</span>
                  {!canEdit ? (
                    <span className="text-slate-500 dark:text-slate-400">
                      {match.scheduledAt ? formatDateTime(match.scheduledAt, lang) : t('notScheduled')}
                    </span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="datetime-local"
                        value={scheduleInput}
                        onChange={(e) => setScheduleInput(e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white text-xs"
                      />
                      <button
                        onClick={handleSaveSchedule}
                        disabled={savingSchedule}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{t('save')}</span>
                      </button>
                    </div>
                  )}
                </div>

                {!canEdit && (
                  <button
                    onClick={openPinModal}
                    className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 hover:underline font-semibold"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{t('unlockAdmin')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Early Termination Banner (TCTKY League > 3 pts) */}
            {hasEarlyCancelled && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 flex items-start gap-2.5 text-xs sm:text-sm text-emerald-700 dark:text-emerald-300">
                <Sparkles className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{t('tctkyEarlyWinBanner')}</span>
              </div>
            )}

            {/* Knockout / TCTKY Final Tie-break Alert Banner */}
            {supportsTiebreak && match.needsTiebreak && (
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/40 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-sm text-rose-700 dark:text-rose-200">
                  <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                  <span>
                    {t(isTctkyFinal ? 'tctkyFinalTiebreakNotice' : 'tiebreakNotice', {
                      a: formatScore(match.scoreA),
                      b: formatScore(match.scoreB),
                    })}
                  </span>
                </div>
                {canEdit && (
                  <button
                    onClick={() => setShowTbForm(true)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-sm transition shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t('addTiebreak')}</span>
                  </button>
                )}
              </div>
            )}

            {/* Tie-break Form */}
            {showTbForm && canEdit && supportsTiebreak && (
              <form
                onSubmit={handleAddTiebreak}
                className="p-4 rounded-2xl bg-fuchsia-500/10 border border-fuchsia-500/35 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-fuchsia-700 dark:text-fuchsia-300">
                    {t('tiebreakModalTitle')}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowTbForm(false)}
                    className="text-slate-400 hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      {t('stageName')}
                    </label>
                    <input
                      value={tbStageName}
                      onChange={(e) => setTbStageName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      {t('tiebreakTimeControl')}
                    </label>
                    <input
                      value={tbTimeControl}
                      onChange={(e) => setTbTimeControl(e.target.value)}
                      placeholder="3+0"
                      className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-white dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      {t('tiebreakWhitePlayer')}
                    </label>
                    <select
                      value={tbWhiteId}
                      disabled={isTctkyFinal && tbRandomizeColor}
                      onChange={(e) => setTbWhiteId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D] disabled:opacity-50"
                    >
                      <option value={match.playerA?._id}>{match.playerA?.name}</option>
                      <option value={match.playerB?._id}>{match.playerB?.name}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      {t('tiebreakCount')}
                    </label>
                    <select
                      value={isTctkyFinal ? 1 : tbCount}
                      disabled={isTctkyFinal}
                      onChange={(e) => setTbCount(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D] disabled:opacity-60"
                    >
                      <option value={1}>1</option>
                      {!isTctkyFinal && <option value={2}>2</option>}
                    </select>
                  </div>
                </div>
                {isTctkyFinal && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={tbRandomizeColor}
                      onChange={(e) => setTbRandomizeColor(e.target.checked)}
                      className="rounded border-slate-400 text-fuchsia-600 focus:ring-fuchsia-500"
                    />
                    <span>{t('tctkyRandomizeColor')}</span>
                  </label>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowTbForm(false)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={addingTb}
                    className="px-4 py-1.5 rounded-xl text-xs font-bold bg-fuchsia-600 hover:bg-fuchsia-500 text-white"
                  >
                    {addingTb ? t('loading') : t('addTiebreak')}
                  </button>
                </div>
              </form>
            )}

            {/* Sub-games Header */}
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                {t('subGamesList')} ({(match.subGames || []).length})
              </h3>
              {supportsTiebreak && canEdit && !match.needsTiebreak && match.status !== 'completed' && (
                <button
                  onClick={() => setShowTbForm((v) => !v)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border border-fuchsia-500/35 hover:bg-fuchsia-500/25 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('addTiebreak')}</span>
                </button>
              )}
            </div>

            {/* Sub-games List */}
            <div className="space-y-3">
              {(match.subGames || []).map((sg) => {
                const isEditingPgn = editingPgnId === sg._id;
                const isBusy = savingSubId === sg._id;
                const hasPgn = Boolean(sg.pgn && sg.pgn.trim());
                const isCancelled = Boolean(sg.isCancelled);

                // For TCTKY League regular sub-games, track Black player's used modes (10+0 / 3+0 / 1+0)
                let usedByOther = new Set();
                let isAutoLocked = false;
                if (isTctky && !sg.isTiebreak) {
                  const blackId = String(sg.blackPlayer?._id || sg.blackPlayer || '');
                  const blackGames = (match.subGames || [])
                    .filter(
                      (g) =>
                        !g.isTiebreak &&
                        String(g.blackPlayer?._id || g.blackPlayer || '') === blackId
                    )
                    .sort((a, b) => a.gameNumber - b.gameNumber);
                  usedByOther = new Set(
                    blackGames
                      .filter(
                        (g) =>
                          g._id !== sg._id && ['rapid', 'blitz', 'bullet'].includes(g.category)
                      )
                      .map((g) => g.category)
                  );
                  const isLastBlackGame =
                    blackGames.length >= 3 && blackGames[blackGames.length - 1]._id === sg._id;
                  isAutoLocked =
                    isLastBlackGame &&
                    usedByOther.size >= 2 &&
                    ['rapid', 'blitz', 'bullet'].includes(sg.category);
                }

                const tcDisplay =
                  sg.category === 'unselected' || !sg.timeControl
                    ? t('tctkyUnselected')
                    : `${sg.stageName} ${sg.timeControl}`.trim();

                return (
                  <div
                    key={sg._id}
                    className={`rounded-2xl p-4 border transition ${
                      isCancelled
                        ? 'opacity-60 bg-slate-100/70 dark:bg-[#0B0E14]/60 border-dashed border-slate-300 dark:border-[#242C3D]'
                        : sg.isTiebreak
                          ? 'bg-fuchsia-500/5 border-fuchsia-500/35'
                          : 'bg-slate-50 dark:bg-[#0E121A] border-slate-200 dark:border-[#242C3D]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {/* Left: Game info & White vs Black */}
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                            {t('gameNum', { n: sg.gameNumber })}
                          </span>
                          <TimeControlBadge
                            category={sg.category || 'unselected'}
                            timeControl={tcDisplay}
                            isTiebreak={sg.isTiebreak}
                          />
                          {isAutoLocked && !isCancelled && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/35">
                              {t('tctkyAutoLocked')}
                            </span>
                          )}
                          {isCancelled && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 dark:bg-[#1B2230] text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-[#2C3548]">
                              <Ban className="w-3 h-3" />
                              {t('tctkyCancelledEarly')}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                          <div className="flex items-center gap-1.5">
                            <span
                              title={t('whiteSide')}
                              className="w-3.5 h-3.5 rounded-sm bg-white border border-slate-400 inline-block shrink-0"
                            />
                            <span
                              className={`font-bold ${
                                sg.result === '1-0'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {sg.whitePlayer?.name}
                            </span>
                            {renderEloDelta(sg.whiteEloDelta)}
                          </div>

                          <span className="text-xs font-bold text-slate-400">vs</span>

                          <div className="flex items-center gap-1.5">
                            <span
                              title={t('blackSide')}
                              className="w-3.5 h-3.5 rounded-sm bg-slate-900 border border-slate-500 inline-block shrink-0"
                            />
                            <span
                              className={`font-bold ${
                                sg.result === '0-1'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {sg.blackPlayer?.name}
                            </span>
                            {renderEloDelta(sg.blackEloDelta)}
                          </div>
                        </div>

                        {/* TCTKY League Black Player Time Control Choice (Mục 3.2) */}
                        {isTctky && !sg.isTiebreak && !isCancelled && canEdit && (
                          <div className="flex items-center gap-1.5 flex-wrap pt-1">
                            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              {t('tctkyBlackChoice')}
                            </span>
                            {[
                              { key: 'rapid', label: '10+0' },
                              { key: 'blitz', label: '3+0' },
                              { key: 'bullet', label: '1+0' },
                            ].map((opt) => {
                              const isSelected = sg.category === opt.key;
                              const isUsedElsewhere = usedByOther.has(opt.key);
                              const disabled =
                                isBusy || isUsedElsewhere || (isAutoLocked && !isSelected);
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  disabled={disabled}
                                  onClick={() =>
                                    handleUpdateSubGame(sg._id, {
                                      selectedTimeControl: isSelected ? 'unselected' : opt.key,
                                    })
                                  }
                                  className={`px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold border transition ${
                                    isSelected
                                      ? 'bg-violet-600 text-white border-violet-500 shadow-sm'
                                      : isUsedElsewhere
                                        ? 'bg-slate-100 dark:bg-[#0B0E14] text-slate-400 dark:text-slate-600 border-slate-200 dark:border-[#1E2534] line-through opacity-50 cursor-not-allowed'
                                        : 'bg-white dark:bg-[#151A23] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-[#242C3D] hover:border-violet-500/60'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Right: Result buttons (Admin) or Badge (Public) + PGN / Chess.com actions */}
                      {!isCancelled && (
                        <div className="flex flex-wrap items-center gap-2">
                          {canEdit ? (
                            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-[#242C3D] bg-white dark:bg-[#151A23] p-0.5">
                              {[
                                { val: '1-0', label: '1-0' },
                                { val: '0.5-0.5', label: '½-½' },
                                { val: '0-1', label: '0-1' },
                              ].map((opt) => (
                                <button
                                  key={opt.val}
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleUpdateSubGame(sg._id, {
                                      result: sg.result === opt.val ? null : opt.val,
                                    })
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition ${
                                    sg.result === opt.val
                                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1F2735]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="px-3 py-1.5 rounded-xl text-xs font-mono font-extrabold bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] text-amber-600 dark:text-amber-400">
                              {formatResultShort(sg.result)}
                            </span>
                          )}

                          {hasPgn && (
                            <button
                              onClick={() => onOpenPgnViewer?.(sg)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>{t('viewPgn')}</span>
                            </button>
                          )}

                          {canEdit && (
                            <>
                              <button
                                onClick={() => {
                                  if (isEditingPgn) {
                                    setEditingPgnId(null);
                                  } else {
                                    setEditingPgnId(sg._id);
                                    setPgnDraft(sg.pgn || '');
                                  }
                                }}
                                title={t('editPgn')}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] text-slate-700 dark:text-slate-200 hover:border-amber-500/50 transition"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">PGN</span>
                              </button>

                              <button
                                onClick={() => setImportSubGame(sg)}
                                title={t('fetchChessCom')}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25 transition"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span className="hidden md:inline">{t('fetchChessCom')}</span>
                              </button>

                              {(sg.result || hasPgn) && (
                                <button
                                  onClick={() =>
                                    handleUpdateSubGame(sg._id, {
                                      result: null,
                                      pgn: '',
                                      chessComUrl: '',
                                    })
                                  }
                                  disabled={isBusy}
                                  title={t('clearSubGameTooltip')}
                                  className="p-1.5 rounded-xl text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 transition"
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              )}

                              {sg.isTiebreak && (
                                <button
                                  onClick={() => handleRemoveTiebreak(sg._id)}
                                  disabled={isBusy}
                                  title={t('removeTiebreak')}
                                  className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-500/15 transition"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Inline PGN Paste / Edit Drawer */}
                    {isEditingPgn && (
                      <div className="mt-3 pt-3 border-t border-slate-200 dark:border-[#242C3D] space-y-2.5">
                        <textarea
                          rows={5}
                          value={pgnDraft}
                          onChange={(e) => setPgnDraft(e.target.value)}
                          placeholder={t('pgnPlaceholder')}
                          className="w-full p-3 rounded-xl font-mono text-xs bg-white dark:bg-[#151A23] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEditingPgnId(null)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            {t('cancel')}
                          </button>
                          <button
                            disabled={isBusy}
                            onClick={() => handleUpdateSubGame(sg._id, { pgn: pgnDraft })}
                            className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>{t('save')}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Admin Match History Actions Footer (Ongoing & Completed Seasons) */}
          {canEdit && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3.5 bg-slate-50 dark:bg-[#10141C] border-t border-slate-200 dark:border-[#242C3D]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setConfirmAction('reset')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500 text-amber-700 dark:text-amber-300 hover:text-slate-950 border border-amber-500/35 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('resetMatchHistory')}</span>
                </button>
                <button
                  onClick={() => setConfirmAction('delete')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-600 text-rose-600 dark:text-rose-300 hover:text-white border border-rose-500/35 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('deleteMatchBtn')}</span>
                </button>
              </div>
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-[#1B2230] border border-slate-200 dark:border-[#242C3D] hover:bg-slate-100 dark:hover:bg-[#242C3D] transition"
              >
                {t('close')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Confirm Reset History / Delete Match Modal */}
      <ConfirmModal
        open={Boolean(confirmAction)}
        title={confirmAction === 'reset' ? t('resetMatchHistory') : t('deleteMatchBtn')}
        message={
          confirmAction === 'reset'
            ? t('resetMatchHistoryConfirm', {
                a: match.playerA?.name || t('tbdPlayer'),
                b: match.playerB?.name || t('tbdPlayer'),
              })
            : t('deleteMatchConfirm', {
                a: match.playerA?.name || t('tbdPlayer'),
                b: match.playerB?.name || t('tbdPlayer'),
              })
        }
        danger={confirmAction === 'delete'}
        loading={processingMatchAction}
        onConfirm={handleConfirmMatchAction}
        onCancel={() => setConfirmAction(null)}
      />

      {/* Chess.com Game Importer Modal */}
      <ChessComImportModal
        open={Boolean(importSubGame)}
        subGame={importSubGame}
        onClose={() => setImportSubGame(null)}
        onImport={async (imported) => {
          const targetId = importSubGame._id;
          setImportSubGame(null);
          await handleUpdateSubGame(targetId, imported);
          showToast(t('importSuccess'), 'success');
        }}
      />
    </>
  );
}
