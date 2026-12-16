import { Chess } from 'chess.js';

/**
 * Parses a clock string like "0:09:42.3" or "0:03:00" or "02:45" into seconds.
 */
export function parseClockToSeconds(clockStr) {
  if (!clockStr) return null;
  const cleaned = String(clockStr).trim();
  const parts = cleaned.split(':').map(Number);
  if (parts.some((p) => Number.isNaN(p))) return null;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0];
}

/**
 * Formats seconds nicely for digital chess clock display (MM:SS or H:MM:SS or MM:SS.d under 20s).
 */
export function formatSecondsDisplay(sec) {
  if (sec === null || sec === undefined || Number.isNaN(sec)) return '--:--';
  const clamped = Math.max(0, sec);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  const sInt = Math.floor(s);
  const tenths = Math.floor((s - sInt) * 10 + 1e-6);

  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(sInt).padStart(2, '0')}`;
  }
  if (clamped < 20 && tenths > 0) {
    return `${String(m).padStart(2, '0')}:${String(sInt).padStart(2, '0')}.${tenths}`;
  }
  return `${String(m).padStart(2, '0')}:${String(sInt).padStart(2, '0')}`;
}

/**
 * Parses PGN TimeControl header (e.g. "600", "180+2", "60+0", "10+0") into starting seconds.
 */
function parseTimeControlInitialSeconds(tcHeader) {
  if (!tcHeader) return null;
  const raw = String(tcHeader).trim();
  if (!raw || raw === '-' || raw === '?') return null;
  const basePart = raw.split('+')[0];
  const baseNum = Number(basePart);
  if (Number.isNaN(baseNum) || baseNum <= 0) return null;
  // Standard PGN uses seconds (e.g. 60, 180, 600); handle club shorthand like "10+0" if <= 30
  if (raw.includes('+') && baseNum <= 30) {
    return baseNum * 60;
  }
  return baseNum;
}

/**
 * Extracts per-ply {[%clk ...]} tags sequentially from PGN move text
 * (stripping headers and RAV parenthesized variations first).
 */
function extractPlyClocksFromMoveText(pgn) {
  // Remove header lines [...]
  const moveSection = pgn.replace(/^\s*\[[^\]]*\]\s*$/gm, ' ');

  // Remove parenthesized RAV variations cleanly (handling nesting)
  let stripped = '';
  let parenDepth = 0;
  let inBrace = false;
  for (let i = 0; i < moveSection.length; i += 1) {
    const ch = moveSection[i];
    if (ch === '{') inBrace = true;
    else if (ch === '}') inBrace = false;

    if (!inBrace) {
      if (ch === '(') {
        parenDepth += 1;
        continue;
      }
      if (ch === ')') {
        parenDepth = Math.max(0, parenDepth - 1);
        continue;
      }
    }
    if (parenDepth === 0) stripped += ch;
  }

  // Tokenize into SAN moves and brace comments in order
  const tokenRegex = /\{([^}]*)\}|([^\s{}]+)/g;
  const plyClocks = [];
  let match;

  while ((match = tokenRegex.exec(stripped)) !== null) {
    const braceContent = match[1];
    const word = match[2];

    if (braceContent !== undefined) {
      const clkMatch = braceContent.match(/\[%clk\s+([0-9:.]+)\]/i);
      if (clkMatch && plyClocks.length > 0) {
        plyClocks[plyClocks.length - 1] = clkMatch[1];
      }
    } else if (word) {
      // Skip move numbers ("1.", "12...", "1..."), NAGs ("$1"), and result tokens
      if (
        /^\d+\.+$/.test(word) ||
        /^\$\d+$/.test(word) ||
        word === '1-0' ||
        word === '0-1' ||
        word === '1/2-1/2' ||
        word === '*'
      ) {
        continue;
      }
      // Handle compact notation like "1.e4" or "12...Nf6"
      const cleanedWord = word.replace(/^\d+\.+/, '');
      if (cleanedWord) {
        plyClocks.push(null);
      }
    }
  }

  return plyClocks;
}

/**
 * Parses a PGN string into interactive positions + synchronized White/Black clocks at every ply.
 */
export function parsePgnWithClocks(pgnText, fallbackTimeControl = '') {
  if (!pgnText || !pgnText.trim()) {
    return { valid: false, error: 'Empty PGN', headers: {}, positions: [], hasClockData: false };
  }

  const chess = new Chess();
  try {
    chess.loadPgn(pgnText);
  } catch (err) {
    return {
      valid: false,
      error: err.message || 'Invalid PGN format',
      headers: {},
      positions: [],
      hasClockData: false,
    };
  }

  const headers = chess.header();
  const verboseMoves = chess.history({ verbose: true });
  const rawClocks = extractPlyClocksFromMoveText(pgnText);

  const hasClockData = rawClocks.some((c) => c !== null);

  let initialSeconds =
    parseTimeControlInitialSeconds(headers.TimeControl) ??
    parseTimeControlInitialSeconds(fallbackTimeControl);

  if (initialSeconds === null && hasClockData) {
    const firstValidSec = rawClocks
      .map(parseClockToSeconds)
      .find((s) => s !== null);
    if (firstValidSec !== null) {
      // Round up to common preset if close
      if (firstValidSec <= 65) initialSeconds = 60;
      else if (firstValidSec <= 185) initialSeconds = 180;
      else if (firstValidSec <= 305) initialSeconds = 300;
      else if (firstValidSec <= 605) initialSeconds = 600;
      else initialSeconds = Math.ceil(firstValidSec / 60) * 60;
    }
  }

  // Replay from initial FEN (supports custom FEN header too)
  const replay = new Chess(headers.FEN || undefined);
  let whiteSec = initialSeconds;
  let blackSec = initialSeconds;

  const positions = [
    {
      ply: 0,
      moveNumber: 0,
      color: null,
      san: null,
      from: null,
      to: null,
      fen: replay.fen(),
      whiteSeconds: whiteSec,
      blackSeconds: blackSec,
      whiteClock: formatSecondsDisplay(whiteSec),
      blackClock: formatSecondsDisplay(blackSec),
      moveClockText: null,
      activeTurn: replay.turn(), // 'w' or 'b'
    },
  ];

  verboseMoves.forEach((mv, idx) => {
    replay.move(mv);
    const clkStr = rawClocks[idx] || null;
    const clkSec = parseClockToSeconds(clkStr);

    if (clkSec !== null) {
      if (mv.color === 'w') whiteSec = clkSec;
      else blackSec = clkSec;
    }

    positions.push({
      ply: idx + 1,
      moveNumber: Math.floor(idx / 2) + 1,
      color: mv.color,
      san: mv.san,
      from: mv.from,
      to: mv.to,
      fen: replay.fen(),
      whiteSeconds: whiteSec,
      blackSeconds: blackSec,
      whiteClock: formatSecondsDisplay(whiteSec),
      blackClock: formatSecondsDisplay(blackSec),
      moveClockText: clkStr ? formatSecondsDisplay(clkSec) : null,
      activeTurn: replay.turn(),
    });
  });

  return {
    valid: true,
    headers,
    positions,
    hasClockData,
    initialSeconds,
  };
}
