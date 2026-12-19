const crypto = require('crypto');
const mongoose = require('mongoose');
const Match = require('../models/Match');
const { computeStandings } = require('./standingsService');

const TCTKY_TIME_CONTROLS = {
  rapid: { stageName: 'Rapid', category: 'rapid', timeControl: '10+0' },
  blitz: { stageName: 'Blitz', category: 'blitz', timeControl: '3+0' },
  bullet: { stageName: 'Bullet', category: 'bullet', timeControl: '1+0' },
};

const TCTKY_VALID_CHOICES = ['rapid', 'blitz', 'bullet'];

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function toId(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val._id) return String(val._id);
  return String(val);
}

/**
 * Generates balanced sub-games for a match series between playerA and playerB.
 * Within each time-control stage, colors alternate strictly so even counts give equal White/Black,
 * and odd counts balance across stages.
 */
function buildSubGames(playerAId, playerBId, seriesConfig = [], flipInitialColor = false) {
  const stages =
    Array.isArray(seriesConfig) && seriesConfig.length > 0
      ? seriesConfig
      : [
          { stageName: 'Bullet', category: 'bullet', timeControl: '1+0', gamesCount: 2 },
          { stageName: 'Blitz', category: 'blitz', timeControl: '3+0', gamesCount: 2 },
          { stageName: 'Rapid', category: 'rapid', timeControl: '10+0', gamesCount: 2 },
        ];

  const subGames = [];
  let gameNumber = 1;
  let playerAWhites = 0;
  let playerBWhites = 0;

  for (const stage of stages) {
    const count = Math.max(1, Number(stage.gamesCount) || 1);
    // Start stage with whichever player has fewer White games so far (respecting flipInitialColor when equal)
    let aStartsWhite =
      playerAWhites === playerBWhites ? !flipInitialColor : playerAWhites < playerBWhites;

    for (let i = 0; i < count; i += 1) {
      const aIsWhite = i % 2 === 0 ? aStartsWhite : !aStartsWhite;
      if (aIsWhite) playerAWhites += 1;
      else playerBWhites += 1;

      subGames.push({
        gameNumber,
        stageName: stage.stageName || stage.category || 'Standard',
        category: stage.category || 'blitz',
        timeControl: stage.timeControl || '3+0',
        isTiebreak: false,
        whitePlayer: aIsWhite ? playerAId : playerBId,
        blackPlayer: aIsWhite ? playerBId : playerAId,
        result: null,
        pgn: '',
        chessComUrl: '',
        playedAt: null,
        whiteEloDelta: 0,
        blackEloDelta: 0,
      });
      gameNumber += 1;
    }
  }

  return subGames;
}

/**
 * FIDE Circle Method (Polygon / Berger) Round Robin generator.
 * Supports even & odd player counts (inserting BYE) and 1 or 2 legs.
 */
function generateRoundRobinMatches(tournament, seededPlayers) {
  const legs = tournament.legs === 2 ? 2 : 1;
  const list = seededPlayers.map((p) => ({
    playerId: toId(p.player),
    seed: p.seed,
  }));

  if (list.length % 2 !== 0) {
    list.push(null); // Virtual BYE slot
  }

  const n = list.length;
  const roundsPerLeg = n - 1;
  const half = n / 2;
  const matchDocs = [];

  const rotating = list.slice(1);
  const fixed = list[0];

  for (let leg = 1; leg <= legs; leg += 1) {
    const ring = [...rotating];
    for (let r = 0; r < roundsPerLeg; r += 1) {
      const roundNumber = (leg - 1) * roundsPerLeg + r + 1;
      const roundArr = [fixed, ...ring];

      for (let i = 0; i < half; i += 1) {
        const p1 = roundArr[i];
        const p2 = roundArr[n - 1 - i];

        // Standard FIDE color balance: pivot alternates every round; other boards alternate by index
        let first = p1;
        let second = p2;
        const swapRound = i === 0 ? r % 2 === 1 : i % 2 === 1;
        if (swapRound) {
          first = p2;
          second = p1;
        }
        // Leg 2 swaps home/away colors
        if (leg === 2) {
          const tmp = first;
          first = second;
          second = tmp;
        }

        if (!first || !second) {
          const active = first || second;
          matchDocs.push({
            tournamentId: tournament._id,
            round: roundNumber,
            leg,
            matchOrder: i,
            roundName: `Round ${roundNumber}`,
            playerA: active.playerId,
            playerB: null,
            playerASeed: active.seed,
            playerBSeed: null,
            isBye: true,
            status: 'bye',
            subGames: [],
            scoreA: 0,
            scoreB: 0,
            winner: null,
            isDraw: false,
          });
        } else {
          matchDocs.push({
            tournamentId: tournament._id,
            round: roundNumber,
            leg,
            matchOrder: i,
            roundName: `Round ${roundNumber}`,
            playerA: first.playerId,
            playerB: second.playerId,
            playerASeed: first.seed,
            playerBSeed: second.seed,
            isBye: false,
            status: 'scheduled',
            subGames: buildSubGames(first.playerId, second.playerId, tournament.seriesConfig, false),
            scoreA: 0,
            scoreB: 0,
            winner: null,
            isDraw: false,
          });
        }
      }

      // Rotate clockwise: move last element of ring to the front
      const last = ring.pop();
      ring.unshift(last);
    }
  }

  return {
    totalRounds: roundsPerLeg * legs,
    matches: matchDocs,
  };
}

