const crypto = require('crypto');
const express = require('express');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const { requireAdminPin } = require('../middleware/adminAuth');
const {
  reconcileMatchAndBracket,
  applyTctkyTimeControlChoice,
  reconcileTctkyFinal,
} = require('../services/pairingService');
const { recalculateAllInternalElos } = require('../services/eloService');
const { buildFullTournamentPayload } = require('./tournaments');

const router = express.Router();

function toId(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val._id) return String(val._id);
  return String(val);
}

function extractResultFromPgn(pgn) {
  if (!pgn || typeof pgn !== 'string') return null;
  const headerMatch = pgn.match(/\[Result\s+"([^"]+)"\]/);
  const token = headerMatch ? headerMatch[1].trim() : null;
  if (token === '1-0') return '1-0';
  if (token === '0-1') return '0-1';
  if (token === '1/2-1/2' || token === '0.5-0.5') return '0.5-0.5';
  return null;
}

// Get a single match with full population
router.get('/:id', async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate('playerA', 'name chessUsername avatar title internalElo chessElo')
      .populate('playerB', 'name chessUsername avatar title internalElo chessElo')
      .populate('winner', 'name chessUsername avatar title')
      .populate('subGames.whitePlayer', 'name chessUsername avatar title internalElo')
      .populate('subGames.blackPlayer', 'name chessUsername avatar title internalElo');

    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    res.json(match);
  } catch (err) {
    next(err);
  }
});

