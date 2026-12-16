import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Clock,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Flag,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

const PRESETS = [
  { label: '1+0', minutes: 1, inc: 0, tag: 'Bullet' },
  { label: '2+1', minutes: 2, inc: 1, tag: 'Bullet' },
  { label: '3+0', minutes: 3, inc: 0, tag: 'Blitz' },
  { label: '3+2', minutes: 3, inc: 2, tag: 'Blitz' },
  { label: '5+0', minutes: 5, inc: 0, tag: 'Blitz' },
  { label: '10+0', minutes: 10, inc: 0, tag: 'Rapid' },
  { label: '15+10', minutes: 15, inc: 10, tag: 'Rapid' },
  { label: '30+0', minutes: 30, inc: 0, tag: 'Classical' },
];

function formatClockMs(ms) {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const tenths = Math.floor((clamped % 1000) / 100);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  if (clamped < 20000) {
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function ChessClockView() {
  const { t } = useLanguage();
  const [baseMinutes, setBaseMinutes] = useState(5);
  const [incrementSec, setIncrementSec] = useState(0);
  const [customMin, setCustomMin] = useState(5);
  const [customInc, setCustomInc] = useState(0);

  const [time1, setTime1] = useState(5 * 60 * 1000);
  const [time2, setTime2] = useState(5 * 60 * 1000);
  const [moves1, setMoves1] = useState(0);
  const [moves2, setMoves2] = useState(0);
  const [name1, setName1] = useState('');
  const [name2, setName2] = useState('');

  // activeSide: null | 1 | 2
  const [activeSide, setActiveSide] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [flaggedSide, setFlaggedSide] = useState(null);
  const [soundOn, setSoundOn] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const lastTickRef = useRef(null);
  const audioCtxRef = useRef(null);
  const containerRef = useRef(null);

  const playTone = useCallback(
    (freq = 520, duration = 0.055, type = 'sine') => {
      if (!soundOn) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
        const ctx = audioCtxRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // ignore audio context restrictions
      }
    },
    [soundOn]
  );

  // High-precision countdown interval
  useEffect(() => {
    if (!activeSide || isPaused || flaggedSide) return undefined;
    lastTickRef.current = performance.now();

    const interval = setInterval(() => {
      const now = performance.now();
      const delta = now - (lastTickRef.current || now);
      lastTickRef.current = now;

      if (activeSide === 1) {
        setTime1((prev) => {
          const next = Math.max(0, prev - delta);
          if (next === 0) {
            setFlaggedSide(1);
            setActiveSide(null);
            playTone(220, 0.5, 'sawtooth');
          }
          return next;
        });
      } else if (activeSide === 2) {
        setTime2((prev) => {
          const next = Math.max(0, prev - delta);
          if (next === 0) {
            setFlaggedSide(2);
            setActiveSide(null);
            playTone(220, 0.5, 'sawtooth');
          }
          return next;
        });
      }
    }, 50);

    return () => clearInterval(interval);
  }, [activeSide, isPaused, flaggedSide, playTone]);

  const applyTimeControl = (mins, inc) => {
    const m = Math.max(0.5, Number(mins) || 1);
    const i = Math.max(0, Number(inc) || 0);
    setBaseMinutes(m);
    setIncrementSec(i);
    setCustomMin(m);
    setCustomInc(i);
    setTime1(m * 60 * 1000);
    setTime2(m * 60 * 1000);
    setMoves1(0);
    setMoves2(0);
    setActiveSide(null);
    setIsPaused(false);
    setFlaggedSide(null);
  };

  const handleReset = () => {
    setTime1(baseMinutes * 60 * 1000);
    setTime2(baseMinutes * 60 * 1000);
    setMoves1(0);
    setMoves2(0);
    setActiveSide(null);
    setIsPaused(false);
    setFlaggedSide(null);
  };

  const handlePressSide = useCallback(
    (side) => {
      if (flaggedSide) return;

      // Before game starts: tapping side 1 starts side 2's clock (and vice versa)
      if (activeSide === null) {
        setActiveSide(side === 1 ? 2 : 1);
        setIsPaused(false);
        playTone(620, 0.05);
        return;
      }

      if (isPaused) return;
      if (activeSide !== side) return;

      // Finish turn: add Fischer increment and switch active side
      if (side === 1) {
        setTime1((prev) => prev + incrementSec * 1000);
        setMoves1((m) => m + 1);
        setActiveSide(2);
        playTone(640, 0.05);
      } else {
        setTime2((prev) => prev + incrementSec * 1000);
        setMoves2((m) => m + 1);
        setActiveSide(1);
        playTone(500, 0.05);
      }
    },
    [activeSide, flaggedSide, incrementSec, isPaused, playTone]
  );

  // Spacebar shortcut to switch turns
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (flaggedSide) return;
        if (activeSide === null) {
          handlePressSide(2); // Starts White (Side 1)
        } else if (!isPaused) {
          handlePressSide(activeSide);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSide, flaggedSide, handlePressSide, isPaused]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore
    }
  };

  const renderClockPad = (side, ms, moves, playerName, setPlayerName, defaultLabel) => {
    const isActive = activeSide === side && !isPaused && !flaggedSide;
    const isFlagged = flaggedSide === side;
    const isLow = ms < 30000 && ms > 0;

    return (
      <div
        onClick={() => handlePressSide(side)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && handlePressSide(side)}
        className={`relative rounded-3xl p-6 sm:p-8 flex flex-col justify-between min-h-[260px] sm:min-h-[320px] select-none cursor-pointer border-2 transition-all ${
          isFlagged
            ? 'bg-rose-600/20 border-rose-500 shadow-2xl shadow-rose-500/20'
            : isActive
              ? isLow
                ? 'bg-rose-500/15 border-rose-500 shadow-2xl shadow-rose-500/15 scale-[1.01]'
                : 'bg-amber-500/15 border-amber-500 shadow-2xl shadow-amber-500/15 scale-[1.01]'
              : 'bg-white dark:bg-[#151A23] border-slate-200 dark:border-[#242C3D] opacity-85 hover:opacity-100'
        }`}
      >
        {/* Top Row: Editable Player Name + Color indicator */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span
              className={`w-5 h-5 rounded-md border shrink-0 ${
                side === 1
                  ? 'bg-white border-slate-400 shadow-inner'
                  : 'bg-slate-900 border-slate-500'
              }`}
            />
            <input
              value={playerName}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder={defaultLabel}
              className="bg-transparent font-extrabold text-base sm:text-lg text-slate-900 dark:text-white focus:outline-none border-b border-transparent focus:border-amber-500 min-w-0 w-full max-w-[14rem]"
            />
          </div>
          <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold whitespace-nowrap shrink-0 bg-slate-100 dark:bg-[#0B0E14] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#242C3D]">
            {t('clockMoves', { n: moves })}
          </span>
        </div>

        {/* Giant Digital Clock Readout */}
        <div className="text-center my-6">
          <div
            className={`font-mono font-black tracking-tight text-6xl sm:text-7xl md:text-8xl transition-colors ${
              isFlagged
                ? 'text-rose-500'
                : isActive
                  ? isLow
                    ? 'text-rose-500 animate-pulse'
                    : 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {formatClockMs(ms)}
          </div>
          {isFlagged && (
            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-extrabold uppercase tracking-wider">
              <Flag className="w-3.5 h-3.5" />
              <span>{t('clockFlagged')}</span>
            </div>
          )}
        </div>

        {/* Bottom Hint */}
        <div className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
          {isActive ? t('clockTapToSwitch') : `${baseMinutes}+${incrementSec}`}
        </div>
      </div>
    );
  };

  return (
    <div ref={containerRef} className="space-y-6 max-w-5xl mx-auto p-2 rounded-3xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <Clock className="w-7 h-7 text-amber-500" />
            <span>{t('clockTitle')}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('clockSubtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSoundOn((s) => !s)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] text-slate-700 dark:text-slate-200"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-emerald-500" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            <span>{soundOn ? t('clockSoundOn') : t('clockSoundOff')}</span>
          </button>
          <button
            onClick={toggleFullscreen}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] text-slate-700 dark:text-slate-200"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{t('clockFullscreen')}</span>
          </button>
        </div>
      </div>

      {/* Presets & Custom Config Bar */}
      <div className="rounded-2xl p-4 bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => {
            const active = baseMinutes === p.minutes && incrementSec === p.inc;
            return (
              <button
                key={p.label}
                onClick={() => applyTimeControl(p.minutes, p.inc)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                    : 'bg-slate-50 dark:bg-[#0E121A] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#242C3D] hover:border-amber-500/50'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyTimeControl(customMin, customInc);
          }}
          className="flex items-center gap-2 text-xs"
        >
          <input
            type="number"
            min={1}
            max={180}
            value={customMin}
            onChange={(e) => setCustomMin(Number(e.target.value))}
            className="w-16 px-2.5 py-1.5 rounded-lg font-mono text-center bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
            title={t('clockMinutes')}
          />
          <span className="font-bold text-slate-400">+</span>
          <input
            type="number"
            min={0}
            max={60}
            value={customInc}
            onChange={(e) => setCustomInc(Number(e.target.value))}
            className="w-16 px-2.5 py-1.5 rounded-lg font-mono text-center bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
            title={t('clockIncrement')}
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg font-bold bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            {t('clockApply')}
          </button>
        </form>
      </div>

      {/* Two Large Interactive Clock Pads */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {renderClockPad(1, time1, moves1, name1, setName1, t('clockPlayer1'))}
        {renderClockPad(2, time2, moves2, name2, setName2, t('clockPlayer2'))}
      </div>

      {/* Central Control Bar */}
      <div className="flex items-center justify-center gap-3">
        {activeSide === null && !flaggedSide ? (
          <button
            onClick={() => {
              setActiveSide(1);
              setIsPaused(false);
              playTone(620, 0.05);
            }}
            className="flex items-center gap-2 px-7 py-3 rounded-2xl text-sm font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg transition"
          >
            <Play className="w-5 h-5" />
            <span>{t('clockStart')}</span>
          </button>
        ) : (
          !flaggedSide && (
            <button
              onClick={() => setIsPaused((p) => !p)}
              className="flex items-center gap-2 px-7 py-3 rounded-2xl text-sm font-extrabold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg transition"
            >
              {isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
              <span>{isPaused ? t('clockResume') : t('clockPause')}</span>
            </button>
          )
        )}

        <button
          onClick={handleReset}
          className="flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] text-slate-700 dark:text-slate-200 hover:border-amber-500/50 transition"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{t('clockReset')}</span>
        </button>
      </div>
    </div>
  );
}
