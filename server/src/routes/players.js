const express = require('express');
const Player = require('../models/Player');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const ChampionFrame = require('../models/ChampionFrame');
const { requireAdminPin } = require('../middleware/adminAuth');
const {
  fetchPlayerStatsFromChessCom,
  autoSyncStalePlayers,
} = require('../services/chessComService');
const {
  recalculateAllInternalElos,
  computeFideKFactor,
} = require('../services/eloService');

const router = express.Router();

function toId(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val._id) return String(val._id);
  return String(val);
}

// List all players (auto-syncs stale Chess.com Elo > 15 mins without touching avatar/name/bio)
router.get('/', async (req, res, next) => {
  try {
    const players = await Player.find({}).sort({ internalElo: -1, name: 1 });
    await autoSyncStalePlayers(players, 15);
    res.json(players);
  } catch (err) {
    next(err);
  }
});

// Club-wide N x N Head-to-Head Matrix & Statistics across all seasons
router.get('/h2h', async (req, res, next) => {
  try {
    const [players, matches, tournaments] = await Promise.all([
      Player.find({}).sort({ internalElo: -1, name: 1 }).lean(),
      Match.find({ isBye: false }).populate('tournamentId', 'name format status').lean(),
      Tournament.find({}).lean(),
    ]);

    const playerMap = new Map(players.map((p) => [String(p._id), p]));
    const matrix = {};
    const playerTotals = {};

    for (const p of players) {
      const id = String(p._id);
      matrix[id] = {};
      playerTotals[id] = {
        playerId: id,
        matchesPlayed: 0,
        matchWins: 0,
        matchDraws: 0,
        matchLosses: 0,
        gamesPlayed: 0,
        gameWins: 0,
        gameDraws: 0,
        gameLosses: 0,
        gamePoints: 0,
      };
    }

    function ensureCell(a, b) {
      if (!matrix[a]) matrix[a] = {};
      if (!matrix[a][b]) {
        matrix[a][b] = {
          matchesPlayed: 0,
          matchWins: 0,
          matchDraws: 0,
          matchLosses: 0,
          gamesPlayed: 0,
          gameWins: 0,
          gameDraws: 0,
          gameLosses: 0,
          gamePointsFor: 0,
          gamePointsAgainst: 0,
          encounters: [],
        };
      }
      return matrix[a][b];
    }

    for (const m of matches) {
      const aId = toId(m.playerA);
      const bId = toId(m.playerB);
      if (!aId || !bId || !playerMap.has(aId) || !playerMap.has(bId)) continue;

      const cellAB = ensureCell(aId, bId);
      const cellBA = ensureCell(bId, aId);

      // Sub-game records
      let aMatchGames = 0;
      let aMatchPts = 0;
      let bMatchPts = 0;

      for (const sg of m.subGames || []) {
        if (sg.isCancelled || !sg.result) continue;
        const wId = toId(sg.whitePlayer);
        const blId = toId(sg.blackPlayer);
        aMatchGames += 1;

        cellAB.gamesPlayed += 1;
        cellBA.gamesPlayed += 1;
        playerTotals[aId].gamesPlayed += 1;
        playerTotals[bId].gamesPlayed += 1;

        if (sg.result === '0.5-0.5') {
          cellAB.gameDraws += 1;
          cellBA.gameDraws += 1;
          cellAB.gamePointsFor += 0.5;
          cellAB.gamePointsAgainst += 0.5;
          cellBA.gamePointsFor += 0.5;
          cellBA.gamePointsAgainst += 0.5;
          playerTotals[aId].gameDraws += 1;
          playerTotals[bId].gameDraws += 1;
          playerTotals[aId].gamePoints += 0.5;
          playerTotals[bId].gamePoints += 0.5;
          aMatchPts += 0.5;
          bMatchPts += 0.5;
        } else {
          const winnerId = sg.result === '1-0' ? wId : blId;
          if (winnerId === aId) {
            cellAB.gameWins += 1;
            cellAB.gamePointsFor += 1;
            cellBA.gameLosses += 1;
            cellBA.gamePointsAgainst += 1;
            playerTotals[aId].gameWins += 1;
            playerTotals[aId].gamePoints += 1;
            playerTotals[bId].gameLosses += 1;
            aMatchPts += 1;
          } else if (winnerId === bId) {
            cellBA.gameWins += 1;
            cellBA.gamePointsFor += 1;
            cellAB.gameLosses += 1;
            cellAB.gamePointsAgainst += 1;
            playerTotals[bId].gameWins += 1;
            playerTotals[bId].gamePoints += 1;
            playerTotals[aId].gameLosses += 1;
            bMatchPts += 1;
          }
        }
      }

      if (m.status === 'completed') {
        const wId = toId(m.winner);
        cellAB.matchesPlayed += 1;
        cellBA.matchesPlayed += 1;
        playerTotals[aId].matchesPlayed += 1;
        playerTotals[bId].matchesPlayed += 1;

        if (wId === aId) {
          cellAB.matchWins += 1;
          cellBA.matchLosses += 1;
          playerTotals[aId].matchWins += 1;
          playerTotals[bId].matchLosses += 1;
        } else if (wId === bId) {
          cellBA.matchWins += 1;
          cellAB.matchLosses += 1;
          playerTotals[bId].matchWins += 1;
          playerTotals[aId].matchLosses += 1;
        } else {
          cellAB.matchDraws += 1;
          cellBA.matchDraws += 1;
          playerTotals[aId].matchDraws += 1;
          playerTotals[bId].matchDraws += 1;
        }
      }

      if (aMatchGames > 0 || m.status === 'completed') {
        const tInfo = m.tournamentId && typeof m.tournamentId === 'object' ? m.tournamentId : {};
        const pgnSubGames = (m.subGames || [])
          .filter((sg) => sg.pgn && sg.pgn.trim().length > 0)
          .map((sg) => ({
            _id: sg._id,
            gameNumber: sg.gameNumber,
            stageName: sg.stageName,
            timeControl: sg.timeControl,
            result: sg.result,
            pgn: sg.pgn,
            whitePlayer: playerMap.get(toId(sg.whitePlayer)) || null,
            blackPlayer: playerMap.get(toId(sg.blackPlayer)) || null,
            playedAt: sg.playedAt,
          }));

        cellAB.encounters.push({
          matchId: m._id,
          tournamentName: tInfo.name || '',
          tournamentFormat: tInfo.format || '',
          roundName: m.roundName || `Round ${m.round}`,
          status: m.status,
          scoreFor: aMatchPts,
          scoreAgainst: bMatchPts,
          pgnSubGames,
        });
        cellBA.encounters.push({
          matchId: m._id,
          tournamentName: tInfo.name || '',
          tournamentFormat: tInfo.format || '',
          roundName: m.roundName || `Round ${m.round}`,
          status: m.status,
          scoreFor: bMatchPts,
          scoreAgainst: aMatchPts,
          pgnSubGames,
        });
      }
    }

    res.json({
      players,
      matrix,
      playerTotals,
      summary: {
        totalPlayers: players.length,
        totalSeasons: tournaments.length,
        completedSeasons: tournaments.filter((t) => t.status === 'completed').length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Detailed Player Profile (auto-syncs stale Chess.com Elo > 15 mins without overwriting avatar/name/bio)
router.get('/:id/profile', async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id).lean();
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }

    await autoSyncStalePlayers([player], 15);

    const pid = String(player._id);

    const [trophies, matches, seasonsCount] = await Promise.all([
      ChampionFrame.find({ playerId: player._id })
        .populate('tournamentId', 'name format startDate endDate')
        .sort({ awardedAt: -1 })
        .lean(),
      Match.find({
        $or: [{ playerA: player._id }, { playerB: player._id }],
      })
        .populate('tournamentId', 'name format status')
        .populate('playerA', 'name chessUsername avatar title internalElo')
        .populate('playerB', 'name chessUsername avatar title internalElo')
        .populate('subGames.whitePlayer', 'name chessUsername avatar title internalElo')
        .populate('subGames.blackPlayer', 'name chessUsername avatar title internalElo')
        .sort({ updatedAt: -1 })
        .lean(),
      Tournament.countDocuments({ 'players.player': player._id }),
    ]);

    const baseElo = typeof player.baseInternalElo === 'number' ? player.baseInternalElo : 1200;
    const currentElo = typeof player.internalElo === 'number' ? player.internalElo : baseElo;
    const peakElo =
      typeof player.peakInternalElo === 'number'
        ? Math.max(player.peakInternalElo, currentElo)
        : Math.max(baseElo, currentElo);
    const officialGames = typeof player.officialGamesCount === 'number' ? player.officialGamesCount : 0;

    const stats = {
      seasonsPlayed: seasonsCount,
      matchesPlayed: 0,
      matchWins: 0,
      matchDraws: 0,
      matchLosses: 0,
      gamesPlayed: 0,
      gameWins: 0,
      gameDraws: 0,
      gameLosses: 0,
      gamePoints: 0,
      winRate: 0,
      baseInternalElo: baseElo,
      eloChange: currentElo - baseElo,
      peakInternalElo: peakElo,
      currentKFactor: computeFideKFactor(officialGames, peakElo),
    };

    const pgnGames = [];
    const recentMatches = [];

    for (const m of matches) {
      const aId = toId(m.playerA);
      const isPlayerA = aId === pid;
      let matchEloDelta = 0;
      let playedInMatch = 0;

      if (!m.isBye && m.status === 'completed') {
        stats.matchesPlayed += 1;
        const wId = toId(m.winner);
        if (wId === pid) stats.matchWins += 1;
        else if (!wId && m.isDraw) stats.matchDraws += 1;
        else stats.matchLosses += 1;
      }

      for (const sg of m.subGames || []) {
        if (sg.isCancelled) continue;
        const wId = toId(sg.whitePlayer);
        const blId = toId(sg.blackPlayer);
        if (wId !== pid && blId !== pid) continue;

        const sgEloChange = wId === pid ? sg.whiteEloDelta || 0 : sg.blackEloDelta || 0;

        if (sg.result) {
          stats.gamesPlayed += 1;
          playedInMatch += 1;
          matchEloDelta += sgEloChange;

          if (sg.result === '0.5-0.5') {
            stats.gameDraws += 1;
            stats.gamePoints += 0.5;
          } else {
            const won = (sg.result === '1-0' && wId === pid) || (sg.result === '0-1' && blId === pid);
            if (won) {
              stats.gameWins += 1;
              stats.gamePoints += 1;
            } else {
              stats.gameLosses += 1;
            }
          }
        }

        if (sg.pgn && sg.pgn.trim().length > 0) {
          pgnGames.push({
            _id: sg._id,
            matchId: m._id,
            tournamentName: m.tournamentId?.name || '',
            tournamentFormat: m.tournamentId?.format || '',
            roundName: m.roundName || `Round ${m.round}`,
            gameNumber: sg.gameNumber,
            stageName: sg.stageName,
            category: sg.category,
            timeControl: sg.timeControl,
            whitePlayer: sg.whitePlayer,
            blackPlayer: sg.blackPlayer,
            result: sg.result,
            pgn: sg.pgn,
            chessComUrl: sg.chessComUrl,
            playedAt: sg.playedAt || m.updatedAt,
            whiteEloDelta: sg.whiteEloDelta,
            blackEloDelta: sg.blackEloDelta,
            eloChange: sgEloChange,
          });
        }
      }

      if (!m.isBye && playedInMatch > 0) {
        const opponent = isPlayerA ? m.playerB : m.playerA;
        recentMatches.push({
          matchId: m._id,
          tournamentName: m.tournamentId?.name || '',
          tournamentFormat: m.tournamentId?.format || '',
          roundName: m.roundName || `Round ${m.round}`,
          status: m.status,
          opponent,
          scoreFor: isPlayerA ? m.scoreA : m.scoreB,
          scoreAgainst: isPlayerA ? m.scoreB : m.scoreA,
          eloChange: typeof (isPlayerA ? m.eloChangeA : m.eloChangeB) === 'number'
            ? (isPlayerA ? m.eloChangeA : m.eloChangeB)
            : matchEloDelta,
          updatedAt: m.updatedAt,
        });
      }
    }

    stats.winRate =
      stats.gamesPlayed > 0 ? Math.round((stats.gamePoints / stats.gamesPlayed) * 1000) / 10 : 0;
    stats.currentKFactor = computeFideKFactor(stats.gamesPlayed, peakElo);

    res.json({
      player,
      trophies,
      stats,
      recentMatches,
      pgnGames,
    });
  } catch (err) {
    next(err);
  }
});

// Get single player (auto-syncs stale Chess.com Elo > 15 mins without touching avatar/name/bio)
router.get('/:id', async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }
    await autoSyncStalePlayers([player], 15);
    res.json(player);
  } catch (err) {
    next(err);
  }
});

