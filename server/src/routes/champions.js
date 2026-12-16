const express = require('express');
const ChampionFrame = require('../models/ChampionFrame');
const Player = require('../models/Player');
const { requireAdminPin } = require('../middleware/adminAuth');

const router = express.Router();

// List all Champion portrait frames on Wall of Champions
router.get('/', async (req, res, next) => {
  try {
    const frames = await ChampionFrame.find({})
      .populate('playerId', 'name chessUsername avatar title internalElo chessElo bio')
      .populate('tournamentId', 'name format startDate endDate')
      .sort({ awardedAt: -1, createdAt: -1 })
      .lean();
    res.json(frames);
  } catch (err) {
    next(err);
  }
});

// Create a Champion frame manually (Admin PIN required)
router.post('/', requireAdminPin, async (req, res, next) => {
  try {
    const { playerId, seasonName, championName, portraitUrl, format, awardedAt, caption } = req.body || {};
    const player = await Player.findById(playerId);
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }
    if (!seasonName || !String(seasonName).trim()) {
      return res.status(400).json({ error: 'Season name is required' });
    }

    const frame = await ChampionFrame.create({
      playerId: player._id,
      seasonName: String(seasonName).trim(),
      championName: String(championName || player.name).trim(),
      portraitUrl: String(portraitUrl || player.avatar || '').trim(),
      format: ['round_robin', 'swiss', 'knockout'].includes(format) ? format : 'round_robin',
      awardedAt: awardedAt ? new Date(awardedAt) : new Date(),
      caption: String(caption || '').trim(),
    });

    const populated = await ChampionFrame.findById(frame._id)
      .populate('playerId', 'name chessUsername avatar title internalElo chessElo bio')
      .populate('tournamentId', 'name format startDate endDate')
      .lean();

    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

// Edit a Champion frame (Admin PIN required)
router.put('/:id', requireAdminPin, async (req, res, next) => {
  try {
    const frame = await ChampionFrame.findById(req.params.id);
    if (!frame) {
      return res.status(404).json({ error: 'Champion frame not found' });
    }

    const { seasonName, championName, portraitUrl, caption, awardedAt } = req.body || {};
    if (seasonName !== undefined) frame.seasonName = String(seasonName).trim();
    if (championName !== undefined) frame.championName = String(championName).trim();
    if (portraitUrl !== undefined) frame.portraitUrl = String(portraitUrl).trim();
    if (caption !== undefined) frame.caption = String(caption).trim();
    if (awardedAt !== undefined && awardedAt) frame.awardedAt = new Date(awardedAt);

    await frame.save();

    const populated = await ChampionFrame.findById(frame._id)
      .populate('playerId', 'name chessUsername avatar title internalElo chessElo bio')
      .populate('tournamentId', 'name format startDate endDate')
      .lean();

    res.json(populated);
  } catch (err) {
    next(err);
  }
});

// Delete a Champion frame (Admin PIN required)
router.delete('/:id', requireAdminPin, async (req, res, next) => {
  try {
    const frame = await ChampionFrame.findById(req.params.id);
    if (!frame) {
      return res.status(404).json({ error: 'Champion frame not found' });
    }
    await ChampionFrame.deleteOne({ _id: frame._id });
    res.json({ deleted: true, id: frame._id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
