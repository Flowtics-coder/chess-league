const Player = require('../models/Player');

const USER_AGENT = 'ChessLeagueApp/1.0 (https://github.com/chess-league; contact: admin@chessleague.local)';
const DEFAULT_BATCH_SIZE = 3;

async function fetchJson(url, timeoutMs = 10000) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (response.status === 404) {
    const err = new Error('NOT_FOUND');
    err.status = 404;
    throw err;
  }

  if (!response.ok) {
    const err = new Error(`Chess.com API returned HTTP ${response.status}`);
    err.status = response.status;
    throw err;
  }

  return response.json();
}

function extractCountryCode(countryUrl) {
  if (!countryUrl || typeof countryUrl !== 'string') return '';
  const parts = countryUrl.split('/').filter(Boolean);
  return parts[parts.length - 1] || '';
}

/**
 * Full lookup used ONLY when Admin explicitly clicks "Tra cứu Chess.com" in Add/Edit Player form.
 */
async function fetchPlayerFromChessCom(username) {
  const cleanUsername = String(username || '').trim().toLowerCase();
  if (!cleanUsername) {
    throw new Error('Chess.com username is required');
  }

  const profileUrl = `https://api.chess.com/pub/player/${encodeURIComponent(cleanUsername)}`;
  const statsUrl = `https://api.chess.com/pub/player/${encodeURIComponent(cleanUsername)}/stats`;

  const [profile, stats] = await Promise.all([
    fetchJson(profileUrl),
    fetchJson(statsUrl).catch(() => ({})),
  ]);

  return {
    chessUsername: (profile.username || cleanUsername).toLowerCase(),
    name: profile.name || profile.username || cleanUsername,
    avatar: profile.avatar || '',
    profileUrl: profile.url || `https://www.chess.com/member/${cleanUsername}`,
    title: profile.title || '',
    country: extractCountryCode(profile.country),
    chessElo: {
      rapid: stats?.chess_rapid?.last?.rating ?? null,
      blitz: stats?.chess_blitz?.last?.rating ?? null,
      bullet: stats?.chess_bullet?.last?.rating ?? null,
    },
    lastSyncedAt: new Date(),
  };
}

/**
 * Fetches ONLY Elo ratings (rapid, blitz, bullet) from Chess.com /stats endpoint.
 * Never fetches or touches avatar, name, or bio.
 */
async function fetchPlayerStatsFromChessCom(username) {
  const cleanUsername = String(username || '').trim().toLowerCase();
  if (!cleanUsername) {
    throw new Error('Chess.com username is required');
  }

  const statsUrl = `https://api.chess.com/pub/player/${encodeURIComponent(cleanUsername)}/stats`;
  const stats = await fetchJson(statsUrl, 8000);

  return {
    rapid: stats?.chess_rapid?.last?.rating ?? null,
    blitz: stats?.chess_blitz?.last?.rating ?? null,
    bullet: stats?.chess_bullet?.last?.rating ?? null,
  };
}

/**
 * Automatically refreshes Chess.com Elo ratings for players whose lastSyncedAt is missing
 * or older than maxAgeMinutes (default 15 minutes; pass 0 to force sync).
 *
 * - Strictly updates ONLY `chessElo` (rapid, blitz, bullet) and `lastSyncedAt`.
 * - NEVER overwrites `avatar`, `name`, `bio`, `title`, `country`, or `profileUrl`.
 * - Runs in small concurrent batches (max 3 parallel requests) wrapped safely in try/catch
 *   so slow/failed Chess.com calls never break the page or lose existing DB data.
 */
async function autoSyncStalePlayers(players, maxAgeMinutes = 15, options = {}) {
  const list = Array.isArray(players) ? players : players ? [players] : [];
  if (list.length === 0) return { synced: 0, skipped: 0, failed: 0 };

  const batchSize = Math.max(1, Math.min(3, Number(options.batchSize) || DEFAULT_BATCH_SIZE));
  const statsFetcher = options.fetchStats || fetchPlayerStatsFromChessCom;
  const nowMs = Date.now();
  const maxAgeMs = Math.max(0, Number(maxAgeMinutes) || 0) * 60 * 1000;

  const stalePlayers = list.filter((p) => {
    if (!p || !p.chessUsername || !String(p.chessUsername).trim()) return false;
    if (maxAgeMs === 0) return true;
    if (!p.lastSyncedAt) return true;
    const lastMs = new Date(p.lastSyncedAt).getTime();
    if (Number.isNaN(lastMs)) return true;
    return nowMs - lastMs >= maxAgeMs;
  });

  const summary = {
    synced: 0,
    skipped: list.length - stalePlayers.length,
    failed: 0,
  };

  if (stalePlayers.length === 0) return summary;

  for (let i = 0; i < stalePlayers.length; i += batchSize) {
    const batch = stalePlayers.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (player) => {
        try {
          const freshRatings = await statsFetcher(player.chessUsername);
          const syncedAt = new Date();

          // Update strictly chessElo and lastSyncedAt in MongoDB — NEVER avatar/name/bio
          await Player.updateOne(
            { _id: player._id },
            {
              $set: {
                chessElo: freshRatings,
                lastSyncedAt: syncedAt,
              },
            }
          );

          // Mutate in-memory doc/lean object so callers return fresh data immediately
          player.chessElo = freshRatings;
          player.lastSyncedAt = syncedAt;
          summary.synced += 1;
        } catch (err) {
          summary.failed += 1;
          console.warn(
            `[ChessCom AutoSync] Skipped "${player.chessUsername}": ${err.message}`
          );
        }
      })
    );
  }

  return summary;
}