// Create player (Admin PIN required; NEVER overwrites custom avatar/name/bio)
router.post('/', requireAdminPin, async (req, res, next) => {
  try {
    const {
      name,
      chessUsername = '',
      avatar = '',
      profileUrl = '',
      title = '',
      country = '',
      bio = '',
      baseInternalElo = 1200,
    } = req.body || {};

    const startElo = Number(baseInternalElo) || 1200;
    const cleanUsername = String(chessUsername || '').trim().toLowerCase();

    const playerData = {
      name: String(name || '').trim(),
      chessUsername: cleanUsername,
      avatar: String(avatar || '').trim(),
      profileUrl:
        String(profileUrl || '').trim() ||
        (cleanUsername ? `https://www.chess.com/member/${cleanUsername}` : ''),
      title: String(title || '').trim(),
      country: String(country || '').trim(),
      bio: String(bio || '').trim(),
      baseInternalElo: startElo,
      internalElo: startElo,
      peakInternalElo: startElo,
      officialGamesCount: 0,
      chessElo: { rapid: null, blitz: null, bullet: null },
    };

    if (!playerData.name) {
      return res.status(400).json({ error: 'Player name is required' });
    }

    let syncWarning = null;
    if (playerData.chessUsername) {
      try {
        playerData.chessElo = await fetchPlayerStatsFromChessCom(playerData.chessUsername);
        playerData.lastSyncedAt = new Date();
      } catch (err) {
        syncWarning =
          err.status === 404
            ? `Chess.com user "${playerData.chessUsername}" not found; player saved without Chess.com stats.`
            : `Could not fetch Chess.com stats right now (${err.message}).`;
      }
    }

    const created = await Player.create(playerData);
    res.status(201).json({ player: created, warning: syncWarning });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'A player with this Chess.com username already exists' });
    }
    next(err);
  }
});

