import React, { useState, useEffect } from 'react';
import { X, Download, Search, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatDateTime } from '../../utils/formatters';

export default function ChessComImportModal({
  open,
  subGame,
  onImport,
  onClose,
}) {
  const { t, lang } = useLanguage();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [games, setGames] = useState([]);
  const [searched, setSearched] = useState(false);

  const whiteUser = subGame?.whitePlayer?.chessUsername || '';
  const blackUser = subGame?.blackPlayer?.chessUsername || '';

  const doSearch = async (targetYear = year, targetMonth = month) => {
    if (!whiteUser || !blackUser) return;
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const res = await api.fetchChessComGames({
        white: whiteUser,
        black: blackUser,
        year: targetYear,
        month: targetMonth,
        includeSwapped: true,
      });
      setGames(res.games || []);
    } catch (err) {
      setError(err.message || 'Failed to fetch games from Chess.com');
      setGames([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && whiteUser && blackUser) {
      const d = new Date();
      setYear(d.getFullYear());
      setMonth(d.getMonth() + 1);
      setGames([]);
      setSearched(false);
      setError('');
      doSearch(d.getFullYear(), d.getMonth() + 1);
    }
  }, [open, whiteUser, blackUser]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !subGame) return null;

  const years = [];
  for (let y = now.getFullYear(); y >= 2020; y -= 1) years.push(y);

  const handleSelectGame = (g) => {
    // If colors were swapped in the Chess.com game compared to this sub-game, invert 1-0 <-> 0-1 for the sub-game score?
    // Actually keep the exact Chess.com PGN and normalized result if exact match; if swapped, warn/flip score appropriately
    let mappedResult = g.normalizedResult;
    if (g.colorsSwapped && mappedResult) {
      if (mappedResult === '1-0') mappedResult = '0-1';
      else if (mappedResult === '0-1') mappedResult = '1-0';
    }
    onImport({
      result: mappedResult,
      pgn: g.pgn || '',
      chessComUrl: g.url || '',
      playedAt: g.endTime || new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#242C3D] bg-slate-50 dark:bg-[#10141C]">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {t('importModalTitle')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {subGame.whitePlayer?.name} ({whiteUser ? `@${whiteUser}` : '—'}) vs{' '}
              {subGame.blackPlayer?.name} ({blackUser ? `@${blackUser}` : '—'})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#242C3D]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {!whiteUser || !blackUser ? (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-sm flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{t('importNoUsername')}</span>
            </div>
          ) : (
            <>
              {/* Month / Year Picker */}
              <div className="flex flex-wrap items-end gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D]">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    {t('importMonth')}
                  </label>
                  <select
                    value={month}
                    onChange={(e) => setMonth(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl text-sm bg-white dark:bg-[#151A23] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>
                        {String(m).padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    {t('importYear')}
                  </label>
                  <select
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl text-sm bg-white dark:bg-[#151A23] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white"
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={() => doSearch(year, month)}
                  disabled={loading}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition disabled:opacity-60"
                >
                  {loading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  <span>{t('importSearchBtn')}</span>
                </button>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-sm">
                  {error}
                </div>
              )}

              {loading && (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  {t('importSearching')}
                </div>
              )}

              {!loading && searched && games.length === 0 && !error && (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  {t('importNoGames', {
                    white: whiteUser,
                    black: blackUser,
                    month: String(month).padStart(2, '0'),
                    year,
                  })}
                </div>
              )}

              {!loading && games.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    {t('importFoundCount', { count: games.length })}
                  </div>
                  {games.map((g, idx) => (
                    <div
                      key={g.url || idx}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121A] border border-slate-200 dark:border-[#242C3D] flex flex-wrap items-center justify-between gap-3 hover:border-amber-500/40 transition"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-200 dark:bg-[#1B2230] text-slate-700 dark:text-slate-200">
                            {g.timeClass?.toUpperCase()} {g.timeControl}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                            {g.normalizedResult || '?'}
                          </span>
                          {g.colorsSwapped ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              <AlertTriangle className="w-3 h-3" />
                              {t('importColorsSwapped')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" />
                              {t('importExactColors')}
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          ♔ {g.white.username} ({g.white.rating ?? '?'}) vs ♚ {g.black.username} (
                          {g.black.rating ?? '?'})
                        </div>
                        {g.endTime && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {formatDateTime(g.endTime, lang)}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => handleSelectGame(g)}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('importBtn')}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