const DRAW_RESULTS = new Set([
  'agreed',
  'stalemate',
  'repetition',
  'insufficient',
  '50move',
  'timevsinsufficient',
]);

function normalizeChessComResult(whiteRes, blackRes) {
  if (whiteRes === 'win') return '1-0';
  if (blackRes === 'win') return '0-1';
  if (DRAW_RESULTS.has(whiteRes) || DRAW_RESULTS.has(blackRes)) return '0.5-0.5';
  return null;
}

function formatTimeControl(tc) {
  if (!tc) return '';
  const raw = String(tc);
  if (raw.includes('/')) return raw;
  const [baseStr, incStr] = raw.split('+');
  const baseSec = parseInt(baseStr, 10);
  const incSec = incStr ? parseInt(incStr, 10) : 0;
  if (Number.isNaN(baseSec)) return raw;
  const mins = baseSec >= 60 ? Math.floor(baseSec / 60) : baseSec;
  if (baseSec < 60) {
    return `${baseSec}s+${incSec}`;
  }
  return `${mins}+${incSec}`;
}

async function fetchGamesBetweenPlayers({ whiteUsername, blackUsername, year, month, includeSwapped = true }) {
  const whiteClean = String(whiteUsername || '').trim().toLowerCase();
  const blackClean = String(blackUsername || '').trim().toLowerCase();

  if (!whiteClean || !blackClean) {
    throw new Error('Both whiteUsername and blackUsername are required');
  }

  const now = new Date();
  const targetYear = Number(year) || now.getFullYear();
  const targetMonth = Number(month) || now.getMonth() + 1;
  const monthPadded = String(targetMonth).padStart(2, '0');

  const url = `https://api.chess.com/pub/player/${encodeURIComponent(whiteClean)}/games/${targetYear}/${monthPadded}`;

  let data;
  try {
    data = await fetchJson(url, 12000);
  } catch (err) {
    if (err.status === 404) {
      return [];
    }
    throw err;
  }

  const games = Array.isArray(data.games) ? data.games : [];

  const matched = [];
  for (const game of games) {
    const gw = String(game?.white?.username || '').toLowerCase();
    const gb = String(game?.black?.username || '').toLowerCase();

    const exactMatch = gw === whiteClean && gb === blackClean;
    const swappedMatch = gw === blackClean && gb === whiteClean;

    if (!exactMatch && !(includeSwapped && swappedMatch)) {
      continue;
    }

    const normalizedResult = normalizeChessComResult(game?.white?.result, game?.black?.result);

    matched.push({
      url: game.url || '',
      pgn: game.pgn || '',
      timeClass: game.time_class || '',
      timeControlRaw: game.time_control || '',
      timeControl: formatTimeControl(game.time_control),
      endTime: game.end_time ? new Date(game.end_time * 1000).toISOString() : null,
      white: {
        username: game?.white?.username || '',
        rating: game?.white?.rating ?? null,
        result: game?.white?.result || '',
      },
      black: {
        username: game?.black?.username || '',
        rating: game?.black?.rating ?? null,
        result: game?.black?.result || '',
      },
      normalizedResult,
      colorsSwapped: swappedMatch,
    });
  }

  // Sort exact color matches first, then newest first
  matched.sort((a, b) => {
    if (a.colorsSwapped !== b.colorsSwapped) return a.colorsSwapped ? 1 : -1;
    return new Date(b.endTime || 0) - new Date(a.endTime || 0);
  });

  return matched;
}

module.exports = {
  fetchPlayerFromChessCom,
  fetchPlayerStatsFromChessCom,
  autoSyncStalePlayers,
  fetchGamesBetweenPlayers,
  formatTimeControl,
  normalizeChessComResult,
};
