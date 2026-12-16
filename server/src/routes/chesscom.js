const express = require('express');
const { fetchPlayerFromChessCom, fetchGamesBetweenPlayers } = require('../services/chessComService');

const router = express.Router();

// Lookup a Chess.com player's profile + Elo stats
router.get('/player/:username', async (req, res, next) => {
  try {
    const data = await fetchPlayerFromChessCom(req.params.username);
    res.json(data);
  } catch (err) {
    if (err.status === 404) {
      return res.status(404).json({ error: 'Chess.com player not found' });
    }
    next(err);
  }
});

// Fetch games played between whiteUsername and blackUsername for YYYY/MM
router.get('/games', async (req, res, next) => {
  try {
    const { white, black, year, month, includeSwapped = 'true' } = req.query;
    if (!white || !black) {
      return res.status(400).json({ error: 'white and black query parameters are required' });
    }

    const games = await fetchGamesBetweenPlayers({
      whiteUsername: white,
      blackUsername: black,
      year: year ? Number(year) : undefined,
      month: month ? Number(month) : undefined,
      includeSwapped: includeSwapped !== 'false',
    });

    res.json({ games });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