/**
 * TCTKY League 6-game sub-game builder (Mục 3.1 & 3.2):
 * - Game 1 White/Black color is drawn randomly 50/50.
 * - Strictly alternates every game: Game 1 White plays White on 1, 3, 5 and Black on 2, 4, 6.
 * - Time control starts as 'unselected' so Black chooses (10+0 / 3+0 / 1+0) for each game.
 */
function buildTctkySubGames(playerAId, playerBId) {
  const aStartsWhite = crypto.randomInt(0, 2) === 0;
  const subGames = [];
  for (let g = 1; g <= 6; g += 1) {
    const isOddGame = g % 2 === 1;
    const aIsWhite = isOddGame ? aStartsWhite : !aStartsWhite;
    subGames.push({
      gameNumber: g,
      stageName: '',
      category: 'unselected',
      timeControl: '',
      isTiebreak: false,
      isCancelled: false,
      whitePlayer: aIsWhite ? playerAId : playerBId,
      blackPlayer: aIsWhite ? playerBId : playerAId,
      result: null,
      pgn: '',
      chessComUrl: '',
      playedAt: null,
      whiteEloDelta: 0,
      blackEloDelta: 0,
    });
  }
  return subGames;
}

/**
 * TCTKY League Stage 1 Group Stage generator (Mục 1 & 2.1):
 * - Supports 2 to 6 players in a single group (1-leg Berger Circle Method).
 * - Odd player counts (3 or 5) receive a BYE (0 pts).
 * - Randomization:
 *    1) Seed order already randomly shuffled before calling.
 *    2) Order of rounds is randomly shuffled.
 *    3) Order of pairings within each round is randomly shuffled.
 *    4) Game 1 color of every match is randomly drawn 50/50.
 */
function generateTctkyLeagueMatches(tournament, shuffledSeededPlayers) {
  const list = shuffledSeededPlayers.map((p) => ({
    playerId: toId(p.player),
    seed: p.seed,
  }));

  if (list.length % 2 !== 0) {
    list.push(null); // Virtual BYE slot
  }

  const n = list.length;
  const groupRoundsCount = n - 1;
  const half = n / 2;

  const rotating = list.slice(1);
  const fixed = list[0];
  const rawRounds = [];

  for (let r = 0; r < groupRoundsCount; r += 1) {
    const roundArr = [fixed, ...rotating];
    const pairsInRound = [];

    for (let i = 0; i < half; i += 1) {
      const p1 = roundArr[i];
      const p2 = roundArr[n - 1 - i];
      pairsInRound.push([p1, p2]);
    }

    rawRounds.push(shuffleArray(pairsInRound));

    const last = rotating.pop();
    rotating.unshift(last);
  }

  // Shuffle order of rounds randomly (Mục 2.1.2)
  const shuffledRounds = shuffleArray(rawRounds);
  const matchDocs = [];

  shuffledRounds.forEach((pairs, roundIdx) => {
    const roundNumber = roundIdx + 1;
    pairs.forEach(([p1, p2], matchIdx) => {
      if (!p1 || !p2) {
        const active = p1 || p2;
        matchDocs.push({
          tournamentId: tournament._id,
          round: roundNumber,
          leg: 1,
          matchOrder: matchIdx,
          stage: 'group',
          roundName: `Round ${roundNumber}`,
          playerA: active.playerId,
          playerB: null,
          playerASeed: active.seed,
          playerBSeed: null,
          isBye: true,
          status: 'bye',
          subGames: [],
          scoreA: 0,
          scoreB: 0,
          winner: null,
          isDraw: false,
        });
      } else {
        matchDocs.push({
          tournamentId: tournament._id,
          round: roundNumber,
          leg: 1,
          matchOrder: matchIdx,
          stage: 'group',
          roundName: `Round ${roundNumber}`,
          playerA: p1.playerId,
          playerB: p2.playerId,
          playerASeed: p1.seed,
          playerBSeed: p2.seed,
          isBye: false,
          status: 'scheduled',
          subGames: buildTctkySubGames(p1.playerId, p2.playerId),
          scoreA: 0,
          scoreB: 0,
          winner: null,
          isDraw: false,
        });
      }
    });
  });

  return {
    groupRoundsCount,
    totalRounds: groupRoundsCount + 1, // Group rounds + Final stage
    matches: matchDocs,
  };
}

/**
 * Enforces TCTKY League Mục 3.2:
 * Each player plays Black 3 times (Games 1,3,5 or Games 2,4,6) and must pick each of
 * Rapid (10+0), Blitz (3+0), and Bullet (1+0) exactly once. Once 2 of a Black player's
 * 3 games are picked, the 3rd game (Game 5 or 6) is automatically locked to the remaining mode.
 */
