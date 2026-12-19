const Player = require('../models/Player');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');

const VALID_RESULTS = new Set(['1-0', '0.5-0.5', '0-1']);

function toId(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val._id) return String(val._id);
  return String(val);
}

/**
 * FIDE Standard dynamic K-factor at the time of the game:
 *  - K = 10: Once a player's peak internal Elo has ever reached >= 2400 (permanent).
 *  - K = 40: Player has played fewer than 30 official club games (< 30).
 *  - K = 20: Player has played >= 30 official games and peak internal Elo < 2400.
 */
function computeFideKFactor(gamesPlayed, peakRating) {
  if (peakRating >= 2400) return 10;
  if (gamesPlayed < 30) return 40;
  return 20;
}

/**
 * FIDE 400-point rating difference cap & expected score:
 *  cappedDiff = clamp(ratingOpponent - ratingPlayer, -400, 400)
 *  E_A = 1 / (1 + 10^(cappedDiff / 400))
 */
function computeFideExpectedScore(playerRating, opponentRating) {
  const rawDiff = opponentRating - playerRating;
  const cappedDiff = Math.max(-400, Math.min(400, rawDiff));
  return 1 / (1 + 10 ** (cappedDiff / 400));
}

/**
 * Computes FIDE Elo delta for a single player in one game:
 *  delta = Math.round(K * (actualScore - E_A))
 */
function computeFideEloDelta({ playerRating, opponentRating, actualScore, gamesPlayed, peakRating }) {
  const k = computeFideKFactor(gamesPlayed, peakRating);
  const expected = computeFideExpectedScore(playerRating, opponentRating);
  const delta = Math.round(k * (actualScore - expected));
  return { delta, k, expected };
}

/**
 * Recalculates every club player's internalElo, peakInternalElo, and officialGamesCount
 * chronologically from their starting rating (`baseInternalElo`, default 1200) across all
 * official completed sub-games in existing tournaments, skipping BYE matches and pending games.
 *
 * Also saves per-sub-game deltas (`whiteEloDelta`, `blackEloDelta`) and per-match aggregate
 * Elo changes (`eloChangeA`, `eloChangeB`).
 *
 * Fully idempotent across manual edits, Chess.com imports, tie-break additions/removals,
 * cleared results, starting Elo edits, and tournament deletions.
 */
