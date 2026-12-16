import React, { useMemo } from 'react';
import { Trophy, Medal, AlertCircle, Sparkles, Calendar } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatDateOnly, formatScore, localizeRoundName } from '../../utils/formatters';
import Avatar from '../common/Avatar';
import { StatusBadge } from '../common/Badge';

function BracketMatchCard({ match, onSelectMatch, isFinal = false, isThirdPlace = false }) {
  const { t, lang } = useLanguage();
  const pA = match.playerA;
  const pB = match.playerB;
  const winnerId = match.winner?._id || match.winner;
  const aWon = winnerId && pA && String(winnerId) === String(pA._id);
  const bWon = winnerId && pB && String(winnerId) === String(pB._id);
  const doneGames = (match.subGames || []).filter((sg) => sg.result !== null).length;
  const totalGames = (match.subGames || []).length;
  const clickable = !match.isBye && pA && pB;

  const borderClass = isFinal
    ? 'border-amber-500/60 shadow-lg shadow-amber-500/10'
    : isThirdPlace
      ? 'border-orange-500/45'
      : match.needsTiebreak
        ? 'border-rose-500/60 shadow-md shadow-rose-500/10'
        : 'border-slate-200 dark:border-[#242C3D] hover:border-amber-500/50';

  const renderSlot = (player, seed, score, won, isByeOpponent = false) => (
    <div
      className={`flex items-center justify-between gap-2 px-3 py-2 transition ${
        won
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold'
          : isByeOpponent
            ? 'bg-purple-500/5 text-purple-500 dark:text-purple-400 italic'
            : 'text-slate-800 dark:text-slate-200'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {seed ? (
          <span className="w-5 h-5 rounded text-[10px] font-mono font-bold flex items-center justify-center bg-slate-200/80 dark:bg-[#0B0E14] text-slate-600 dark:text-slate-400 shrink-0">
            #{seed}
          </span>
        ) : (
          <span className="w-5 h-5 rounded text-[10px] flex items-center justify-center bg-slate-100 dark:bg-[#0B0E14] text-slate-400 shrink-0">
            -
          </span>
        )}
        {player ? (
          <>
            <Avatar src={player.avatar} name={player.name} size="xs" />
            <span className="text-xs sm:text-sm truncate">{player.name}</span>
          </>
        ) : (
          <span className="text-xs text-slate-400 dark:text-slate-500 truncate">
            {isByeOpponent ? 'BYE' : t('tbdPlayer')}
          </span>
        )}
      </div>

      <span
        className={`font-mono text-sm font-extrabold shrink-0 ${
          won ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'
        }`}
      >
        {isByeOpponent ? '—' : match.isBye ? 'BYE' : formatScore(score)}
      </span>
    </div>
  );

  return (
    <div
      onClick={() => clickable && onSelectMatch?.(match)}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={(e) => clickable && e.key === 'Enter' && onSelectMatch?.(match)}
      className={`w-64 sm:w-72 rounded-2xl bg-white dark:bg-[#151A23] border overflow-hidden transition-all ${borderClass} ${
        clickable ? 'cursor-pointer hover:-translate-y-0.5' : 'opacity-90'
      }`}
    >
      {/* Mini header */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 dark:bg-[#10141C] border-b border-slate-200/80 dark:border-[#242C3D] text-[10px]">
        <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {isFinal && <Trophy className="w-3.5 h-3.5 text-amber-500" />}
          {isThirdPlace && <Medal className="w-3.5 h-3.5 text-orange-400" />}
          <span>{localizeRoundName(match.roundName, t)}</span>
        </div>
        {match.scheduledAt ? (
          <span className="flex items-center gap-1 text-slate-400">
            <Calendar className="w-3 h-3" />
            {formatDateOnly(match.scheduledAt, lang)}
          </span>
        ) : (
          <StatusBadge status={match.status} className="!py-0 !px-1.5 !text-[10px]" />
        )}
      </div>

      {/* Slots */}
      <div className="divide-y divide-slate-200/70 dark:divide-[#242C3D]/70">
        {renderSlot(pA, match.playerASeed, match.scoreA, aWon, false)}
        {renderSlot(pB, match.playerBSeed, match.scoreB, bWon, match.isBye)}
      </div>

      {/* Footer alert / games count */}
      {match.needsTiebreak ? (
        <div className="px-3 py-1.5 bg-rose-500/15 border-t border-rose-500/30 flex items-center justify-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-300 animate-pulse">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>{t('tiebreakNeededBadge')}</span>
        </div>
      ) : match.isBye ? (
        <div className="px-3 py-1 bg-purple-500/10 border-t border-purple-500/20 flex items-center justify-center gap-1 text-[10px] font-semibold text-purple-600 dark:text-purple-300">
          <Sparkles className="w-3 h-3" />
          <span>{t('byeAdvance')}</span>
        </div>
      ) : totalGames > 0 ? (
        <div className="px-3 py-1 bg-slate-50/70 dark:bg-[#0E121A] border-t border-slate-200/60 dark:border-[#242C3D]/70 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono">
          <span>{t('gamesDoneShort', { done: doneGames, total: totalGames })}</span>
          <span className="text-amber-600 dark:text-amber-400 font-sans font-semibold">
            {t('openMatchDetail')} →
          </span>
        </div>
      ) : null}
    </div>
  );
}

export default function BracketView({ tournament, matches = [], onSelectMatch }) {
  const { t } = useLanguage();

  const { mainRounds, thirdPlaceMatch } = useMemo(() => {
    const mainMap = new Map();
    let third = null;

    for (const m of matches) {
      if (m.bracketType === 'third_place') {
        third = m;
        continue;
      }
      const r = m.round || 1;
      if (!mainMap.has(r)) mainMap.set(r, []);
      mainMap.get(r).push(m);
    }

    const roundsArr = Array.from(mainMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([roundNum, list]) => ({
        round: roundNum,
        roundName: list[0]?.roundName || `Round ${roundNum}`,
        matches: list.sort((a, b) => a.matchOrder - b.matchOrder),
      }));

    return { mainRounds: roundsArr, thirdPlaceMatch: third };
  }, [matches]);

  const totalRounds = mainRounds.length;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] p-5 sm:p-6 shadow-sm overflow-x-auto">
      <div className="flex items-stretch gap-8 sm:gap-12 min-w-max pb-4">
        {mainRounds.map((col, colIdx) => {
          const isFinalCol = colIdx === totalRounds - 1;
          return (
            <div key={col.round} className="flex flex-col">
              {/* Column Title */}
              <div className="mb-4 text-center">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border ${
                    isFinalCol
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                      : 'bg-slate-100 dark:bg-[#0E121A] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#242C3D]'
                  }`}
                >
                  {isFinalCol && <Trophy className="w-3.5 h-3.5" />}
                  {localizeRoundName(col.roundName, t)}
                </span>
              </div>

              {/* Matches evenly spaced vertically for bracket tree alignment */}
              <div className="flex-1 flex flex-col justify-around gap-6 relative">
                {col.matches.map((m) => (
                  <div key={m._id} className="relative flex items-center">
                    {/* Left incoming connector */}
                    {colIdx > 0 && (
                      <div className="hidden sm:block w-6 h-0.5 bg-slate-300 dark:bg-[#2E3950] -ml-6" />
                    )}

                    <BracketMatchCard
                      match={m}
                      onSelectMatch={onSelectMatch}
                      isFinal={isFinalCol}
                    />

                    {/* Right outgoing connector */}
                    {!isFinalCol && (
                      <div className="hidden sm:block w-6 h-0.5 bg-slate-300 dark:bg-[#2E3950] -mr-6" />
                    )}
                  </div>
                ))}

                {/* 3rd Place Match displayed directly below the Final */}
                {isFinalCol && thirdPlaceMatch && (
                  <div className="mt-8 pt-6 border-t border-dashed border-slate-200 dark:border-[#242C3D]">
                    <div className="mb-3 text-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/35">
                        <Medal className="w-3.5 h-3.5" />
                        {t('roundThirdPlace')}
                      </span>
                    </div>
                    <BracketMatchCard
                      match={thirdPlaceMatch}
                      onSelectMatch={onSelectMatch}
                      isThirdPlace
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