// Update player (Admin PIN required; strictly preserves custom avatar/name/bio)
router.put('/:id', requireAdminPin, async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }

    const { name, chessUsername, avatar, profileUrl, title, country, bio, baseInternalElo } =
      req.body || {};

    const prevUsername = player.chessUsername;
    const prevBaseElo = player.baseInternalElo;

    if (name !== undefined) player.name = String(name).trim();
    if (chessUsername !== undefined) player.chessUsername = String(chessUsername).trim().toLowerCase();
    if (avatar !== undefined) player.avatar = String(avatar).trim();
    if (profileUrl !== undefined) player.profileUrl = String(profileUrl).trim();
    if (title !== undefined) player.title = String(title).trim();
    if (country !== undefined) player.country = String(country).trim();
    if (bio !== undefined) player.bio = String(bio).trim();
    if (baseInternalElo !== undefined && !Number.isNaN(Number(baseInternalElo))) {
      player.baseInternalElo = Number(baseInternalElo);
    }

    if (player.chessUsername && !player.profileUrl) {
      player.profileUrl = `https://www.chess.com/member/${player.chessUsername}`;
    }

    await player.save();

    let syncWarning = null;
    if (player.chessUsername && player.chessUsername !== prevUsername) {
      // Refresh ONLY Elo stats for the new Chess.com username — NEVER overwrite avatar/name/bio
      const syncRes = await autoSyncStalePlayers([player], 0);
      if (syncRes.failed > 0) {
        syncWarning = 'Chess.com Elo sync skipped due to API unavailability.';
      }
    } else if (!player.chessUsername && prevUsername) {
      player.chessElo = { rapid: null, blitz: null, bullet: null };
      player.lastSyncedAt = null;
      await player.save();
    }

    if (player.baseInternalElo !== prevBaseElo) {
      await recalculateAllInternalElos();
    }

    const refreshed = await Player.findById(player._id);
    res.json({ player: refreshed, warning: syncWarning });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'A player with this Chess.com username already exists' });
    }
    next(err);
  }
});

