function resolveApiBase(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '/api';
  const withoutTrailing = trimmed.replace(/\/+$/, '');
  if (!withoutTrailing) return '/api';
  if (/\/api$/i.test(withoutTrailing)) return withoutTrailing;
  return `${withoutTrailing}/api`;
}

const API_BASE = resolveApiBase(import.meta.env.VITE_API_URL);

let currentAdminPin = '';

export function setApiAdminPin(pin) {
  currentAdminPin = pin || '';
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (currentAdminPin) {
    headers['x-admin-pin'] = currentAdminPin;
  }

  const normalizedPath =
    `/${String(path || '').replace(/^\/+/, '')}`.replace(/^\/api(?=\/|$)/i, '') || '/';

  const response = await fetch(`${API_BASE}${normalizedPath}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text || 'Unexpected response from server' };
  }

  if (!response.ok) {
    const err = new Error(data?.error || `HTTP ${response.status}`);
    err.status = response.status;
    err.code = data?.code;
    throw err;
  }

  return data;
}

export const api = {
  // Admin
  verifyAdminPin: (pin) =>
    request('/admin/verify', { method: 'POST', body: JSON.stringify({ pin }) }),

  // Players
  getPlayers: () => request('/players'),
  getPlayer: (id) => request(`/players/${id}`),
  getPlayerProfile: (id) => request(`/players/${id}/profile`),
  getHeadToHead: () => request('/players/h2h'),
  createPlayer: (body) => request('/players', { method: 'POST', body: JSON.stringify(body) }),
  updatePlayer: (id, body) =>
    request(`/players/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deletePlayer: (id) => request(`/players/${id}`, { method: 'DELETE' }),
  syncPlayer: (id) => request(`/players/${id}/sync`, { method: 'POST' }),
  syncAllPlayers: () => request('/players/sync-all', { method: 'POST' }),

  // Chess.com API helpers
  lookupChessComPlayer: (username) =>
    request(`/chesscom/player/${encodeURIComponent(username)}`),
  fetchChessComGames: ({ white, black, year, month, includeSwapped = true }) => {
    const qs = new URLSearchParams({
      white,
      black,
      year: String(year),
      month: String(month),
      includeSwapped: String(includeSwapped),
    });
    return request(`/chesscom/games?${qs.toString()}`);
  },

  // Tournaments
  getTournaments: (status) =>
    request(status ? `/tournaments?status=${encodeURIComponent(status)}` : '/tournaments'),
  getTournament: (id) => request(`/tournaments/${id}`),
  createTournament: (body) =>
    request('/tournaments', { method: 'POST', body: JSON.stringify(body) }),
  pairNextSwissRound: (id) =>
    request(`/tournaments/${id}/next-round`, { method: 'POST' }),
  finishTournament: (id, body = {}) =>
    request(`/tournaments/${id}/finish`, { method: 'POST', body: JSON.stringify(body) }),
  deleteTournament: (id) => request(`/tournaments/${id}`, { method: 'DELETE' }),

  // Matches
  updateMatchSchedule: (matchId, scheduledAt) =>
    request(`/matches/${matchId}/schedule`, {
      method: 'PATCH',
      body: JSON.stringify({ scheduledAt }),
    }),
  updateSubGame: (matchId, subGameId, body) =>
    request(`/matches/${matchId}/subgames/${subGameId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  addTiebreakGame: (matchId, body) =>
    request(`/matches/${matchId}/tiebreak`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  removeTiebreakGame: (matchId, subGameId) =>
    request(`/matches/${matchId}/tiebreak/${subGameId}`, {
      method: 'DELETE',
    }),
  resetMatchHistory: (matchId) =>
    request(`/matches/${matchId}/history`, {
      method: 'DELETE',
    }),
  deleteMatch: (matchId) =>
    request(`/matches/${matchId}`, {
      method: 'DELETE',
    }),

  // Wall of Champions
  getChampions: () => request('/champions'),
  updateChampionFrame: (id, body) =>
    request(`/champions/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteChampionFrame: (id) => request(`/champions/${id}`, { method: 'DELETE' }),

  // Bulletin Board
  getBulletinPosts: () => request('/bulletin'),
  createBulletinPost: (body) =>
    request('/bulletin', { method: 'POST', body: JSON.stringify(body) }),
  updateBulletinPost: (id, body) =>
    request(`/bulletin/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteBulletinPost: (id) => request(`/bulletin/${id}`, { method: 'DELETE' }),
  addBulletinComment: (postId, body) =>
    request(`/bulletin/${postId}/comments`, { method: 'POST', body: JSON.stringify(body) }),
  deleteBulletinComment: (postId, commentId) =>
    request(`/bulletin/${postId}/comments/${commentId}`, { method: 'DELETE' }),
};
