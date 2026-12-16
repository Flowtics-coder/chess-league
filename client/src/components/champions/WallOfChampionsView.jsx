import React, { useState, useEffect, useCallback } from 'react';
import { Crown, Edit3, Trash2, X, Save } from 'lucide-react';
import { api } from '../../services/api';
import { useAdmin } from '../../context/AdminContext';
import { useLanguage } from '../../i18n/LanguageContext';
import ConfirmModal from '../common/ConfirmModal';

function PortraitImage({ src, name }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
    );
  }

  const initials = String(name || '?')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-amber-950/60 to-slate-950 text-amber-300 font-serif text-5xl font-bold">
      {initials}
    </div>
  );
}

export default function WallOfChampionsView({ onOpenPlayerProfile }) {
  const { isAdmin, showToast } = useAdmin();
  const { t } = useLanguage();

  const [frames, setFrames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingFrame, setEditingFrame] = useState(null);
  const [editDraft, setEditDraft] = useState({
    championName: '',
    seasonName: '',
    portraitUrl: '',
    caption: '',
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadFrames = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.getChampions();
      setFrames(list || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadFrames();
  }, [loadFrames]);

  const openEdit = (e, frame) => {
    e.stopPropagation();
    setEditingFrame(frame);
    setEditDraft({
      championName: frame.championName || frame.playerId?.name || '',
      seasonName: frame.seasonName || '',
      portraitUrl: frame.portraitUrl || frame.playerId?.avatar || '',
      caption: frame.caption || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingFrame) return;
    setSaving(true);
    try {
      const updated = await api.updateChampionFrame(editingFrame._id, editDraft);
      setFrames((prev) => prev.map((f) => (f._id === updated._id ? updated : f)));
      showToast(t('frameUpdated'), 'success');
      setEditingFrame(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteChampionFrame(deleteTarget._id);
      setFrames((prev) => prev.filter((f) => f._id !== deleteTarget._id));
      showToast(t('frameDeleted'), 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-10 py-2">
      {/* Minimalist Museum Gallery Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-500 mb-1">
          <Crown className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-wide text-slate-900 dark:text-amber-100">
          {t('wallTitle')}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          {t('wallSubtitle')}
        </p>
      </div>

      {/* Pure Gold-Framed Portrait Gallery + Engraved Nameplates */}
      {loading ? (
        <div className="py-20 text-center text-slate-500">{t('loading')}</div>
      ) : frames.length === 0 ? (
        <div className="max-w-lg mx-auto rounded-3xl p-12 text-center bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D]">
          <Crown className="w-10 h-10 text-amber-500/60 mx-auto mb-3" />
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('wallEmpty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10 max-w-5xl mx-auto px-2">
          {frames.map((frame) => {
            const portraitSrc = frame.portraitUrl || frame.playerId?.avatar || '';
            const champName = frame.championName || frame.playerId?.name || 'Champion';
            const targetPlayerId = frame.playerId?._id || frame.playerId;

            return (
              <div
                key={frame._id}
                className="relative flex flex-col items-center group"
              >
                {/* Admin Edit / Delete Floating Controls */}
                {isAdmin && (
                  <div className="absolute -top-3 right-2 z-20 flex items-center gap-1.5 opacity-95">
                    <button
                      onClick={(e) => openEdit(e, frame)}
                      title={t('edit')}
                      className="p-2 rounded-xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-slate-950 shadow-lg transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(frame);
                      }}
                      title={t('delete')}
                      className="p-2 rounded-xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] text-rose-500 hover:bg-rose-600 hover:text-white shadow-lg transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Clickable Gold Portrait Frame */}
                <button
                  onClick={() => targetPlayerId && onOpenPlayerProfile?.(targetPlayerId)}
                  className="w-full max-w-[290px] focus:outline-none text-center"
                >
                  {/* Top Crown Ornament */}
                  <div className="flex justify-center -mb-3 relative z-10">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-700 flex items-center justify-center shadow-lg border border-amber-200/70">
                      <Crown className="w-4 h-4 text-amber-950" />
                    </div>
                  </div>

                  {/* Outer Gilded Gold Frame */}
                  <div className="champion-gold-frame p-3.5 rounded-2xl transition-transform duration-300 group-hover:-translate-y-1.5">
                    {/* Inner Dark Velvet Mat */}
                    <div className="champion-inner-mat p-2 rounded-xl">
                      {/* Portrait Aperture */}
                      <div className="aspect-[4/5] w-full rounded-lg overflow-hidden bg-slate-950 relative">
                        <PortraitImage src={portraitSrc} name={champName} />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {/* Engraved Metallic Gold Nameplate Immediately Below Frame */}
                  <div className="mt-4 mx-auto w-[92%] champion-nameplate rounded-lg px-4 py-2.5 border border-amber-200/60 transition-transform duration-300 group-hover:scale-[1.02]">
                    <div className="font-serif text-base sm:text-lg font-extrabold text-amber-950 tracking-wide truncate leading-tight">
                      {champName}
                    </div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-950/80 mt-0.5 truncate">
                      {frame.seasonName}
                    </div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Admin Edit Champion Frame Modal */}
      {editingFrame && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#242C3D]">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {t('editFrameTitle')}
              </h3>
              <button
                onClick={() => setEditingFrame(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  {t('frameChampionName')}
                </label>
                <input
                  required
                  value={editDraft.championName}
                  onChange={(e) => setEditDraft((d) => ({ ...d, championName: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  {t('frameSeasonName')}
                </label>
                <input
                  required
                  value={editDraft.seasonName}
                  onChange={(e) => setEditDraft((d) => ({ ...d, seasonName: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  {t('framePortraitUrl')}
                </label>
                <input
                  value={editDraft.portraitUrl}
                  onChange={(e) => setEditDraft((d) => ({ ...d, portraitUrl: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  {t('frameCaption')}
                </label>
                <input
                  value={editDraft.caption}
                  onChange={(e) => setEditDraft((d) => ({ ...d, caption: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingFrame(null)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#1B2230]"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? t('loading') : t('save')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={t('delete')}
        message={t('deleteFrameConfirm', { name: deleteTarget?.championName })}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
