import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Plus,
  Trash2,
  Repeat,
  Shuffle,
  GitBranch,
  Crown,
  Check,
  Search,
  Trophy,
  Info,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAdmin } from '../../context/AdminContext';
import { useLanguage } from '../../i18n/LanguageContext';
import Avatar from '../common/Avatar';
import { TitleBadge, TimeControlBadge } from '../common/Badge';

const createEmptyStage = () => ({
  stageName: '',
  category: '',
  timeControl: '',
  gamesCount: '',
});

export default function CreateSeasonModal({ open, onClose, onCreated }) {
  const { showToast } = useAdmin();
  const { t } = useLanguage();

  const [players, setPlayers] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [format, setFormat] = useState('round_robin');
  const [legs, setLegs] = useState(1);
  const [swissRounds, setSwissRounds] = useState(4);
  const [seedingBasis, setSeedingBasis] = useState('internalElo');
  const [selectedIds, setSelectedIds] = useState([]);
  const [playerSearch, setPlayerSearch] = useState('');
  const [stages, setStages] = useState([createEmptyStage()]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStages([createEmptyStage()]);
    api
      .getPlayers()
      .then((list) => {
        const all = list || [];
        setPlayers(all);
        setSelectedIds(
          (format === 'tctky_league' ? all.slice(0, 6) : all).map((p) => p._id)
        );
      })
      .catch((err) => showToast(err.message, 'error'));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.chessUsername && p.chessUsername.toLowerCase().includes(q))
    );
  }, [players, playerSearch]);

  const totalGamesPerMatch = useMemo(
    () => stages.reduce((sum, s) => sum + (Number(s.gamesCount) || 0), 0),
    [stages]
  );

  if (!open) return null;

  const isTctky = format === 'tctky_league';
  const isPlayerCountValid = isTctky
    ? selectedIds.length >= 2 && selectedIds.length <= 6
    : selectedIds.length >= 3;

  const handleSelectFormat = (nextFormat) => {
    setFormat(nextFormat);
    if (nextFormat === 'tctky_league') {
      setSelectedIds((prev) => (prev.length > 6 ? prev.slice(0, 6) : prev));
    }
  };

  const togglePlayer = (id) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (isTctky && prev.length >= 6) {
        showToast(t('tctkyPlayersRangeError'), 'error');
        return prev;
      }
      return [...prev, id];
    });
  };

  const addStage = () => {
    setStages((prev) => [...prev, createEmptyStage()]);
  };

  const updateStage = (idx, field, val) => {
    setStages((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: val } : s)));
  };

  const removeStage = (idx) => {
    setStages((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast(`${t('seasonName')} is required`, 'error');
      return;
    }
    if (isTctky) {
      if (selectedIds.length < 2 || selectedIds.length > 6) {
        showToast(t('tctkyPlayersRangeError'), 'error');
        return;
      }
    } else {
      if (selectedIds.length < 3) {
        showToast(t('minPlayersError'), 'error');
        return;
      }

      const hasInvalidStage = stages.some(
        (s) =>
          !s.stageName.trim() ||
          !s.category ||
          !s.timeControl.trim() ||
          !(Number(s.gamesCount) >= 1)
      );
      if (hasInvalidStage) {
        showToast(t('stageIncompleteError'), 'error');
        return;
      }
    }

    setLoading(true);
    try {
      const payload = await api.createTournament({
        name: name.trim(),
        description: description.trim(),
        format,
        legs: format === 'round_robin' ? legs : 1,
        totalRounds: format === 'swiss' ? Number(swissRounds) : undefined,
        seedingBasis: isTctky ? 'random' : seedingBasis,
        playerIds: selectedIds,
        ...(isTctky
          ? {}
          : {
              seriesConfig: stages.map((s) => ({
                stageName: s.stageName.trim(),
                category: s.category,
                timeControl: s.timeControl.trim(),
                gamesCount: Math.max(1, Number(s.gamesCount) || 1),
              })),
            }),
      });
      showToast(t('seasonCreatedSuccess'), 'success');
      setName('');
      setDescription('');
      setStages([createEmptyStage()]);
      onCreated?.(payload);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const formatOptions = [
    { id: 'round_robin', icon: Repeat, title: t('format_round_robin'), desc: t('formatRRDesc') },
    { id: 'swiss', icon: Shuffle, title: t('format_swiss'), desc: t('formatSwissDesc') },
    { id: 'knockout', icon: GitBranch, title: t('format_knockout'), desc: t('formatKODesc') },
    { id: 'tctky_league', icon: Crown, title: t('format_tctky_league'), desc: t('formatTctkyDesc') },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-[#242C3D] bg-slate-50 dark:bg-[#10141C]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
              <Trophy className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {t('createSeasonTitle')}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#242C3D]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6">
          {/* 1. Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                {t('seasonName')} *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                {t('seedingBasisLabel')}
              </label>
              {isTctky ? (
                <div className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-violet-500/10 border border-violet-500/35 text-violet-700 dark:text-violet-300">
                  {t('tctkySeedAutoRandom')}
                </div>
              ) : (
                <select
                  value={seedingBasis}
                  onChange={(e) => setSeedingBasis(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white"
                >
                  <option value="internalElo">{t('seedInternalElo')}</option>
                  <option value="rapid">{t('seedRapid')}</option>
                  <option value="blitz">{t('seedBlitz')}</option>
                  <option value="bullet">{t('seedBullet')}</option>
                </select>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                {t('seasonDescription')}
              </label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('seasonDescriptionPlaceholder')}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              />
            </div>
          </div>

          {/* 2. Tournament Format Selection */}
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {t('chooseFormat')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {formatOptions.map((opt) => {
                const Icon = opt.icon;
                const active = format === opt.id;
                const isTctkyOpt = opt.id === 'tctky_league';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectFormat(opt.id)}
                    className={`p-4 rounded-2xl border text-left transition ${
                      active
                        ? isTctkyOpt
                          ? 'bg-violet-500/10 border-violet-500 ring-1 ring-violet-500/40'
                          : 'bg-amber-500/10 border-amber-500 ring-1 ring-amber-500/40'
                        : 'bg-slate-50 dark:bg-[#0E121A] border-slate-200 dark:border-[#242C3D] hover:border-amber-500/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <Icon
                        className={`w-4 h-4 ${
                          active
                            ? isTctkyOpt
                              ? 'text-violet-500'
                              : 'text-amber-500'
                            : 'text-slate-400'
                        }`}
                      />
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {opt.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Format-specific config */}
            {format === 'round_robin' && (
              <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {t('rrLegsLabel')}:
                  </span>
                  {[1, 2].map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setLegs(l)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                        legs === l
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : 'bg-white dark:bg-[#151A23] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#242C3D]'
                      }`}
                    >
                      {l === 1 ? t('leg1') : t('leg2')}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t('rrLegsHint')}
                </p>
              </div>
            )}

            {format === 'swiss' && (
              <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t('swissRoundsLabel')}:
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, selectedIds.length - 1)}
                  value={swissRounds}
                  onChange={(e) => setSwissRounds(Number(e.target.value))}
                  className="w-20 px-3 py-1.5 rounded-lg text-sm font-mono font-bold text-center bg-white dark:bg-[#151A23] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white"
                />
              </div>
            )}
          </div>

          {/* 3. Match Series Builder OR TCTKY Official Rules Box */}
          {isTctky ? (
            <div className="space-y-3 p-4 rounded-2xl bg-violet-500/5 border border-violet-500/35">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-violet-500 shrink-0" />
                  <h3 className="text-sm font-extrabold text-violet-700 dark:text-violet-300">
                    {t('tctkyRulesHeading')}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <TimeControlBadge category="rapid" timeControl="2×10+0" />
                  <TimeControlBadge category="blitz" timeControl="2×3+0" />
                  <TimeControlBadge category="bullet" timeControl="2×1+0" />
                </div>
              </div>
              <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <p>{t('tctkyRule1')}</p>
                <p>{t('tctkyRule2')}</p>
                <p>{t('tctkyRule3')}</p>
                <p>{t('tctkyRule4')}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {t('matchSeriesBuilder')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('matchSeriesDesc')}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                {t('totalGamesPerMatch', { count: totalGamesPerMatch })}
              </span>
            </div>

            {/* Column Headers for Match Series Stages (Desktop/Tablet) */}
            <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-2.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <div className="sm:col-span-3">{t('stageName')}</div>
              <div className="sm:col-span-3">{t('stageCategory')}</div>
              <div className="sm:col-span-3">{t('stageTimeControl')}</div>
              <div className="sm:col-span-2 text-center">{t('stageGamesCount')}</div>
              <div className="sm:col-span-1" />
            </div>

            {/* Stages rows */}
            <div className="space-y-2">
              {stages.map((st, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 sm:gap-2 items-end sm:items-center bg-white dark:bg-[#151A23] p-3 sm:p-2.5 rounded-xl border border-slate-200 dark:border-[#242C3D]"
                >
                  <div className="col-span-1 sm:col-span-3">
                    <label className="sm:hidden block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      {t('stageName')}
                    </label>
                    <input
                      required
                      value={st.stageName}
                      onChange={(e) => updateStage(idx, 'stageName', e.target.value)}
                      placeholder={t('stageNamePlaceholder')}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#242C3D] placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-3">
                    <label className="sm:hidden block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      {t('stageCategory')}
                    </label>
                    <select
                      required
                      value={st.category}
                      onChange={(e) => updateStage(idx, 'category', e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#242C3D] ${
                        !st.category
                          ? 'text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      <option value="" disabled>
                        {t('stageCategoryPlaceholder')}
                      </option>
                      <option value="bullet" className="text-slate-900 dark:text-white">
                        Bullet
                      </option>
                      <option value="blitz" className="text-slate-900 dark:text-white">
                        Blitz
                      </option>
                      <option value="rapid" className="text-slate-900 dark:text-white">
                        Rapid
                      </option>
                      <option value="classical" className="text-slate-900 dark:text-white">
                        Classical
                      </option>
                      <option value="custom" className="text-slate-900 dark:text-white">
                        Custom
                      </option>
                    </select>
                  </div>
                  <div className="col-span-1 sm:col-span-3">
                    <label className="sm:hidden block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      {t('stageTimeControl')}
                    </label>
                    <input
                      required
                      value={st.timeControl}
                      onChange={(e) => updateStage(idx, 'timeControl', e.target.value)}
                      placeholder={t('stageTimeControlPlaceholder')}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#242C3D] placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2 flex items-end gap-2">
                    <div className="flex-1">
                      <label className="sm:hidden block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        {t('stageGamesCount')}
                      </label>
                      <input
                        required
                        type="number"
                        min={1}
                        max={20}
                        value={st.gamesCount}
                        onChange={(e) =>
                          updateStage(idx, 'gamesCount', e.target.value === '' ? '' : e.target.value)
                        }
                        placeholder={t('stageGamesPlaceholder')}
                        className="w-full px-2 py-1.5 rounded-lg text-xs font-mono text-center bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#242C3D] placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeStage(idx)}
                      disabled={stages.length <= 1}
                      className="sm:hidden p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 disabled:opacity-30 transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="hidden sm:flex sm:col-span-1 justify-end">
                    <button
                      type="button"
                      onClick={() => removeStage(idx)}
                      disabled={stages.length <= 1}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 disabled:opacity-30 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addStage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35 hover:bg-amber-500/25 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('addStage')}</span>
            </button>
          </div>
          )}

          {/* 4. Select Club Players */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {isTctky ? t('tctkySelectPlayers') : t('selectPlayers')}
                </h3>
                <span
                  className={`text-xs font-semibold ${
                    isPlayerCountValid
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-500'
                  }`}
                >
                  {t('selectedCount', { count: selectedIds.length })}
                  {isTctky ? ' / 6' : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:flex-initial">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={playerSearch}
                    onChange={(e) => setPlayerSearch(e.target.value)}
                    placeholder={t('search')}
                    className="w-full sm:w-44 pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#242C3D]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(
                      (isTctky ? players.slice(0, 6) : players).map((p) => p._id)
                    )
                  }
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[#1B2230] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#242C3D]"
                >
                  {t('selectAll')}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[#1B2230] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#242C3D]"
                >
                  {t('deselectAll')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {filteredPlayers.map((p) => {
                const checked = selectedIds.includes(p._id);
                return (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => togglePlayer(p._id)}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition ${
                      checked
                        ? 'bg-emerald-500/10 border-emerald-500/50'
                        : 'bg-slate-50 dark:bg-[#0E121A] border-slate-200 dark:border-[#242C3D] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={p.avatar} name={p.name} size="xs" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <TitleBadge title={p.title} />
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {p.name}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          Int {p.internalElo} · R {p.chessElo?.rapid ?? '-'}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                        checked
                          ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#242C3D]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#1B2230] hover:bg-slate-200 dark:hover:bg-[#242C3D]"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={loading || !isPlayerCountValid}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20 transition disabled:opacity-50"
            >
              <Trophy className="w-4 h-4" />
              <span>{loading ? t('loading') : t('createNewSeason')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