function applyTctkyTimeControlChoice(match, subGame, rawChoice) {
  if (subGame.isTiebreak) {
    throw new Error('Cannot change Black time control choice on a tie-break game.');
  }

  const choice = String(rawChoice || '').trim().toLowerCase();
  const blackId = toId(subGame.blackPlayer);
  const blackGames = (match.subGames || [])
    .filter((g) => !g.isTiebreak && toId(g.blackPlayer) === blackId)
    .sort((a, b) => a.gameNumber - b.gameNumber);

  const otherGames = blackGames.filter((g) => String(g._id) !== String(subGame._id));

  if (!choice || choice === 'unselected') {
    subGame.category = 'unselected';
    subGame.stageName = '';
    subGame.timeControl = '';
    // If Game 5/6 was auto-filled earlier and has no result yet, clear it when fewer than 2 earlier games remain selected
    const lastBlackGame = blackGames[blackGames.length - 1];
    if (lastBlackGame && String(lastBlackGame._id) !== String(subGame._id) && !lastBlackGame.result) {
      const earlierSelected = blackGames
        .slice(0, -1)
        .filter((g) => TCTKY_VALID_CHOICES.includes(g.category));
      if (earlierSelected.length < 2) {
        lastBlackGame.category = 'unselected';
        lastBlackGame.stageName = '';
        lastBlackGame.timeControl = '';
      }
    }
    return;
  }

  if (!TCTKY_VALID_CHOICES.includes(choice)) {
    throw new Error('TCTKY League time control must be Rapid (10+0), Blitz (3+0), or Bullet (1+0).');
  }

  const usedByOther = otherGames.find((g) => g.category === choice);
  if (usedByOther) {
    throw new Error(
      `Time control "${TCTKY_TIME_CONTROLS[choice].stageName} (${TCTKY_TIME_CONTROLS[choice].timeControl})" was already chosen by Black in Game #${usedByOther.gameNumber}.`
    );
  }

  const tcMeta = TCTKY_TIME_CONTROLS[choice];
  subGame.category = tcMeta.category;
  subGame.stageName = tcMeta.stageName;
  subGame.timeControl = tcMeta.timeControl;

  // Auto-determine the remaining 3rd Black game (Game 5 or Game 6) as soon as 2 distinct choices are made
  const chosenSet = new Set(
    blackGames.filter((g) => TCTKY_VALID_CHOICES.includes(g.category)).map((g) => g.category)
  );
  const unselectedList = blackGames.filter((g) => !TCTKY_VALID_CHOICES.includes(g.category));
  if (chosenSet.size === 2 && unselectedList.length === 1) {
    const remainingChoice = TCTKY_VALID_CHOICES.find((c) => !chosenSet.has(c));
    if (remainingChoice) {
      const remMeta = TCTKY_TIME_CONTROLS[remainingChoice];
      unselectedList[0].category = remMeta.category;
      unselectedList[0].stageName = remMeta.stageName;
      unselectedList[0].timeControl = remMeta.timeControl;
    }
  }
}

/**
 * Automatically creates, updates, or removes (if unplayed) the TCTKY League Final Match
 * between Group Stage #1 and #2 once all Group Stage matches are completed.
 */
async function reconcileTctkyFinal(tournament) {
  const populatedT = await tournament.populate('players.player');
  const allMatches = await Match.find({ tournamentId: tournament._id }).sort({ round: 1, matchOrder: 1 });
  const groupMatches = allMatches.filter((m) => m.stage !== 'final' && !m.isBye);
  const existingFinal = allMatches.find((m) => m.stage === 'final');

  const allGroupCompleted =
    groupMatches.length > 0 && groupMatches.every((m) => m.status === 'completed');

  if (!allGroupCompleted) {
    // If a group match was un-completed and the Final hasn't started yet, remove pending Final cleanly
    if (existingFinal) {
      const finalHasPlayed = (existingFinal.subGames || []).some((sg) => sg.result !== null);
      if (!finalHasPlayed) {
        await Match.deleteOne({ _id: existingFinal._id });
      }
    }
    const maxActiveGroupRound = Math.max(
      1,
      ...groupMatches
        .filter((m) => m.status === 'in_progress' || m.status === 'completed')
        .map((m) => m.round)
    );
    if (tournament.currentRound !== maxActiveGroupRound) {
      tournament.currentRound = maxActiveGroupRound;
      await tournament.save();
    }
    return;
  }

  // Group stage 100% completed -> compute Top 2 via exact 6-tier TCTKY rules
  const standings = computeStandings(populatedT, allMatches);
  const top1Id = standings[0]?.playerId;
  const top2Id = standings[1]?.playerId;
  if (!top1Id || !top2Id) return;

  const finalRoundNum = tournament.totalRounds;

  if (!existingFinal) {
    await Match.create({
      tournamentId: tournament._id,
      round: finalRoundNum,
      leg: 1,
      matchOrder: 0,
      stage: 'final',
      roundName: 'Final',
      playerA: top1Id,
      playerB: top2Id,
      playerASeed: 1,
      playerBSeed: 2,
      isBye: false,
      status: 'scheduled',
      subGames: buildTctkySubGames(top1Id, top2Id),
      scoreA: 0,
      scoreB: 0,
      winner: null,
      isDraw: false,
    });
  } else {
    const finalHasPlayed = (existingFinal.subGames || []).some((sg) => sg.result !== null);
    const curA = toId(existingFinal.playerA);
    const curB = toId(existingFinal.playerB);
    const samePair =
      (curA === top1Id && curB === top2Id) || (curA === top2Id && curB === top1Id);

    if (!finalHasPlayed && !samePair) {
      existingFinal.playerA = top1Id;
      existingFinal.playerB = top2Id;
      existingFinal.playerASeed = 1;
      existingFinal.playerBSeed = 2;
      existingFinal.status = 'scheduled';
      existingFinal.subGames = buildTctkySubGames(top1Id, top2Id);
      existingFinal.scoreA = 0;
      existingFinal.scoreB = 0;
      existingFinal.winner = null;
      existingFinal.isDraw = false;
      await existingFinal.save();
    }
  }

  if (tournament.currentRound !== finalRoundNum) {
    tournament.currentRound = finalRoundNum;
    await tournament.save();
  }
}

