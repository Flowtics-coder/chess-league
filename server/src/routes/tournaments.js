const express = require('express');
const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const Player = require('../models/Player');
const ChampionFrame = require('../models/ChampionFrame');
const { requireAdminPin } = require('../middleware/adminAuth');
const { computeStandings } = require('../services/standingsService');
const {
  shuffleArray,
  generateRoundRobinMatches,
  generateTctkyLeagueMatches,
  generateSwissRound1,
  generateSwissNextRound,
  generateKnockoutBracket,
  getKnockoutRoundName,
} = require('../services/pairingService');
const { recalculateAllInternalElos } = require('../services/eloService');
const { autoSyncStalePlayers } = require('../services/chessComService');

const router = express.Router();

function toId(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val._id) return String(val._id);
  return String(val);
}

function getSeedingRating(player, basis) {
  if (basis === 'rapid' && player.chessElo?.rapid) return player.chessElo.rapid;
  if (basis === 'blitz' && player.chessElo?.blitz) return player.chessElo.blitz;
  if (basis === 'bullet' && player.chessElo?.bullet) return player.chessElo.bullet;
  return player.internalElo ?? 1200;
}

async function buildFullTournamentPayload(tournamentId) {
  const tournament = await Tournament.findById(tournamentId)
    .populate('players.player')
    .populate('podium.first.player')
    .populate('podium.second.player')
    .populate('podium.third.player')
    .lean();

  if (!tournament) return null;

  const matches = await Match.find({ tournamentId: tournament._id })
    .populate('playerA', 'name chessUsername avatar title internalElo chessElo')
    .populate('playerB', 'name chessUsername avatar title internalElo chessElo')
    .populate('winner', 'name chessUsername avatar title')
    .populate('subGames.whitePlayer', 'name chessUsername avatar title internalElo')
    .populate('subGames.blackPlayer', 'name chessUsername avatar title internalElo')
    .sort({ round: 1, bracketType: 1, matchOrder: 1 })
    .lean();

  const standings = computeStandings(tournament, matches);

  const playableMatches = matches.filter((m) => !m.isBye);
  const completedMatches = playableMatches.filter((m) => m.status === 'completed').length;
  const totalMatches = playableMatches.length;

  let playedSubGames = 0;
  let totalScheduledSubGames = 0;
  const gamesPerMatch = (tournament.seriesConfig || []).reduce(
    (sum, s) => sum + (Number(s.gamesCount) || 0),
    0
  );

  for (const m of playableMatches) {
    const sgs = m.subGames || [];
    const activeSgs = sgs.filter((sg) => !sg.isCancelled);
    totalScheduledSubGames += activeSgs.length > 0 ? activeSgs.length : gamesPerMatch;
    for (const sg of activeSgs) {
      if (sg.result) playedSubGames += 1;
    }
  }

  let currentRoundNumber = tournament.currentRound || 1;
  let currentRoundName = `Round ${currentRoundNumber}`;
  let groupStageCompleted = false;
  let finalMatch = null;

  if (tournament.format === 'knockout') {
    const activeKoMatches = matches.filter(
      (m) => m.bracketType === 'main' && !m.isBye && m.status !== 'completed'
    );
    if (activeKoMatches.length > 0) {
      currentRoundNumber = Math.min(...activeKoMatches.map((m) => m.round));
      currentRoundName = getKnockoutRoundName(currentRoundNumber, tournament.totalRounds);
    } else {
      currentRoundNumber = tournament.totalRounds;
      currentRoundName = 'Final';
    }
  } else if (tournament.format === 'tctky_league') {
    const groupMatches = matches.filter((m) => m.stage !== 'final' && !m.isBye);
    groupStageCompleted =
      groupMatches.length > 0 && groupMatches.every((m) => m.status === 'completed');
    const foundFinal = matches.find((m) => m.stage === 'final') || null;
    if (foundFinal) {
      currentRoundNumber = tournament.totalRounds;
      currentRoundName = 'Final';
    } else {
      const activeGroup = groupMatches.filter((m) => m.status !== 'completed');
      currentRoundNumber =
        activeGroup.length > 0
          ? Math.min(...activeGroup.map((m) => m.round))
          : Math.max(1, tournament.totalRounds - 1);
      currentRoundName = `Round ${currentRoundNumber}`;
    }
  }

  // Can Admin pair next Swiss round?
  let canPairNextSwissRound = false;
  if (
    tournament.format === 'swiss' &&
    tournament.status === 'ongoing' &&
    (tournament.currentRound || 1) < tournament.totalRounds
  ) {
    const currentRoundMatches = matches.filter((m) => m.round === (tournament.currentRound || 1));
    canPairNextSwissRound =
      currentRoundMatches.length > 0 &&
      currentRoundMatches.every((m) => m.isBye || m.status === 'completed');
  }

  // Flag Knockout ties and TCTKY League Final ties needing sudden-death tie-break
  const enrichedMatches = matches.map((m) => {
    const activeSubGames = (m.subGames || []).filter((sg) => !sg.isCancelled);
    const allPlayed =
      !m.isBye &&
      activeSubGames.length > 0 &&
      activeSubGames.every((sg) => sg.result !== null);
    const supportsTiebreak =
      tournament.format === 'knockout' ||
      (tournament.format === 'tctky_league' && m.stage === 'final');
    const needsTiebreak =
      supportsTiebreak &&
      allPlayed &&
      m.scoreA === m.scoreB &&
      m.status !== 'completed';
    return { ...m, needsTiebreak };
  });

  if (tournament.format === 'tctky_league') {
    finalMatch = enrichedMatches.find((m) => m.stage === 'final') || null;
  }

  return {
    tournament,
    matches: enrichedMatches,
    standings,
    overview: {
      totalMatches,
      completedMatches,
      totalSubGames: totalScheduledSubGames,
      playedSubGames,
      gamesPerMatch,
      playerCount: (tournament.players || []).length,
      leader: standings[0] || null,
      currentRoundNumber,
      currentRoundName,
      canPairNextSwissRound,
      groupStageCompleted,
      finalMatchId: finalMatch?._id || null,
    },
  };
}