// Delete player (Admin PIN required)
router.delete('/:id', requireAdminPin, async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }

    const inTournament = await Tournament.exists({ 'players.player': player._id });
    if (inTournament) {
      return res.status(400).json({
        error:
          'Cannot delete a player who participates in an existing or historical tournament. Delete those tournaments first.',
      });
    }

    await ChampionFrame.deleteMany({ playerId: player._id });
    await Player.deleteOne({ _id: player._id });
    res.json({ deleted: true, id: player._id });
  } catch (err) {
    next(err);
  }
});

// Force-sync single player Elo only (preserves custom avatar/name/bio)
router.post('/:id/sync', async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }
    if (!player.chessUsername) {
      return res.status(400).json({ error: 'Player has no Chess.com username configured' });
    }

    await autoSyncStalePlayers([player], 0);
    const refreshed = await Player.findById(player._id);
    res.json(refreshed);
  } catch (err) {
    next(err);
  }
});

// Force-sync all club players' Elo only (preserves custom avatar/name/bio)
router.post('/sync-all', async (req, res, next) => {
  try {
    const players = await Player.find({ chessUsername: { $ne: '' } });
    const results = await autoSyncStalePlayers(players, 0);
    const updated = await Player.find({}).sort({ internalElo: -1, name: 1 });
    res.json({ players: updated, results });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
