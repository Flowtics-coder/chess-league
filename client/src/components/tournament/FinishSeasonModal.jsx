import React, { useState, useMemo } from 'react';
import { Crown, X, Trophy } from 'lucide-react';
import { api } from '../../services/api';
import { useAdmin } from '../../context/AdminContext';
import { useLanguage } from '../../i18n/LanguageContext';
import Avatar from '../common/Avatar';
import { formatScore } from '../../utils/formatters';

export default function FinishSeasonModal({ open, tournament, matches = [], standings = [], onClose, onFinished }) {
  const { showToast } = useAdmin();
  const { t } = useLanguage();
  const [caption, setCaption] = useState('');
  const [loading, setLoading] = useState(false);

  const previewTop3 = useMemo(() => {
    if (!tournament) return [];
    if (tournament.format === 'knockout') {
      const finalMatch = matches.find(
        (m) => m.bracketType === 'main' && m.round === tournament.totalRounds
      );
      const thirdMatch = matches.find((m) => m.bracketType === 'third_place');
      const items = [];
      if (finalMatch?.winner) {
        const wId = String(finalMatch.winner._id || finalMatch.winner);
        const first = String(finalMatch.playerA?._id) === wId ? finalMatch.playerA : finalMatch.playerB;
        const second = String(finalMatch.playerA?._id) === wId ? finalMatch.playerB : finalMatch.playerA;
        items.push({ place: 1, player: first, sub: t('place1') });
        items.push({ place: 2, player: second, sub: t('place2') });
      }
      if (thirdMatch?.winner) {
        const wId = String(thirdMatch.winner._id || thirdMatch.winner);
        const third = String(thirdMatch.playerA?._id) === wId ? thirdMatch.playerA : thirdMatch.playerB;
        items.push({ place: 3, player: third, sub: t('place3') });
      }
      return items;
    }

    if (tournament.format === 'tctky_league') {
      const finalMatch = matches.find((m) => m.stage === 'final');
      const items = [];
      if (finalMatch?.winner) {
        const wId = String(finalMatch.winner._id || finalMatch.winner);
        const first =
          String(finalMatch.playerA?._id) === wId ? finalMatch.playerA : finalMatch.playerB;
        const second =
          String(finalMatch.playerA?._id) === wId ? finalMatch.playerB : finalMatch.playerA;
        const firstScore =
          String(finalMatch.playerA?._id) === wId ? finalMatch.scoreA : finalMatch.scoreB;
        const secondScore =
          String(finalMatch.playerA?._id) === wId ? finalMatch.scoreB : finalMatch.scoreA;
        items.push({
          place: 1,
          player: first,
          sub: `${t('roundFinal')}: ${formatScore(firstScore)} - ${formatScore(secondScore)}`,
        });
        items.push({
          place: 2,
          player: second,
          sub: `${t('roundFinal')}: ${formatScore(secondScore)} - ${formatScore(firstScore)}`,
        });
      }
      const thirdRow = standings[2];
      if (thirdRow?.player) {
        items.push({
          place: 3,
          player: thirdRow.player,
          sub: `${formatScore(thirdRow.matchPoints)} pts · ${thirdRow.primaryTiebreakLabel}: ${thirdRow.primaryTiebreakValue}`,
        });
      }
      return items;
    }

    return standings.slice(0, 3).map((row, i) => ({
      place: i + 1,
      player: row.player,
      sub: `${formatScore(row.matchPoints)} pts · ${row.primaryTiebreakLabel}: ${row.primaryTiebreakValue}`,
    }));
  }, [tournament, matches, standings, t]);

  if (!open || !tournament) return null;

  const tctkyMissingFinalWinner =
    tournament.format === 'tctky_league' &&
    !matches.find((m) => m.stage === 'final' && m.status === 'completed' && m.winner);

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const res = await api.finishTournament(tournament._id, { caption: caption.trim() });
      showToast(t('seasonFinishedSuccess'), 'success');
      onFinished?.(res);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#242C3D] bg-slate-50 dark:bg-[#10141C]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
              <Crown className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {t('finishSeasonTitle')}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('finishSeasonDesc', { name: tournament.name })}
          </p>

          {tctkyMissingFinalWinner && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
              {t('tctkyFinalWaiting')}
            </div>
          )}

          {previewTop3.length > 0 && (
            <div className="space-y-2">
              {previewTop3.map((item) => (
                <div
                  key={item.place}
                  className={`flex items-center justify-between p-3 rounded-xl border ${
                    item.place === 1
                      ? 'bg-amber-500/10 border-amber-500/40'
                      : 'bg-slate-50 dark:bg-[#0E121A] border-slate-200 dark:border-[#242C3D]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-extrabold text-xs ${
                        item.place === 1
                          ? 'bg-amber-400 text-slate-950'
                          : item.place === 2
                            ? 'bg-slate-300 text-slate-950'
                            : 'bg-orange-600 text-white'
                      }`}
                    >
                      #{item.place}
                    </span>
                    <Avatar src={item.player?.avatar} name={item.player?.name} size="sm" />
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">
                        {item.player?.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{item.sub}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              {t('championCaptionLabel')}
            </label>
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={t('championCaptionPlaceholder')}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-slate-50 dark:bg-[#10141C] border-t border-slate-200 dark:border-[#242C3D]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-[#1B2230] border border-slate-200 dark:border-[#242C3D]"
          >
            {t('cancel')}
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading || tctkyMissingFinalWinner}
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition disabled:opacity-50"
          >
            <Trophy className="w-4 h-4" />
            <span>{loading ? t('loading') : t('finishConfirmBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