/**
 * Swiss Round 1 pairing: seeded top-half vs bottom-half (Dutch Swiss).
 */
function generateSwissRound1(tournament, seededPlayers) {
  const sorted = [...seededPlayers].sort((a, b) => a.seed - b.seed);
  const matchDocs = [];
  let order = 0;

  let active = sorted;
  if (sorted.length % 2 !== 0) {
    const byePlayer = sorted[sorted.length - 1];
    active = sorted.slice(0, sorted.length - 1);
    matchDocs.push({
      tournamentId: tournament._id,
      round: 1,
      leg: 1,
      matchOrder: Math.floor(sorted.length / 2),
      roundName: 'Round 1',
      playerA: toId(byePlayer.player),
      playerB: null,
      playerASeed: byePlayer.seed,
      playerBSeed: null,
      isBye: true,
      status: 'completed',
      subGames: [],
      scoreA: 1,
      scoreB: 0,
      winner: toId(byePlayer.player),
      isDraw: false,
    });
  }

  const half = active.length / 2;
  for (let i = 0; i < half; i += 1) {
    const top = active[i];
    const bottom = active[i + half];
    const topStartsWhite = i % 2 === 0;
    const pA = topStartsWhite ? top : bottom;
    const pB = topStartsWhite ? bottom : top;

    matchDocs.push({
      tournamentId: tournament._id,
      round: 1,
      leg: 1,
      matchOrder: order,
      roundName: 'Round 1',
      playerA: toId(pA.player),
      playerB: toId(pB.player),
      playerASeed: pA.seed,
      playerBSeed: pB.seed,
      isBye: false,
      status: 'scheduled',
      subGames: buildSubGames(toId(pA.player), toId(pB.player), tournament.seriesConfig, false),
      scoreA: 0,
      scoreB: 0,
      winner: null,
      isDraw: false,
    });
    order += 1;
  }

  return matchDocs;
}

/**
 * Swiss Next Round pairing using score-group sorting + backtracking to avoid rematches
 * and balance White/Black first-game color allocation.
 */