// Update match scheduled date/time (Admin PIN required)
router.patch('/:id/schedule', requireAdminPin, async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const { scheduledAt } = req.body || {};
    match.scheduledAt = scheduledAt ? new Date(scheduledAt) : null;
    await match.save();

    const payload = await buildFullTournamentPayload(match.tournamentId);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// Update a sub-game's result, PGN, or Chess.com URL (Admin PIN required)
router.patch('/:id/subgames/:subGameId', requireAdminPin, async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const tournament = await Tournament.findById(match.tournamentId);
    if (!tournament) {
      return res.status(404).json({ error: 'Parent tournament not found' });
    }

    const subGame = match.subGames.id(req.params.subGameId);
    if (!subGame) {
      return res.status(404).json({ error: 'Sub-game not found' });
    }

    const { result, pgn, chessComUrl, playedAt, selectedTimeControl } = req.body || {};

    if (tournament.format === 'tctky_league' && selectedTimeControl !== undefined) {
      try {
        applyTctkyTimeControlChoice(match, subGame, selectedTimeControl);
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
    }

    if (subGame.isCancelled && result) {
      return res.status(400).json({
        error: 'This sub-game was cancelled due to early termination (> 3 points reached).',
      });
    }

    if (pgn !== undefined) {
      subGame.pgn = String(pgn || '');
    }
    if (chessComUrl !== undefined) {
      subGame.chessComUrl = String(chessComUrl || '');
    }

    if (result !== undefined) {
      if (result === null || result === '') {
        subGame.result = null;
        subGame.playedAt = null;
      } else if (['1-0', '0.5-0.5', '0-1'].includes(result)) {
        subGame.result = result;
        subGame.playedAt = playedAt ? new Date(playedAt) : subGame.playedAt || new Date();
      } else if (result === '1/2-1/2') {
        subGame.result = '0.5-0.5';
        subGame.playedAt = playedAt ? new Date(playedAt) : subGame.playedAt || new Date();
      } else {
        return res.status(400).json({ error: 'Invalid result value' });
      }
    } else if (pgn && !subGame.result) {
      const autoRes = extractResultFromPgn(pgn);
      if (autoRes) {
        subGame.result = autoRes;
        subGame.playedAt = playedAt ? new Date(playedAt) : new Date();
      }
    }

    await reconcileMatchAndBracket(match, tournament);
    await recalculateAllInternalElos();

    const payload = await buildFullTournamentPayload(tournament._id);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// Add a Tie-break sub-game to a Knockout match (Admin PIN required)
router.post('/:id/tiebreak', requireAdminPin, async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    const tournament = await Tournament.findById(match.tournamentId);
    if (!tournament) {
      return res.status(404).json({ error: 'Tournament not found' });
    }
    const isKnockout = tournament.format === 'knockout';
    const isTctkyFinal = tournament.format === 'tctky_league' && match.stage === 'final';
    if (!isKnockout && !isTctkyFinal) {
      return res.status(400).json({
        error: 'Tie-break games are only supported for Knockout matches and the TCTKY League Final.',
      });
    }
    if (!match.playerA || !match.playerB) {
      return res.status(400).json({ error: 'Both players must be set before adding a tie-break game' });
    }

    const {
      stageName = 'Tie-break',
      timeControl = '3+0',
      category = 'tiebreak',
      whitePlayerId,
      randomizeColor = false,
      count = 1,
    } = req.body || {};

    const aId = toId(match.playerA);
    const bId = toId(match.playerB);

    const existingTiebreaks = (match.subGames || []).filter((sg) => sg.isTiebreak);
    const lastGame = match.subGames[match.subGames.length - 1];
    const firstGame = match.subGames[0];

    let nextWhite;
    if (randomizeColor) {
      nextWhite = crypto.randomInt(0, 2) === 0 ? aId : bId;
    } else if (whitePlayerId === aId || whitePlayerId === bId) {
      nextWhite = whitePlayerId;
    } else if (isTctkyFinal && existingTiebreaks.length === 0 && firstGame?.whitePlayer) {
      // Mục 6: First tie-break defaults to keeping Game 1 color (unless randomized or chosen explicitly)
      nextWhite = toId(firstGame.whitePlayer);
    } else if (lastGame && toId(lastGame.whitePlayer) === aId) {
      // Subsequent tie-breaks alternate colors
      nextWhite = bId;
    } else {
      nextWhite = aId;
    }

    const gamesToAdd = Math.max(1, Math.min(4, Number(count) || 1));
    let nextNum = match.subGames.length + 1;

    for (let i = 0; i < gamesToAdd; i += 1) {
      const white = i % 2 === 0 ? nextWhite : nextWhite === aId ? bId : aId;
      const black = white === aId ? bId : aId;
      match.subGames.push({
        gameNumber: nextNum,
        stageName: String(stageName || 'Tie-break').trim(),
        category: ['bullet', 'blitz', 'rapid', 'classical', 'tiebreak', 'custom'].includes(category)
          ? category
          : 'tiebreak',
        timeControl: String(timeControl || '3+0').trim(),
        isTiebreak: true,
        whitePlayer: white,
        blackPlayer: black,
        result: null,
        pgn: '',
        chessComUrl: '',
        playedAt: null,
        whiteEloDelta: 0,
        blackEloDelta: 0,
      });
      nextNum += 1;
    }

    await reconcileMatchAndBracket(match, tournament);
    await recalculateAllInternalElos();
    const payload = await buildFullTournamentPayload(tournament._id);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// Remove a Tie-break sub-game (Admin PIN required)
router.delete('/:id/tiebreak/:subGameId', requireAdminPin, async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    const tournament = await Tournament.findById(match.tournamentId);
    const sg = match.subGames.id(req.params.subGameId);
    if (!sg) {
      return res.status(404).json({ error: 'Sub-game not found' });
    }
    if (!sg.isTiebreak) {
      return res.status(400).json({ error: 'Only tie-break games can be removed' });
    }

    sg.deleteOne();
    // Re-number gameNumber cleanly
    match.subGames.forEach((g, idx) => {
      g.gameNumber = idx + 1;
    });

    await reconcileMatchAndBracket(match, tournament);
    await recalculateAllInternalElos();

    const payload = await buildFullTournamentPayload(tournament._id);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// Reset a match's entire recorded history (clear all results, PGNs, tie-breaks) and recalculate Elos (Admin PIN required)
router.delete('/:id/history', requireAdminPin, async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    const tournament = await Tournament.findById(match.tournamentId);
    if (!tournament) {
      return res.status(404).json({ error: 'Parent tournament not found' });
    }

    // Remove added tie-break games and clear all regular sub-games
    const isTctky = tournament.format === 'tctky_league';
    match.subGames = (match.subGames || [])
      .filter((sg) => !sg.isTiebreak)
      .map((sg, idx) => {
        sg.gameNumber = idx + 1;
        sg.result = null;
        sg.pgn = '';
        sg.chessComUrl = '';
        sg.playedAt = null;
        sg.whiteEloDelta = 0;
        sg.blackEloDelta = 0;
        sg.isCancelled = false;
        if (isTctky) {
          sg.category = 'unselected';
          sg.stageName = '';
          sg.timeControl = '';
        }
        return sg;
      });

    match.eloChangeA = 0;
    match.eloChangeB = 0;

    await reconcileMatchAndBracket(match, tournament);
    await recalculateAllInternalElos();

    const payload = await buildFullTournamentPayload(tournament._id);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// Permanently delete a match from an ongoing or completed tournament and recalculate Elos (Admin PIN required)
router.delete('/:id', requireAdminPin, async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    const tournament = await Tournament.findById(match.tournamentId);
    if (!tournament) {
      return res.status(404).json({ error: 'Parent tournament not found' });
    }

    // If Knockout, clear unplayed downstream slots before deleting match
    if (tournament.format === 'knockout') {
      match.subGames.forEach((sg) => {
        sg.result = null;
      });
      await reconcileMatchAndBracket(match, tournament);
    }

    await Match.deleteOne({ _id: match._id });
    if (tournament.format === 'tctky_league' && match.stage !== 'final') {
      await reconcileTctkyFinal(tournament);
    }
    await recalculateAllInternalElos();

    const payload = await buildFullTournamentPayload(tournament._id);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
