import React, { useState, useEffect } from 'react';
import { X, Search, RefreshCw, Save, Clock, Zap, Flame } from 'lucide-react';
import { api } from '../../services/api';
import { useAdmin } from '../../context/AdminContext';
import { useLanguage } from '../../i18n/LanguageContext';
import Avatar from '../common/Avatar';

export default function PlayerFormModal({ open, player, onClose, onSaved }) {
  const { showToast } = useAdmin();
  const { t } = useLanguage();
  const isEdit = Boolean(player?._id);

  const [form, setForm] = useState({
    name: '',
    chessUsername: '',
    title: '',
    country: '',
    avatar: '',
    profileUrl: '',
    bio: '',
    baseInternalElo: 1200,
  });
  const [fetchedElo, setFetchedElo] = useState(null);
  const [lastLookedUpUsername, setLastLookedUpUsername] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLastLookedUpUsername('');
    if (player) {
      setForm({
        name: player.name || '',
        chessUsername: player.chessUsername || '',
        title: player.title || '',
        country: player.country || '',
        avatar: player.avatar || '',
        profileUrl: player.profileUrl || '',
        bio: player.bio || '',
        baseInternalElo: player.baseInternalElo ?? 1200,
      });
      setFetchedElo(player.chessElo || null);
    } else {
      setForm({
        name: '',
        chessUsername: '',
        title: '',
        country: '',
        avatar: '',
        profileUrl: '',
        bio: '',
        baseInternalElo: 1200,
      });
      setFetchedElo(null);
    }
  }, [open, player]);

  if (!open) return null;

  const handleUsernameChange = (nextValue) => {
    const normalizedNext = nextValue.trim().toLowerCase();
    if (!isEdit && lastLookedUpUsername && normalizedNext !== lastLookedUpUsername) {
      // In "Add New Player" mode, clear auto-populated fields when username changes after a lookup
      setForm((prev) => ({
        ...prev,
        chessUsername: nextValue,
        name: '',
        title: '',
        country: '',
        avatar: '',
        profileUrl: '',
      }));
      setFetchedElo(null);
      setLastLookedUpUsername('');
    } else {
      setForm((prev) => ({ ...prev, chessUsername: nextValue }));
    }
  };

  const handleLookupChessCom = async () => {
    const trimmed = form.chessUsername.trim();
    if (!trimmed) return;
    setLookingUp(true);
    try {
      const data = await api.lookupChessComPlayer(trimmed);
      const resolvedUsername = data.chessUsername || data.username || trimmed.toLowerCase();
      setForm((prev) => ({
        ...prev,
        chessUsername: resolvedUsername,
        name: data.name || data.username || resolvedUsername,
        avatar: data.avatar || '',
        profileUrl: data.profileUrl || '',
        title: data.title || '',
        country: data.country || '',
      }));
      setFetchedElo({
        rapid: data.chessElo?.rapid ?? null,
        blitz: data.chessElo?.blitz ?? null,
        bullet: data.chessElo?.bullet ?? null,
      });
      setLastLookedUpUsername(resolvedUsername.toLowerCase());
      showToast(
        `Chess.com: Rapid ${data.chessElo?.rapid ?? '-'} · Blitz ${data.chessElo?.blitz ?? '-'} · Bullet ${data.chessElo?.bullet ?? '-'}`,
        'success'
      );
    } catch (err) {
      if (!isEdit) {
        setFetchedElo(null);
      }
      showToast(err.message, 'error');
    } finally {
      setLookingUp(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = isEdit
        ? await api.updatePlayer(player._id, form)
        : await api.createPlayer(form);

      if (res.warning) {
        showToast(res.warning, 'warning');
      } else {
        showToast(t('playerSavedSuccess'), 'success');
      }
      onSaved?.(res.player);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const hasEloPreview = fetchedElo !== null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-[#242C3D] bg-slate-50 dark:bg-[#10141C]">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            {isEdit ? t('editPlayerTitle') : t('addPlayerTitle')}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Chess.com Lookup Row */}
          <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/25 space-y-2.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              {t('chessUsernameLabel')}
            </label>
            <div className="flex gap-2">
              <input
                value={form.chessUsername}
                onChange={(e) => handleUsernameChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleLookupChessCom();
                  }
                }}
                placeholder="hikaru, magnuscarlsen..."
                className="flex-1 px-3.5 py-2 rounded-xl text-sm font-mono bg-white dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleLookupChessCom}
                disabled={lookingUp || !form.chessUsername.trim()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-50"
              >
                {lookingUp ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                <span>{t('lookupChessCom')}</span>
              </button>
            </div>

            {hasEloPreview && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  <Clock className="w-3 h-3" />
                  <span>Rapid {fetchedElo.rapid ?? '—'}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  <Zap className="w-3 h-3" />
                  <span>Blitz {fetchedElo.blitz ?? '—'}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                  <Flame className="w-3 h-3" />
                  <span>Bullet {fetchedElo.bullet ?? '—'}</span>
                </span>
              </div>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('autoFetchNote')}</p>
          </div>

          <div className="flex items-center gap-4">
            <Avatar src={form.avatar} name={form.name || form.chessUsername} size="lg" />
            <div className="flex-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                {t('playerNameLabel')} *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                {t('playerTitleLabel')}
              </label>
              <input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="GM / IM / FM"
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                {t('playerCountryLabel')}
              </label>
              <input
                value={form.country}
                onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                placeholder="VN"
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                {t('playerBaseEloLabel')}
              </label>
              <input
                type="number"
                value={form.baseInternalElo}
                onChange={(e) => setForm((f) => ({ ...f, baseInternalElo: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              {t('playerAvatarLabel')}
            </label>
            <input
              value={form.avatar}
              onChange={(e) => setForm((f) => ({ ...f, avatar: e.target.value }))}
              placeholder="https://..."
              className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t('playerAvatarCustomNote')}
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              {t('playerBioLabel')}
            </label>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-[#242C3D]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#1B2230]"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? t('loading') : t('save')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