function generateSwissNextRound(tournament, existingMatches) {
  const nextRound = (tournament.currentRound || 1) + 1;
  if (nextRound > tournament.totalRounds) {
    throw new Error('All scheduled Swiss rounds have already been generated.');
  }

  const currentRoundMatches = existingMatches.filter((m) => m.round === tournament.currentRound);
  const unfinished = currentRoundMatches.filter((m) => !m.isBye && m.status !== 'completed');
  if (unfinished.length > 0) {
    throw new Error('All matches in the current round must be completed before pairing the next round.');
  }

  const standings = computeStandings(tournament, existingMatches);
  const seedMap = new Map();
  for (const p of tournament.players || []) {
    seedMap.set(toId(p.player), p.seed);
  }

  // Track opponent history, BYEs, and first-color balance
  const playedAgainst = new Map();
  const hadBye = new Set();
  const colorBalance = new Map(); // positive => more playerA (White-first), negative => more playerB

  for (const row of standings) {
    playedAgainst.set(row.playerId, new Set());
    colorBalance.set(row.playerId, { diff: 0, lastSide: null });
  }

  const orderedExisting = [...existingMatches].sort((a, b) => a.round - b.round);
  for (const m of orderedExisting) {
    const aId = toId(m.playerA);
    const bId = toId(m.playerB);
    if (m.isBye) {
      if (aId) hadBye.add(aId);
      continue;
    }
    if (aId && bId) {
      playedAgainst.get(aId)?.add(bId);
      playedAgainst.get(bId)?.add(aId);
      const cbA = colorBalance.get(aId);
      const cbB = colorBalance.get(bId);
      if (cbA) {
        cbA.diff += 1;
        cbA.lastSide = 'A';
      }
      if (cbB) {
        cbB.diff -= 1;
        cbB.lastSide = 'B';
      }
    }
  }

  let pool = [...standings];
  let byeRow = null;

  if (pool.length % 2 !== 0) {
    // Lowest-ranked player who hasn't received a BYE yet
    for (let i = pool.length - 1; i >= 0; i -= 1) {
      if (!hadBye.has(pool[i].playerId)) {
        byeRow = pool.splice(i, 1)[0];
        break;
      }
    }
    if (!byeRow) {
      byeRow = pool.pop();
    }
  }

  // Backtracking solver: prioritize same/closest score & avoid repeat opponents
  function solvePairs(remaining, allowRematch) {
    if (remaining.length === 0) return [];
    const first = remaining[0];
    const rest = remaining.slice(1);

    // Candidate ordering: prefer players with closest matchPoints, no rematch, and complementary color preference
    const candidates = rest
      .map((cand, idx) => {
        const isRematch = playedAgainst.get(first.playerId)?.has(cand.playerId) || false;
        const scoreDiff = Math.abs(first.matchPoints - cand.matchPoints);
        const cb1 = colorBalance.get(first.playerId) || { diff: 0 };
        const cb2 = colorBalance.get(cand.playerId) || { diff: 0 };
        // Prefer opposite color balance signs so both get their preferred side
        const colorConflict = (cb1.diff > 0 && cb2.diff > 0) || (cb1.diff < 0 && cb2.diff < 0) ? 1 : 0;
        return { cand, idx, isRematch, scoreDiff, colorConflict };
      })
      .filter((c) => allowRematch || !c.isRematch)
      .sort((a, b) => {
        if (a.isRematch !== b.isRematch) return a.isRematch ? 1 : -1;
        if (a.scoreDiff !== b.scoreDiff) return a.scoreDiff - b.scoreDiff;
        if (a.colorConflict !== b.colorConflict) return a.colorConflict - b.colorConflict;
        return a.idx - b.idx;
      });

    for (const c of candidates) {
      const nextRemaining = rest.filter((_, i) => i !== c.idx);
      const subResult = solvePairs(nextRemaining, allowRematch);
      if (subResult !== null) {
        return [[first, c.cand], ...subResult];
      }
    }
    return null;
  }

  let pairs = solvePairs(pool, false);
  if (!pairs) {
    pairs = solvePairs(pool, true) || [];
  }

  const matchDocs = [];
  pairs.forEach(([r1, r2], idx) => {
    const cb1 = colorBalance.get(r1.playerId) || { diff: 0, lastSide: null };
    const cb2 = colorBalance.get(r2.playerId) || { diff: 0, lastSide: null };

    // Player with lower diff (fewer White-first assignments) gets playerA
    let pA = r1;
    let pB = r2;
    if (cb1.diff > cb2.diff) {
      pA = r2;
      pB = r1;
    } else if (cb1.diff === cb2.diff && cb1.lastSide === 'A' && cb2.lastSide !== 'A') {
      pA = r2;
      pB = r1;
    }

    matchDocs.push({
      tournamentId: tournament._id,
      round: nextRound,
      leg: 1,
      matchOrder: idx,
      roundName: `Round ${nextRound}`,
      playerA: pA.playerId,
      playerB: pB.playerId,
      playerASeed: seedMap.get(pA.playerId) || null,
      playerBSeed: seedMap.get(pB.playerId) || null,
      isBye: false,
      status: 'scheduled',
      subGames: buildSubGames(pA.playerId, pB.playerId, tournament.seriesConfig, false),
      scoreA: 0,
      scoreB: 0,
      winner: null,
      isDraw: false,
    });
  });

  if (byeRow) {
    matchDocs.push({
      tournamentId: tournament._id,
      round: nextRound,
      leg: 1,
      matchOrder: pairs.length,
      roundName: `Round ${nextRound}`,
      playerA: byeRow.playerId,
      playerB: null,
      playerASeed: seedMap.get(byeRow.playerId) || null,
      playerBSeed: null,
      isBye: true,
      status: 'completed',
      subGames: [],
      scoreA: 1,
      scoreB: 0,
      winner: byeRow.playerId,
      isDraw: false,
    });
  }

  return { nextRound, matches: matchDocs };
}

/**
 * Standard tournament bracket seed order:
 * M=4 -> [1, 4, 2, 3]
 * M=8 -> [1, 8, 4, 5, 2, 7, 3, 6]
 * M=16 -> [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11]
 */
function getBracketSeedOrder(size) {
  let order = [1, 2];
  while (order.length < size) {
    const nextSize = order.length * 2;
    const next = [];
    for (const s of order) {
      next.push(s, nextSize + 1 - s);
    }
    order = next;
  }
  return order;
}