async function recalculateAllInternalElos() {
  const players = await Player.find({});
  const stateMap = new Map();

  for (const p of players) {
    const startElo = typeof p.baseInternalElo === 'number' ? p.baseInternalElo : 1200;
    stateMap.set(String(p._id), {
      rating: startElo,
      peakRating: startElo,
      gamesPlayed: 0,
    });
  }

  const validTournaments = await Tournament.find({}, '_id');
  const validTournamentIds = new Set(validTournaments.map((t) => String(t._id)));

  const matches = await Match.find({
    tournamentId: { $in: Array.from(validTournamentIds) },
  });

  // Track aggregate match Elo changes per match
  const matchDeltaMap = new Map();

  // Flatten all official completed sub-games chronologically (skipping BYEs & pending games)
  const events = [];
  for (const match of matches) {
    const mId = String(match._id);
    matchDeltaMap.set(mId, { eloChangeA: 0, eloChangeB: 0 });

    if (match.isBye) {
      if (match.eloChangeA !== 0 || match.eloChangeB !== 0) {
        match.eloChangeA = 0;
        match.eloChangeB = 0;
        match._eloDirty = true;
      }
      continue;
    }

    for (const sg of match.subGames || []) {
      if (sg.isCancelled || !sg.result || !VALID_RESULTS.has(sg.result)) {
        if (sg.whiteEloDelta !== 0 || sg.blackEloDelta !== 0) {
          sg.whiteEloDelta = 0;
          sg.blackEloDelta = 0;
          match._eloDirty = true;
        }
        continue;
      }

      const ts = sg.playedAt
        ? new Date(sg.playedAt).getTime()
        : match.updatedAt
          ? new Date(match.updatedAt).getTime()
          : new Date(match.createdAt || Date.now()).getTime();

      events.push({
        match,
        sg,
        ts,
        round: match.round || 0,
        gameNumber: sg.gameNumber || 0,
      });
    }
  }

  events.sort((a, b) => {
    if (a.ts !== b.ts) return a.ts - b.ts;
    if (a.round !== b.round) return a.round - b.round;
    return a.gameNumber - b.gameNumber;
  });

  for (const ev of events) {
    const { match, sg } = ev;
    const wId = toId(sg.whitePlayer);
    const bId = toId(sg.blackPlayer);

    const wState = stateMap.get(wId);
    const bState = stateMap.get(bId);
    if (!wState || !bState) continue;

    let actualW = 0.5;
    let actualB = 0.5;
    if (sg.result === '1-0') {
      actualW = 1;
      actualB = 0;
    } else if (sg.result === '0-1') {
      actualW = 0;
      actualB = 1;
    }

    // Compute White and Black FIDE deltas independently (handles asymmetric K-factors accurately)
    const { delta: deltaW } = computeFideEloDelta({
      playerRating: wState.rating,
      opponentRating: bState.rating,
      actualScore: actualW,
      gamesPlayed: wState.gamesPlayed,
      peakRating: wState.peakRating,
    });

    const { delta: deltaB } = computeFideEloDelta({
      playerRating: bState.rating,
      opponentRating: wState.rating,
      actualScore: actualB,
      gamesPlayed: bState.gamesPlayed,
      peakRating: bState.peakRating,
    });

    wState.rating += deltaW;
    wState.gamesPlayed += 1;
    if (wState.rating > wState.peakRating) wState.peakRating = wState.rating;

    bState.rating += deltaB;
    bState.gamesPlayed += 1;
    if (bState.rating > bState.peakRating) bState.peakRating = bState.rating;

    if (sg.whiteEloDelta !== deltaW || sg.blackEloDelta !== deltaB) {
      sg.whiteEloDelta = deltaW;
      sg.blackEloDelta = deltaB;
      match._eloDirty = true;
    }

    // Accumulate per-match net Elo change for playerA and playerB
    const mAgg = matchDeltaMap.get(String(match._id));
    const aId = toId(match.playerA);
    const bMatchId = toId(match.playerB);
    if (mAgg) {
      if (wId === aId) mAgg.eloChangeA += deltaW;
      else if (wId === bMatchId) mAgg.eloChangeB += deltaW;

      if (bId === aId) mAgg.eloChangeA += deltaB;
      else if (bId === bMatchId) mAgg.eloChangeB += deltaB;
    }
  }

  // Persist modified matches (sub-game deltas + match aggregate eloChangeA/B)
  const matchSaves = [];
  for (const match of matches) {
    const mAgg = matchDeltaMap.get(String(match._id));
    if (mAgg && (match.eloChangeA !== mAgg.eloChangeA || match.eloChangeB !== mAgg.eloChangeB)) {
      match.eloChangeA = mAgg.eloChangeA;
      match.eloChangeB = mAgg.eloChangeB;
      match._eloDirty = true;
    }
    if (match._eloDirty) {
      matchSaves.push(match.save());
    }
  }

  // Persist updated players (internalElo, peakInternalElo, officialGamesCount)
  const playerBulkOps = [];
  for (const p of players) {
    const st = stateMap.get(String(p._id));
    if (!st) continue;
    if (
      p.internalElo !== st.rating ||
      p.peakInternalElo !== st.peakRating ||
      p.officialGamesCount !== st.gamesPlayed
    ) {
      playerBulkOps.push({
        updateOne: {
          filter: { _id: p._id },
          update: {
            $set: {
              internalElo: st.rating,
              peakInternalElo: st.peakRating,
              officialGamesCount: st.gamesPlayed,
            },
          },
        },
      });
    }
  }

  await Promise.all([
    ...matchSaves,
    playerBulkOps.length > 0 ? Player.bulkWrite(playerBulkOps) : Promise.resolve(),
  ]);

  return stateMap;
}

module.exports = {
  recalculateAllInternalElos,
  computeFideKFactor,
  computeFideExpectedScore,
  computeFideEloDelta,
};
