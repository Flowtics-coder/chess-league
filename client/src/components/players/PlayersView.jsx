import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  ExternalLink,
  Award,
  Clock,
  Zap,
  Flame,
  User,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAdmin } from '../../context/AdminContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatDateTime } from '../../utils/formatters';
import Avatar from '../common/Avatar';
import { TitleBadge } from '../common/Badge';
import ConfirmModal from '../common/ConfirmModal';
import PlayerFormModal from './PlayerFormModal';

export default function PlayersView({ onOpenPlayerProfile }) {
  const { isAdmin, openPinModal, showToast } = useAdmin();
  const { t, lang } = useLanguage();

  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [formModal, setFormModal] = useState({ open: false, player: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.getPlayers();
      setPlayers(list || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPlayers();
  }, [loadPlayers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.chessUsername && p.chessUsername.toLowerCase().includes(q)) ||
        (p.title && p.title.toLowerCase().includes(q))
    );
  }, [players, search]);

  const latestSyncedAt = useMemo(() => {
    let latest = null;
    for (const p of players) {
      if (!p.lastSyncedAt) continue;
      const ms = new Date(p.lastSyncedAt).getTime();
      if (!Number.isNaN(ms) && (!latest || ms > latest)) {
        latest = ms;
      }
    }
    return latest ? new Date(latest).toISOString() : null;
  }, [players]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deletePlayer(deleteTarget._id);
      setPlayers((prev) => prev.filter((p) => p._id !== deleteTarget._id));
      showToast(t('playerDeletedSuccess'), 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {t('playersTitle')}
            </h1>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
              {t('totalMembers', { count: players.length })}
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('playersSubtitle')}</p>

          {/* Compact Auto-Sync Status Line */}
          <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {latestSyncedAt
                ? t('autoSyncStatusWithTime', { time: formatDateTime(latestSyncedAt, lang) })
                : t('autoSyncStatusReady')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => (isAdmin ? setFormModal({ open: true, player: null }) : openPinModal())}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/15 transition"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addPlayer')}</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlayers')}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        />
      </div>

      {/* Player Cards Grid */}
      {loading ? (
        <div className="py-16 text-center text-slate-500">{t('loading')}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl p-12 text-center bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <User className="w-7 h-7" />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {players.length === 0 ? t('playersEmpty') : t('playersNoSearchMatch')}
          </p>
          {players.length === 0 && (
            <button
              onClick={() => (isAdmin ? setFormModal({ open: true, player: null }) : openPinModal())}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition"
            >
              <Plus className="w-4 h-4" />
              <span>{t('addPlayer')}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const baseElo = typeof p.baseInternalElo === 'number' ? p.baseInternalElo : 1200;
            const currentElo = typeof p.internalElo === 'number' ? p.internalElo : baseElo;
            const eloChange = currentElo - baseElo;

            return (
              <div
                key={p._id}
                className="rounded-2xl p-5 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] hover:border-amber-500/45 shadow-sm transition flex flex-col justify-between gap-4"
              >
                {/* Top Row: Avatar + Name + Actions */}
                <div className="flex items-start justify-between gap-3">
                  <button
                    onClick={() => onOpenPlayerProfile?.(p._id)}
                    className="flex items-center gap-3.5 text-left group min-w-0"
                  >
                    <Avatar src={p.avatar} name={p.name} size="lg" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <TitleBadge title={p.title} />
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white group-hover:text-amber-500 transition truncate">
                          {p.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {p.chessUsername && <span className="font-mono">@{p.chessUsername}</span>}
                        {p.country && (
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-[#0B0E14] font-mono text-[10px]">
                            {p.country}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => setFormModal({ open: true, player: p })}
                        title={t('edit')}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 transition"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(p)}
                        title={t('delete')}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Elo Grid */}
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30">
                    <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300 flex items-center justify-center gap-0.5">
                      <Award className="w-3 h-3" />
                      <span>Club</span>
                    </div>
                    <div className="text-sm font-black font-mono text-amber-600 dark:text-amber-400 mt-0.5 flex items-center justify-center gap-1">
                      <span>{currentElo}</span>
                      {eloChange !== 0 && (
                        <span
                          className={`text-[10px] font-bold ${
                            eloChange > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {eloChange > 0 ? `+${eloChange}` : eloChange}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                    <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-0.5">
                      <Clock className="w-3 h-3" />
                      <span>Rapid</span>
                    </div>
                    <div className="text-sm font-bold font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                      {p.chessElo?.rapid ?? '—'}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                    <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 flex items-center justify-center gap-0.5">
                      <Zap className="w-3 h-3" />
                      <span>Blitz</span>
                    </div>
                    <div className="text-sm font-bold font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                      {p.chessElo?.blitz ?? '—'}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                    <div className="text-[10px] font-semibold text-rose-500 flex items-center justify-center gap-0.5">
                      <Flame className="w-3 h-3" />
                      <span>Bullet</span>
                    </div>
                    <div className="text-sm font-bold font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                      {p.chessElo?.bullet ?? '—'}
                    </div>
                  </div>
                </div>

                {/* Footer Actions & Auto-Sync Timestamp */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-[#242C3D]">
                  <button
                    onClick={() => onOpenPlayerProfile?.(p._id)}
                    className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline shrink-0"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>{t('viewProfile')}</span>
                  </button>

                  <div className="flex items-center gap-2 min-w-0">
                    {p.chessUsername && p.lastSyncedAt && (
                      <span
                        title={t('autoSyncStatusWithTime', {
                          time: formatDateTime(p.lastSyncedAt, lang),
                        })}
                        className="text-[11px] text-slate-400 dark:text-slate-500 truncate"
                      >
                        {t('autoSyncShortTime', { time: formatDateTime(p.lastSyncedAt, lang) })}
                      </span>
                    )}
                    {p.profileUrl && (
                      <a
                        href={p.profileUrl}
                        target="_blank"
                        rel="noreferrer"
                        title={t('openChessCom')}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-500 hover:bg-emerald-500/10 transition shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      <PlayerFormModal
        open={formModal.open}
        player={formModal.player}
        onClose={() => setFormModal({ open: false, player: null })}
        onSaved={() => loadPlayers()}
      />

      {/* Delete Confirm */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={t('delete')}
        message={t('deletePlayerConfirm', { name: deleteTarget?.name })}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