function getKnockoutRoundName(round, totalRounds) {
  const remaining = totalRounds - round;
  if (remaining === 0) return 'Final';
  if (remaining === 1) return 'Semifinals';
  if (remaining === 2) return 'Quarterfinals';
  const playersInRound = 2 ** (remaining + 1);
  return `Round of ${playersInRound}`;
}

/**
 * Generates a full Knockout bracket with automatic Round 1 BYEs and 3rd Place Match (when N >= 4).
 */
function generateKnockoutBracket(tournament, seededPlayers) {
  const n = seededPlayers.length;
  let bracketSize = 4;
  while (bracketSize < n) bracketSize *= 2;
  const totalRounds = Math.log2(bracketSize);

  const seedLookup = new Map();
  for (const entry of seededPlayers) {
    seedLookup.set(entry.seed, {
      playerId: toId(entry.player),
      seed: entry.seed,
    });
  }

  // Create structure for each round
  const rounds = [];
  for (let r = 1; r <= totalRounds; r += 1) {
    const matchCount = bracketSize / 2 ** r;
    const roundMatches = [];
    for (let i = 0; i < matchCount; i += 1) {
      roundMatches.push({
        _id: new mongoose.Types.ObjectId(),
        tournamentId: tournament._id,
        round: r,
        leg: 1,
        matchOrder: i,
        bracketType: 'main',
        roundName: getKnockoutRoundName(r, totalRounds),
        nextMatchId: null,
        nextMatchSlot: null,
        loserNextMatchId: null,
        loserNextMatchSlot: null,
        playerA: null,
        playerB: null,
        playerASeed: null,
        playerBSeed: null,
        isBye: false,
        status: 'pending',
        subGames: [],
        scoreA: 0,
        scoreB: 0,
        winner: null,
        isDraw: false,
      });
    }
    rounds.push(roundMatches);
  }

  // Link nextMatchId across rounds
  for (let r = 0; r < totalRounds - 1; r += 1) {
    const current = rounds[r];
    const next = rounds[r + 1];
    for (let i = 0; i < current.length; i += 1) {
      current[i].nextMatchId = next[Math.floor(i / 2)]._id;
      current[i].nextMatchSlot = i % 2 === 0 ? 'playerA' : 'playerB';
    }
  }

  // Create 3rd Place Match if N >= 4 (both Semifinals will have real losers)
  let thirdPlaceMatch = null;
  if (n >= 4 && totalRounds >= 2) {
    thirdPlaceMatch = {
      _id: new mongoose.Types.ObjectId(),
      tournamentId: tournament._id,
      round: totalRounds,
      leg: 1,
      matchOrder: 1,
      bracketType: 'third_place',
      roundName: '3rd Place Match',
      nextMatchId: null,
      nextMatchSlot: null,
      loserNextMatchId: null,
      loserNextMatchSlot: null,
      playerA: null,
      playerB: null,
      playerASeed: null,
      playerBSeed: null,
      isBye: false,
      status: 'pending',
      subGames: [],
      scoreA: 0,
      scoreB: 0,
      winner: null,
      isDraw: false,
    };

    const semis = rounds[totalRounds - 2];
    if (semis && semis.length === 2) {
      semis[0].loserNextMatchId = thirdPlaceMatch._id;
      semis[0].loserNextMatchSlot = 'playerA';
      semis[1].loserNextMatchId = thirdPlaceMatch._id;
      semis[1].loserNextMatchSlot = 'playerB';
    }
  }

  // Populate Round 1 according to standard folded bracket seed order
  const seedOrder = getBracketSeedOrder(bracketSize);
  const round1 = rounds[0];
  const matchById = new Map();
  for (const rm of rounds.flat()) matchById.set(String(rm._id), rm);
  if (thirdPlaceMatch) matchById.set(String(thirdPlaceMatch._id), thirdPlaceMatch);

  for (let i = 0; i < round1.length; i += 1) {
    const s1 = seedOrder[i * 2];
    const s2 = seedOrder[i * 2 + 1];
    const p1 = seedLookup.get(s1) || null;
    const p2 = seedLookup.get(s2) || null;
    const m = round1[i];

    if (p1 && p2) {
      m.playerA = p1.playerId;
      m.playerASeed = p1.seed;
      m.playerB = p2.playerId;
      m.playerBSeed = p2.seed;
      m.status = 'scheduled';
      m.subGames = buildSubGames(p1.playerId, p2.playerId, tournament.seriesConfig, false);
    } else if (p1 || p2) {
      const winner = p1 || p2;
      m.playerA = winner.playerId;
      m.playerASeed = winner.seed;
      m.playerB = null;
      m.playerBSeed = null;
      m.isBye = true;
      m.status = 'bye';
      m.winner = winner.playerId;

      // Immediately advance BYE winner into Round 2
      if (m.nextMatchId) {
        const nextMatch = matchById.get(String(m.nextMatchId));
        if (nextMatch) {
          if (m.nextMatchSlot === 'playerA') {
            nextMatch.playerA = winner.playerId;
            nextMatch.playerASeed = winner.seed;
          } else {
            nextMatch.playerB = winner.playerId;
            nextMatch.playerBSeed = winner.seed;
          }
        }
      }
    }
  }

  // If any Round 2 match already received two BYEs (e.g. edge cases), generate its subGames
  for (let r = 1; r < rounds.length; r += 1) {
    for (const m of rounds[r]) {
      if (m.playerA && m.playerB && m.subGames.length === 0) {
        m.status = 'scheduled';
        m.subGames = buildSubGames(m.playerA, m.playerB, tournament.seriesConfig, false);
      }
    }
  }

  const allMatches = [...rounds.flat()];
  if (thirdPlaceMatch) allMatches.push(thirdPlaceMatch);

  return {
    totalRounds,
    matches: allMatches,
  };
}

