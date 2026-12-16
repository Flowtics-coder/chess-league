import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Chessboard } from 'react-chessboard';
import {
  X,
  SkipBack,
  ChevronLeft,
  ChevronRight,
  SkipForward,
  Play,
  Pause,
  RotateCw,
  Copy,
  Download,
  Clock,
  Check,
  ExternalLink,
} from 'lucide-react';
import { parsePgnWithClocks } from '../../utils/pgnParser';
import { useLanguage } from '../../i18n/LanguageContext';
import { TimeControlBadge } from '../common/Badge';

export default function PgnViewerModal({ game, onClose }) {
  const { t } = useLanguage();
  const [ply, setPly] = useState(0);
  const [orientation, setOrientation] = useState('white');
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(900);
  const [copied, setCopied] = useState(false);
  const activeMoveRef = useRef(null);

  const parsed = useMemo(() => {
    if (!game?.pgn) return null;
    return parsePgnWithClocks(game.pgn, game.timeControl);
  }, [game]);

  const positions = parsed?.positions || [];
  const maxPly = Math.max(0, positions.length - 1);
  const currentPos = positions[ply] || positions[0];

  // Reset ply when opening a new game
  useEffect(() => {
    setPly(0);
    setIsPlaying(false);
    setOrientation('white');
  }, [game]);

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying) return undefined;
    if (ply >= maxPly) {
      setIsPlaying(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      setPly((p) => {
        if (p + 1 >= maxPly) {
          setIsPlaying(false);
          return maxPly;
        }
        return p + 1;
      });
    }, speedMs);
    return () => clearTimeout(timer);
  }, [isPlaying, ply, maxPly, speedMs]);

  // Auto-scroll active move into view
  useEffect(() => {
    if (activeMoveRef.current) {
      activeMoveRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [ply]);

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e) => {
      if (!game) return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setPly((p) => Math.min(maxPly, p + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setPly((p) => Math.max(0, p - 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setIsPlaying(false);
        setPly(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setIsPlaying(false);
        setPly(maxPly);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => {
          if (!prev && ply >= maxPly) setPly(0);
          return !prev;
        });
      } else if (e.key === 'f' || e.key === 'F') {
        setOrientation((o) => (o === 'white' ? 'black' : 'white'));
      }
    },
    [game, maxPly, onClose, ply]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  if (!game) return null;

  const whiteName = game.whitePlayer?.name || parsed?.headers?.White || 'White';
  const blackName = game.blackPlayer?.name || parsed?.headers?.Black || 'Black';
  const resultLabel = game.result || parsed?.headers?.Result || '*';
  const openingLabel = parsed?.headers?.Opening || parsed?.headers?.ECO || '';

  const customSquareStyles = {};
  if (currentPos?.from && currentPos?.to) {
    customSquareStyles[currentPos.from] = { backgroundColor: 'rgba(245, 158, 11, 0.38)' };
    customSquareStyles[currentPos.to] = { backgroundColor: 'rgba(16, 185, 129, 0.42)' };
  }

  // Group moves into full-move pairs for 2-column SAN table
  const moveRows = [];
  for (let i = 1; i < positions.length; i += 2) {
    moveRows.push({
      moveNumber: Math.ceil(i / 2),
      white: positions[i] || null,
      black: positions[i + 1] || null,
    });
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(game.pgn || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownload = () => {
    const blob = new Blob([game.pgn || ''], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${whiteName.replace(/\s+/g, '_')}_vs_${blackName.replace(/\s+/g, '_')}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const topPlayer =
    orientation === 'white'
      ? {
          color: 'b',
          name: blackName,
          elo: game.blackPlayer?.internalElo,
          clock: currentPos?.blackClock || '--:--',
          seconds: currentPos?.blackSeconds,
          isActive: currentPos?.activeTurn === 'b' && ply < maxPly,
        }
      : {
          color: 'w',
          name: whiteName,
          elo: game.whitePlayer?.internalElo,
          clock: currentPos?.whiteClock || '--:--',
          seconds: currentPos?.whiteSeconds,
          isActive: currentPos?.activeTurn === 'w' && ply < maxPly,
        };

  const bottomPlayer =
    orientation === 'white'
      ? {
          color: 'w',
          name: whiteName,
          elo: game.whitePlayer?.internalElo,
          clock: currentPos?.whiteClock || '--:--',
          seconds: currentPos?.whiteSeconds,
          isActive: currentPos?.activeTurn === 'w' && ply < maxPly,
        }
      : {
          color: 'b',
          name: blackName,
          elo: game.blackPlayer?.internalElo,
          clock: currentPos?.blackClock || '--:--',
          seconds: currentPos?.blackSeconds,
          isActive: currentPos?.activeTurn === 'b' && ply < maxPly,
        };

  const renderPlayerClockBar = (info) => {
    const isLowTime = info.seconds !== null && info.seconds !== undefined && info.seconds <= 30;
    const isCritical = info.seconds !== null && info.seconds !== undefined && info.seconds <= 10;

    return (
      <div
        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all ${
          info.isActive
            ? 'bg-slate-100 dark:bg-[#1B2230] border-amber-500/50 shadow-sm'
            : 'bg-slate-50 dark:bg-[#111620] border-slate-200 dark:border-[#242C3D]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-4 h-4 rounded-sm border shrink-0 ${
              info.color === 'w'
                ? 'bg-white border-slate-400 shadow-inner'
                : 'bg-slate-900 border-slate-500'
            }`}
          />
          <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
            {info.name}
          </span>
          {info.elo && (
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              ({info.elo})
            </span>
          )}
          {info.isActive && (
            <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300">
              {t('clockActive')}
            </span>
          )}
        </div>

        {/* Synchronized Digital Clock */}
        <div
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-mono text-base font-bold tracking-tight border ${
            isCritical
              ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300 border-rose-500/50'
              : isLowTime
                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/50'
                : info.isActive
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                  : 'bg-white dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#242C3D]'
          }`}
        >
          <Clock className="w-3.5 h-3.5 opacity-80" />
          <span>{info.clock}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-5xl rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-[#242C3D] bg-slate-50 dark:bg-[#10141C]">
          <div className="flex items-center flex-wrap gap-2.5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t('pgnViewerTitle')}
            </h2>
            {game.timeControl && (
              <TimeControlBadge
                category={game.category}
                timeControl={game.timeControl}
                isTiebreak={game.isTiebreak}
              />
            )}
            <span className="px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
              {resultLabel}
            </span>
            {openingLabel && (
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">
                {openingLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {game.chessComUrl && (
              <a
                href={game.chessComUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition"
              >
                <span>Chess.com</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1B2230] border border-slate-200 dark:border-[#242C3D] hover:bg-slate-100 dark:hover:bg-[#242C3D] transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t('copiedPgn') : t('copyPgn')}</span>
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1B2230] border border-slate-200 dark:border-[#242C3D] hover:bg-slate-100 dark:hover:bg-[#242C3D] transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('downloadPgn')}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#242C3D] transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!parsed?.valid ? (
          <div className="p-10 text-center text-rose-500 font-medium">
            {parsed?.error || 'Could not parse PGN.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5">
            {/* Left: Board + Top/Bottom Player Clock Bars */}
            <div className="lg:col-span-7 flex flex-col gap-2.5 max-w-[540px] w-full mx-auto">
              {renderPlayerClockBar(topPlayer)}

              <div className="w-full aspect-square rounded-xl overflow-hidden border-2 border-slate-300 dark:border-[#242C3D] shadow-xl">
                <Chessboard
                  id="pgn-viewer-board"
                  position={currentPos?.fen || 'start'}
                  boardOrientation={orientation}
                  arePiecesDraggable={false}
                  animationDuration={180}
                  customDarkSquareStyle={{ backgroundColor: '#4b6584' }}
                  customLightSquareStyle={{ backgroundColor: '#dfe6e9' }}
                  customSquareStyles={customSquareStyles}
                />
              </div>

              {renderPlayerClockBar(bottomPlayer)}

              {/* Playback Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setIsPlaying(false);
                      setPly(0);
                    }}
                    disabled={ply === 0}
                    title="First (|<)"
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#1B2230] border border-slate-200 dark:border-[#242C3D] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#242C3D] disabled:opacity-40 transition"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setIsPlaying(false);
                      setPly((p) => Math.max(0, p - 1));
                    }}
                    disabled={ply === 0}
                    title="Previous (<)"
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#1B2230] border border-slate-200 dark:border-[#242C3D] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#242C3D] disabled:opacity-40 transition"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (!isPlaying && ply >= maxPly) setPly(0);
                      setIsPlaying((prev) => !prev);
                    }}
                    title={isPlaying ? t('pausePlay') : t('autoPlay')}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-sm transition"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>{isPlaying ? t('pausePlay') : t('autoPlay')}</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsPlaying(false);
                      setPly((p) => Math.min(maxPly, p + 1));
                    }}
                    disabled={ply >= maxPly}
                    title="Next (>)"
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#1B2230] border border-slate-200 dark:border-[#242C3D] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#242C3D] disabled:opacity-40 transition"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setIsPlaying(false);
                      setPly(maxPly);
                    }}
                    disabled={ply >= maxPly}
                    title="Last (>|)"
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#1B2230] border border-slate-200 dark:border-[#242C3D] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#242C3D] disabled:opacity-40 transition"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {/* Speed selector */}
                  <select
                    value={speedMs}
                    onChange={(e) => setSpeedMs(Number(e.target.value))}
                    className="px-2.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[#1B2230] border border-slate-200 dark:border-[#242C3D] text-slate-700 dark:text-slate-200"
                  >
                    <option value={1500}>0.5x</option>
                    <option value={900}>1x</option>
                    <option value={450}>2x</option>
                  </select>

                  {/* Flip board */}
                  <button
                    onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[#1B2230] border border-slate-200 dark:border-[#242C3D] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#242C3D] transition"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{t('flipBoard')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Move List & Info */}
            <div className="lg:col-span-5 flex flex-col rounded-xl border border-slate-200 dark:border-[#242C3D] bg-slate-50 dark:bg-[#0E121A] overflow-hidden max-h-[610px]">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-[#242C3D] bg-white dark:bg-[#151A23]">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {t('moveList')}
                </span>
                <span className="text-xs font-mono text-amber-600 dark:text-amber-400 font-semibold">
                  {t('moveProgress', { current: ply, total: maxPly })}
                </span>
              </div>

              {!parsed.hasClockData && (
                <div className="px-4 py-2 text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border-b border-amber-500/20">
                  {t('noClockTags')}
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    setPly(0);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    ply === 0
                      ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold'
                      : 'text-slate-500 hover:bg-slate-200/70 dark:hover:bg-[#1B2230]'
                  }`}
                >
                  0. {t('startPos')}
                </button>

                {moveRows.map((row) => (
                  <div
                    key={row.moveNumber}
                    className="grid grid-cols-12 items-center gap-1 text-xs font-mono"
                  >
                    <div className="col-span-2 text-right pr-2 text-slate-400 dark:text-slate-500 select-none">
                      {row.moveNumber}.
                    </div>

                    {/* White move */}
                    <div className="col-span-5">
                      {row.white && (
                        <button
                          ref={ply === row.white.ply ? activeMoveRef : null}
                          onClick={() => {
                            setIsPlaying(false);
                            setPly(row.white.ply);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition ${
                            ply === row.white.ply
                              ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                              : 'text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#1B2230]'
                          }`}
                        >
                          <span>{row.white.san}</span>
                          {row.white.moveClockText && (
                            <span
                              className={`text-[10px] ${
                                ply === row.white.ply
                                  ? 'text-slate-900/80'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {row.white.moveClockText}
                            </span>
                          )}
                        </button>
                      )}
                    </div>

                    {/* Black move */}
                    <div className="col-span-5">
                      {row.black && (
                        <button
                          ref={ply === row.black.ply ? activeMoveRef : null}
                          onClick={() => {
                            setIsPlaying(false);
                            setPly(row.black.ply);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition ${
                            ply === row.black.ply
                              ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                              : 'text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#1B2230]'
                          }`}
                        >
                          <span>{row.black.san}</span>
                          {row.black.moveClockText && (
                            <span
                              className={`text-[10px] ${
                                ply === row.black.ply
                                  ? 'text-slate-900/80'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {row.black.moveClockText}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-4 py-2.5 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-[#242C3D] bg-white dark:bg-[#151A23]">
                {t('keyboardHints')}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