// List all tournaments (summary)
router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && ['ongoing', 'completed'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const tournaments = await Tournament.find(filter)
      .populate('players.player', 'name chessUsername avatar title internalElo')
      .populate('podium.first.player', 'name chessUsername avatar title internalElo')
      .populate('podium.second.player', 'name chessUsername avatar title internalElo')
      .populate('podium.third.player', 'name chessUsername avatar title internalElo')
      .sort({ createdAt: -1 })
      .lean();

    const tIds = tournaments.map((t) => t._id);
    const allMatches = await Match.find({ tournamentId: { $in: tIds } }, 'tournamentId isBye status subGames').lean();

    const statsByTournament = new Map();
    for (const m of allMatches) {
      const tid = String(m.tournamentId);
      if (!statsByTournament.has(tid)) {
        statsByTournament.set(tid, { totalMatches: 0, completedMatches: 0, playedSubGames: 0 });
      }
      if (m.isBye) continue;
      const st = statsByTournament.get(tid);
      st.totalMatches += 1;
      if (m.status === 'completed') st.completedMatches += 1;
      for (const sg of m.subGames || []) {
        if (sg.result) st.playedSubGames += 1;
      }
    }

    const result = tournaments.map((t) => ({
      ...t,
      summary: statsByTournament.get(String(t._id)) || {
        totalMatches: 0,
        completedMatches: 0,
        playedSubGames: 0,
      },
    }));

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Get full single tournament detail
router.get('/:id', async (req, res, next) => {
  try {
    const payload = await buildFullTournamentPayload(req.params.id);
    if (!payload) {
      return res.status(404).json({ error: 'Tournament not found' });
    }
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// Create a new season (Admin PIN required)
router.post('/', requireAdminPin, async (req, res, next) => {
  try {
    const {
      name,
      description = '',
      format = 'round_robin',
      legs = 1,
      totalRounds,
      seedingBasis = 'internalElo',
      playerIds = [],
      seriesConfig = [],
      startDate,
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Season name is required' });
    }
    if (!['round_robin', 'swiss', 'knockout', 'tctky_league'].includes(format)) {
      return res.status(400).json({ error: 'Invalid tournament format' });
    }

    const uniqueIds = Array.from(new Set(playerIds.map(String)));
    if (format === 'tctky_league') {
      if (uniqueIds.length < 2 || uniqueIds.length > 6) {
        return res.status(400).json({ error: 'TCTKY League requires between 2 and 6 players.' });
      }
    } else if (uniqueIds.length < 3) {
      return res.status(400).json({ error: 'At least 3 players are required to create a season' });
    }

    const validSeries =
      format === 'tctky_league'
        ? [
            { stageName: 'Rapid', category: 'rapid', timeControl: '10+0', gamesCount: 2 },
            { stageName: 'Blitz', category: 'blitz', timeControl: '3+0', gamesCount: 2 },
            { stageName: 'Bullet', category: 'bullet', timeControl: '1+0', gamesCount: 2 },
          ]
        : Array.isArray(seriesConfig) && seriesConfig.length > 0
          ? seriesConfig.map((s) => ({
              stageName: String(s.stageName || s.category || 'Stage').trim(),
              category: ['bullet', 'blitz', 'rapid', 'classical', 'custom'].includes(s.category)
                ? s.category
                : 'blitz',
              timeControl: String(s.timeControl || '3+0').trim(),
              gamesCount: Math.max(1, Math.min(20, Number(s.gamesCount) || 1)),
            }))
          : [
              { stageName: 'Bullet', category: 'bullet', timeControl: '1+0', gamesCount: 2 },
              { stageName: 'Blitz', category: 'blitz', timeControl: '3+0', gamesCount: 2 },
              { stageName: 'Rapid', category: 'rapid', timeControl: '10+0', gamesCount: 2 },
            ];

    let playerDocs = await Player.find({ _id: { $in: uniqueIds } });
    const minRequired = format === 'tctky_league' ? 2 : 3;
    if (playerDocs.length < minRequired) {
      return res.status(400).json({ error: 'Some selected players could not be found' });
    }

    // Force-sync latest Chess.com Elo (maxAgeMinutes = 0) before seeding & pairing (never touches avatar/name/bio)
    await autoSyncStalePlayers(playerDocs, 0);

    if (format === 'tctky_league') {
      // Mục 2.1.1: Initial seeding order is completely randomized
      playerDocs = shuffleArray(playerDocs);
    } else {
      // Sort players by seeding rating descending
      playerDocs.sort((a, b) => {
        const diff = getSeedingRating(b, seedingBasis) - getSeedingRating(a, seedingBasis);
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name);
      });
    }

    const seededPlayers = playerDocs.map((p, idx) => ({
      player: p._id,
      seed: idx + 1,
    }));

    const parsedLegs = legs === 2 ? 2 : 1;
    let computedTotalRounds = 1;
    if (format === 'round_robin') {
      const m = seededPlayers.length % 2 === 0 ? seededPlayers.length : seededPlayers.length + 1;
      computedTotalRounds = (m - 1) * parsedLegs;
    } else if (format === 'tctky_league') {
      const m = seededPlayers.length % 2 === 0 ? seededPlayers.length : seededPlayers.length + 1;
      computedTotalRounds = m - 1 + 1; // Group stage rounds + Final stage
    } else if (format === 'swiss') {
      const maxRecommended = Math.max(1, seededPlayers.length - 1);
      const requested = Number(totalRounds) || Math.min(maxRecommended, Math.ceil(Math.log2(seededPlayers.length)) + 1);
      computedTotalRounds = Math.max(1, Math.min(requested, maxRecommended * 2));
    } else if (format === 'knockout') {
      let bracketSize = 4;
      while (bracketSize < seededPlayers.length) bracketSize *= 2;
      computedTotalRounds = Math.log2(bracketSize);
    }

    const tournament = await Tournament.create({
      name: String(name).trim(),
      description: String(description || '').trim(),
      format,
      status: 'ongoing',
      legs: format === 'round_robin' ? parsedLegs : 1,
      totalRounds: computedTotalRounds,
      currentRound: 1,
      seedingBasis: format === 'tctky_league' ? 'random' : seedingBasis,
      players: seededPlayers,
      seriesConfig: validSeries,
      startDate: startDate ? new Date(startDate) : new Date(),
    });

    let generatedMatches = [];
    if (format === 'round_robin') {
      const rr = generateRoundRobinMatches(tournament, seededPlayers);
      generatedMatches = rr.matches;
    } else if (format === 'tctky_league') {
      const tctky = generateTctkyLeagueMatches(tournament, seededPlayers);
      generatedMatches = tctky.matches;
    } else if (format === 'swiss') {
      generatedMatches = generateSwissRound1(tournament, seededPlayers);
    } else if (format === 'knockout') {
      const ko = generateKnockoutBracket(tournament, seededPlayers);
      generatedMatches = ko.matches;
    }

    if (generatedMatches.length > 0) {
      await Match.insertMany(generatedMatches);
    }

    const payload = await buildFullTournamentPayload(tournament._id);
    res.status(201).json(payload);
  } catch (err) {
    next(err);
  }
});

// Pair next Swiss round (Admin PIN required)
router.post('/:id/next-round', requireAdminPin, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.id).populate('players.player');
    if (!tournament) {
      return res.status(404).json({ error: 'Tournament not found' });
    }
    if (tournament.format !== 'swiss') {
      return res.status(400).json({ error: 'Next-round pairing is only applicable to Swiss tournaments' });
    }
    if (tournament.status === 'completed') {
      return res.status(400).json({ error: 'Tournament is already completed' });
    }

    const existingMatches = await Match.find({ tournamentId: tournament._id }).lean();
    const { nextRound, matches: newMatches } = generateSwissNextRound(tournament, existingMatches);

    await Match.insertMany(newMatches);
    tournament.currentRound = nextRound;
    await tournament.save();

    const payload = await buildFullTournamentPayload(tournament._id);
    res.json(payload);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// Finish season, lock Top 1-2-3 podium, and induct Champion into Wall of Champions (Admin PIN required)
router.post('/:id/finish', requireAdminPin, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.id).populate('players.player');
    if (!tournament) {
      return res.status(404).json({ error: 'Tournament not found' });
    }

    const matches = await Match.find({ tournamentId: tournament._id })
      .populate('playerA')
      .populate('playerB')
      .populate('winner')
      .lean();

    const standings = computeStandings(tournament, matches);
    const standingsMap = new Map(standings.map((r) => [r.playerId, r]));

    let firstEntry = null;
    let secondEntry = null;
    let thirdEntry = null;

    if (tournament.format === 'knockout') {
      const finalMatch = matches.find(
        (m) => m.bracketType === 'main' && m.round === tournament.totalRounds
      );
      if (!finalMatch || finalMatch.status !== 'completed' || !finalMatch.winner) {
        return res.status(400).json({
          error: 'The Knockout Final must be completed before finishing the season.',
        });
      }

      const finalWinnerId = toId(finalMatch.winner);
      const finalLoserId =
        finalWinnerId === toId(finalMatch.playerA)
          ? toId(finalMatch.playerB)
          : toId(finalMatch.playerA);

      let thirdId = null;
      const thirdMatch = matches.find((m) => m.bracketType === 'third_place');
      if (thirdMatch) {
        if (thirdMatch.status !== 'completed' || !thirdMatch.winner) {
          return res.status(400).json({
            error: 'The 3rd Place Match must be completed before finishing the season.',
          });
        }
        thirdId = toId(thirdMatch.winner);
      } else {
        // N = 3 case: loser of the played semifinal gets 3rd place
        const playedSemi = matches.find(
          (m) => m.bracketType === 'main' && m.round === tournament.totalRounds - 1 && !m.isBye && m.status === 'completed'
        );
        if (playedSemi && playedSemi.winner) {
          thirdId =
            toId(playedSemi.winner) === toId(playedSemi.playerA)
              ? toId(playedSemi.playerB)
              : toId(playedSemi.playerA);
        }
      }

      const toPodium = (pid, label) => {
        if (!pid) return null;
        const st = standingsMap.get(pid);
        return {
          player: pid,
          matchPoints: st?.matchPoints ?? 0,
          tiebreakLabel: label,
          tiebreakValue: st?.gamePoints ?? 0,
          gamePoints: st?.gamePoints ?? 0,
          wins: st?.wins ?? 0,
          draws: st?.draws ?? 0,
          losses: st?.losses ?? 0,
        };
      };

      firstEntry = toPodium(finalWinnerId, 'Champion');
      secondEntry = toPodium(finalLoserId, 'Finalist');
      thirdEntry = toPodium(thirdId, '3rd Place');
    } else if (tournament.format === 'tctky_league') {
      const finalMatch = matches.find((m) => m.stage === 'final');
      if (!finalMatch || finalMatch.status !== 'completed' || !finalMatch.winner) {
        return res.status(400).json({
          error: 'The TCTKY League Final Match (Top 1 vs Top 2) must be completed before finishing the season.',
        });
      }

      const finalWinnerId = toId(finalMatch.winner);
      const finalLoserId =
        finalWinnerId === toId(finalMatch.playerA)
          ? toId(finalMatch.playerB)
          : toId(finalMatch.playerA);

      const thirdRow = standings.find(
        (r) => r.playerId !== finalWinnerId && r.playerId !== finalLoserId
      );

      const toTctkyPodium = (pid, label) => {
        if (!pid) return null;
        const st = standingsMap.get(pid);
        return {
          player: pid,
          matchPoints: st?.matchPoints ?? 0,
          tiebreakLabel: label,
          tiebreakValue: st?.gameDiff ?? 0,
          gamePoints: st?.gamePoints ?? 0,
          wins: st?.wins ?? 0,
          draws: st?.draws ?? 0,
          losses: st?.losses ?? 0,
        };
      };

      firstEntry = toTctkyPodium(finalWinnerId, 'Champion');
      secondEntry = toTctkyPodium(finalLoserId, 'Finalist');
      thirdEntry = thirdRow ? toTctkyPodium(thirdRow.playerId, 'HS Ván') : null;
    } else {
      // Round Robin or Swiss
      const toPodium = (row) => {
        if (!row) return null;
        return {
          player: row.playerId,
          matchPoints: row.matchPoints,
          tiebreakLabel: row.primaryTiebreakLabel,
          tiebreakValue: row.primaryTiebreakValue,
          gamePoints: row.gamePoints,
          wins: row.wins,
          draws: row.draws,
          losses: row.losses,
        };
      };
      firstEntry = toPodium(standings[0]);
      secondEntry = toPodium(standings[1]);
      thirdEntry = toPodium(standings[2]);
    }

    if (!firstEntry?.player) {
      return res.status(400).json({ error: 'Cannot determine a Champion for this season.' });
    }

    tournament.status = 'completed';
    tournament.endDate = new Date();
    tournament.podium = {
      first: firstEntry,
      second: secondEntry,
      third: thirdEntry,
    };
    await tournament.save();

    // Upsert ChampionFrame on Wall of Champions
    const champPlayer = await Player.findById(firstEntry.player);
    let championFrame = await ChampionFrame.findOne({ tournamentId: tournament._id });
    if (championFrame) {
      championFrame.playerId = champPlayer._id;
      championFrame.championName = champPlayer.name;
      championFrame.seasonName = tournament.name;
      championFrame.portraitUrl = champPlayer.avatar || championFrame.portraitUrl;
      championFrame.format = tournament.format;
      championFrame.awardedAt = tournament.endDate;
      await championFrame.save();
    } else {
      championFrame = await ChampionFrame.create({
        tournamentId: tournament._id,
        playerId: champPlayer._id,
        championName: champPlayer.name,
        seasonName: tournament.name,
        portraitUrl: champPlayer.avatar || '',
        format: tournament.format,
        awardedAt: tournament.endDate,
        caption: req.body?.caption || '',
      });
    }

    const payload = await buildFullTournamentPayload(tournament._id);
    res.json({ ...payload, championFrame });
  } catch (err) {
    next(err);
  }
});

// Delete tournament from History or Ongoing (Admin PIN required)
router.delete('/:id', requireAdminPin, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) {
      return res.status(404).json({ error: 'Tournament not found' });
    }

    await Match.deleteMany({ tournamentId: tournament._id });
    await ChampionFrame.deleteMany({ tournamentId: tournament._id });
    await Tournament.deleteOne({ _id: tournament._id });
    await recalculateAllInternalElos();

    res.json({ deleted: true, id: tournament._id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.buildFullTournamentPayload = buildFullTournamentPayload;