/**
 * Recomputes a match's aggregate scores, status, winner/draw, early termination (TCTKY League),
 * Final auto-creation (TCTKY League), and Knockout bracket advancement.
 */
async function reconcileMatchAndBracket(match, tournament) {
  if (match.isBye) return match;

  const aId = toId(match.playerA);
  const bId = toId(match.playerB);

  // =========================================================================
  // TCTKY LEAGUE RECONCILIATION (Mục 3.3 Early Termination + Stage 2 Final)
  // =========================================================================
  if (tournament.format === 'tctky_league') {
    const regularGames = (match.subGames || []).filter((sg) => !sg.isTiebreak);
    const tiebreakGames = (match.subGames || []).filter((sg) => sg.isTiebreak);

    let regScoreA = 0;
    let regScoreB = 0;
    let regFinished = 0;

    for (const sg of regularGames) {
      if (!sg.result) continue;
      regFinished += 1;
      const wId = toId(sg.whitePlayer);
      const blId = toId(sg.blackPlayer);
      if (sg.result === '1-0') {
        if (wId === aId) regScoreA += 1;
        else if (wId === bId) regScoreB += 1;
      } else if (sg.result === '0-1') {
        if (blId === aId) regScoreA += 1;
        else if (blId === bId) regScoreB += 1;
      } else if (sg.result === '0.5-0.5') {
        regScoreA += 0.5;
        regScoreB += 0.5;
      }
    }

    // Early termination (Mục 3.3): reaching > 3 points (>= 3.5) wins immediately & cancels unplayed regulation games
    const earlyWinnerId = regScoreA > 3 ? aId : regScoreB > 3 ? bId : null;
    for (const sg of regularGames) {
      sg.isCancelled = Boolean(earlyWinnerId && !sg.result);
    }

    // Add tie-break scores (only possible in Final when regulation ended 3 - 3)
    let tbScoreA = 0;
    let tbScoreB = 0;
    let tbFinished = 0;
    for (const sg of tiebreakGames) {
      sg.isCancelled = false;
      if (!sg.result) continue;
      tbFinished += 1;
      const wId = toId(sg.whitePlayer);
      const blId = toId(sg.blackPlayer);
      if (sg.result === '1-0') {
        if (wId === aId) tbScoreA += 1;
        else if (wId === bId) tbScoreB += 1;
      } else if (sg.result === '0-1') {
        if (blId === aId) tbScoreA += 1;
        else if (blId === bId) tbScoreB += 1;
      } else if (sg.result === '0.5-0.5') {
        tbScoreA += 0.5;
        tbScoreB += 0.5;
      }
    }

    const totalScoreA = regScoreA + tbScoreA;
    const totalScoreB = regScoreB + tbScoreB;
    const totalFinished = regFinished + tbFinished;

    match.scoreA = totalScoreA;
    match.scoreB = totalScoreB;

    if (!aId || !bId) {
      match.status = 'pending';
      match.winner = null;
      match.isDraw = false;
    } else if (earlyWinnerId) {
      match.status = 'completed';
      match.winner = earlyWinnerId;
      match.isDraw = false;
    } else if (totalFinished === 0) {
      match.status = 'scheduled';
      match.winner = null;
      match.isDraw = false;
    } else if (regFinished < regularGames.length) {
      match.status = 'in_progress';
      match.winner = null;
      match.isDraw = false;
    } else if (match.stage === 'final') {
      // Final after 6 regulation games (tied 3-3) + any sudden-death tie-break games
      const allTbPlayed = tbFinished === tiebreakGames.length;
      if (allTbPlayed && totalScoreA !== totalScoreB) {
        match.status = 'completed';
        match.winner = totalScoreA > totalScoreB ? aId : bId;
        match.isDraw = false;
      } else {
        match.status = 'in_progress';
        match.winner = null;
        match.isDraw = false;
      }
    } else {
      // Group Stage after all 6 games finished (and neither > 3 => must be 3 - 3 Draw)
      match.status = 'completed';
      match.winner = totalScoreA > totalScoreB ? aId : totalScoreB > totalScoreA ? bId : null;
      match.isDraw = totalScoreA === totalScoreB;
    }

    await match.save();

    if (match.stage !== 'final') {
      await reconcileTctkyFinal(tournament);
    }

    return match;
  }

  let scoreA = 0;
  let scoreB = 0;
  let finishedGames = 0;

  for (const sg of match.subGames || []) {
    if (!sg.result) continue;
    finishedGames += 1;
    const wId = toId(sg.whitePlayer);
    const blId = toId(sg.blackPlayer);

    if (sg.result === '1-0') {
      if (wId === aId) scoreA += 1;
      else if (wId === bId) scoreB += 1;
    } else if (sg.result === '0-1') {
      if (blId === aId) scoreA += 1;
      else if (blId === bId) scoreB += 1;
    } else if (sg.result === '0.5-0.5') {
      scoreA += 0.5;
      scoreB += 0.5;
    }
  }

  match.scoreA = scoreA;
  match.scoreB = scoreB;

  const totalGames = (match.subGames || []).length;
  const allFinished = totalGames > 0 && finishedGames === totalGames;

  if (!aId || !bId) {
    match.status = 'pending';
    match.winner = null;
    match.isDraw = false;
  } else if (finishedGames === 0) {
    match.status = 'scheduled';
    match.winner = null;
    match.isDraw = false;
  } else if (!allFinished) {
    match.status = 'in_progress';
    match.winner = null;
    match.isDraw = false;
  } else {
    // All sub-games completed
    if (scoreA > scoreB) {
      match.status = 'completed';
      match.winner = aId;
      match.isDraw = false;
    } else if (scoreB > scoreA) {
      match.status = 'completed';
      match.winner = bId;
      match.isDraw = false;
    } else if (tournament.format === 'knockout') {
      // Knockout cannot end in a draw — stays in_progress waiting for Tie-break game(s)
      match.status = 'in_progress';
      match.winner = null;
      match.isDraw = false;
    } else {
      match.status = 'completed';
      match.winner = null;
      match.isDraw = true;
    }
  }

  await match.save();

  // Propagate Knockout winner/loser into downstream bracket matches
  if (tournament.format === 'knockout') {
    const winnerId = match.status === 'completed' ? toId(match.winner) : null;
    const winnerSeed = winnerId === aId ? match.playerASeed : winnerId === bId ? match.playerBSeed : null;
    const loserId = winnerId ? (winnerId === aId ? bId : aId) : null;
    const loserSeed = loserId === aId ? match.playerASeed : loserId === bId ? match.playerBSeed : null;

    await propagateSlot(match.nextMatchId, match.nextMatchSlot, winnerId, winnerSeed, tournament);
    await propagateSlot(match.loserNextMatchId, match.loserNextMatchSlot, loserId, loserSeed, tournament);

    // Update tournament.currentRound to the highest round with any scheduled/in_progress/completed main match
    const allKoMatches = await Match.find({ tournamentId: tournament._id });
    let activeRound = 1;
    for (const m of allKoMatches) {
      if (m.bracketType === 'main' && !m.isBye && (m.status === 'scheduled' || m.status === 'in_progress' || m.status === 'completed')) {
        if (m.round > activeRound) activeRound = m.round;
      }
    }
    if (tournament.currentRound !== activeRound) {
      tournament.currentRound = activeRound;
      await tournament.save();
    }
  }

  return match;
}

async function propagateSlot(targetMatchId, slot, playerId, playerSeed, tournament) {
  if (!targetMatchId || !slot) return;
  const target = await Match.findById(targetMatchId);
  if (!target) return;

  const hasAnyPlayed = (target.subGames || []).some((sg) => sg.result !== null);
  const currentInSlot = toId(target[slot]);

  // If the downstream match already has played games and the same player is there, do nothing
  if (currentInSlot === playerId && (target.subGames.length > 0 || !target.playerA || !target.playerB)) {
    return;
  }

  // Only overwrite if downstream match hasn't been played yet (safety against corrupting started matches)
  if (hasAnyPlayed && currentInSlot !== playerId) {
    return;
  }

  if (slot === 'playerA') {
    target.playerA = playerId || null;
    target.playerASeed = playerSeed || null;
  } else {
    target.playerB = playerId || null;
    target.playerBSeed = playerSeed || null;
  }

  if (target.playerA && target.playerB) {
    target.status = 'scheduled';
    target.subGames = buildSubGames(toId(target.playerA), toId(target.playerB), tournament.seriesConfig, false);
  } else {
    target.status = 'pending';
    target.subGames = [];
    target.scoreA = 0;
    target.scoreB = 0;
    target.winner = null;
  }

  await target.save();
}

module.exports = {
  TCTKY_TIME_CONTROLS,
  shuffleArray,
  buildSubGames,
  buildTctkySubGames,
  generateRoundRobinMatches,
  generateTctkyLeagueMatches,
  applyTctkyTimeControlChoice,
  reconcileTctkyFinal,
  generateSwissRound1,
  generateSwissNextRound,
  generateKnockoutBracket,
  reconcileMatchAndBracket,
  getBracketSeedOrder,
  getKnockoutRoundName,
};
