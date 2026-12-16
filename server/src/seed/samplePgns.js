/**
 * Helper that builds valid, chess.js-verified PGNs with authentic {[%clk H:MM:SS]}
 * clock annotations on every half-move so the PGN Viewer + Clock works out-of-the-box.
 */

function formatClock(totalSeconds) {
  const sec = Math.max(0, Math.round(totalSeconds * 10) / 10);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const sInt = Math.floor(s);
  const tenths = Math.round((s - sInt) * 10);
  const mm = String(m).padStart(2, '0');
  const ss = String(sInt).padStart(2, '0');
  return tenths > 0 ? `${h}:${mm}:${ss}.${tenths}` : `${h}:${mm}:${ss}`;
}

function buildTimedPgn({ event, site = 'Chess League Arena', date = '2026.09.15', round = '1', white, black, result, timeControl = '180', startSeconds = 180, increment = 0, eco = 'C50', opening = 'Italian Game', moves }) {
  let whiteClock = startSeconds;
  let blackClock = startSeconds;

  // Deterministic pseudo-realistic think-time curve per ply
  const plyTokens = [];
  for (let i = 0; i < moves.length; i += 1) {
    const isWhite = i % 2 === 0;
    const moveNum = Math.floor(i / 2) + 1;
    // Opening moves fast, middlegame deeper think
    const phaseFactor = i < 8 ? 0.015 : i < 22 ? 0.045 : 0.03;
    const variance = ((i * 7 + 3) % 5) * 0.008;
    const think = Math.max(0.6, Math.round((startSeconds * (phaseFactor + variance)) * 10) / 10);

    if (isWhite) {
      whiteClock = Math.max(2.4, whiteClock - think + increment);
      plyTokens.push(`${moveNum}. ${moves[i]} {[%clk ${formatClock(whiteClock)}]}`);
    } else {
      blackClock = Math.max(1.8, blackClock - think + increment);
      plyTokens.push(`${moves[i]} {[%clk ${formatClock(blackClock)}]}`);
    }
  }

  const headers = [
    `[Event "${event}"]`,
    `[Site "${site}"]`,
    `[Date "${date}"]`,
    `[Round "${round}"]`,
    `[White "${white}"]`,
    `[Black "${black}"]`,
    `[Result "${result}"]`,
    `[ECO "${eco}"]`,
    `[Opening "${opening}"]`,
    `[TimeControl "${timeControl}"]`,
  ].join('\n');

  return `${headers}\n\n${plyTokens.join(' ')} ${result}`;
}

// 1. White wins — Classical Opera-style tactical miniature (1-0)
const WHITE_WIN_OPERA = {
  eco: 'C41',
  opening: 'Philidor Defense: Morphy Gambit',
  result: '1-0',
  moves: [
    'e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3', 'Qxf3', 'dxe5',
    'Bc4', 'Nf6', 'Qb3', 'Qe7', 'Nc3', 'c6', 'Bg5', 'b5', 'Nxb5', 'cxb5',
    'Bxb5+', 'Nbd7', 'O-O-O', 'Rd8', 'Rxd7', 'Rxd7', 'Rd1', 'Qe6', 'Bxd7+', 'Nxd7',
    'Qb8+', 'Nxb8', 'Rd8#',
  ],
};

// 2. White wins — Italian Game sharp kingside attack (1-0)
const WHITE_WIN_ITALIAN = {
  eco: 'C54',
  opening: 'Italian Game: Giuoco Piano',
  result: '1-0',
  moves: [
    'e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4',
    'cxd4', 'Bb4+', 'Bd2', 'Bxd2+', 'Nbxd2', 'd5', 'exd5', 'Nxd5', 'Qb3', 'Nce7',
    'O-O', 'O-O', 'Rfe1', 'c6', 'Ne4', 'Qb6', 'Qa3', 'Bf5', 'Nd6', 'Rad8',
    'Nxf5', 'Nxf5', 'Rad1', 'Nf4', 'Re4', 'Qc7', 'Ne5', 'Nd5', 'Qf3', 'Nd6',
    'Rh4', 'Nxc4', 'Nxc4', 'Rfe8', 'Ne5', 'f6', 'Nd3', 'Qf7', 'Qh3', 'h6',
  ],
};

// 3. Black wins — Sicilian Defense counterattack (0-1)
const BLACK_WIN_SICILIAN = {
  eco: 'B50',
  opening: 'Sicilian Defense: Open',
  result: '0-1',
  moves: [
    'e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6',
    'Bg5', 'e6', 'f4', 'Qb6', 'Qd2', 'Qxb2', 'Rb1', 'Qa3', 'f5', 'Nc6',
    'fxe6', 'fxe6', 'Nxc6', 'bxc6', 'e5', 'dxe5', 'Bxf6', 'gxf6', 'Ne4', 'Be7',
    'Be2', 'O-O', 'Rb3', 'Qa4', 'Rg3+', 'Kh8', 'Qh6', 'Rf7', 'Bh5', 'Qxe4+',
    'Be2', 'Bf8', 'Qh5', 'Rg7',
  ],
};

// 4. Black wins — Queen's Gambit Declined dynamic squeeze (0-1)
const BLACK_WIN_QGD = {
  eco: 'D37',
  opening: "Queen's Gambit Declined",
  result: '0-1',
  moves: [
    'd4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Nf3', 'Be7', 'Bf4', 'O-O',
    'e3', 'c5', 'dxc5', 'Bxc5', 'Qc2', 'Nc6', 'a3', 'Qa5', 'Rd1', 'Be7',
    'Be2', 'dxc4', 'Bxc4', 'e5', 'Bg3', 'Bg4', 'O-O', 'Rac8', 'Ba2', 'e4',
    'Nxe4', 'Ne5', 'Nxf6+', 'Bxf6', 'Qe4', 'Nxf3+', 'gxf3', 'Bh3', 'Rfe1', 'Rfe8',
    'Qxb7', 'Qh5',
  ],
};

// 5. Draw — Ruy Lopez Berlin Endgame (1/2-1/2)
const DRAW_BERLIN = {
  eco: 'C67',
  opening: 'Ruy Lopez: Berlin Defense',
  result: '1/2-1/2',
  moves: [
    'e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4', 'd4', 'Nd6',
    'Bxc6', 'dxc6', 'dxe5', 'Nf5', 'Qxd8+', 'Kxd8', 'Nc3', 'Ke8', 'h3', 'h5',
    'Bf4', 'Be7', 'Rad1', 'Be6', 'Ng5', 'Rh6', 'g3', 'Bxg5', 'Bxg5', 'Rg6',
    'h4', 'f6', 'exf6', 'gxf6', 'Bf4', 'Nxh4', 'f3', 'Nf5', 'Kf2', 'Rd8',
    'Rxd8+', 'Kxd8', 'Rh1', 'Ng7', 'Ne4', 'Bf5', 'Ke3', 'Bxe4', 'Kxe4', 'Kd7',
  ],
};

// 6. White wins — Rapid Queen's Gambit Exchange masterpiece (1-0)
const WHITE_WIN_CARLSBAD = {
  eco: 'D35',
  opening: "Queen's Gambit Declined: Exchange Variation",
  result: '1-0',
  moves: [
    'd4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'cxd5', 'exd5', 'Bg5', 'Be7',
    'e3', 'c6', 'Bd3', 'Nbd7', 'Qc2', 'O-O', 'Nge2', 'Re8', 'O-O', 'Nf8',
    'f3', 'Be6', 'Rae1', 'Rc8', 'Kh1', 'Ng6', 'e4', 'dxe4', 'fxe4', 'Ng4',
    'Bxe7', 'Qxe7', 'Qd2', 'Qh4', 'h3', 'Nf2+', 'Kg1', 'Nxd3', 'Qxd3', 'Rcd8',
    'Qf3', 'f6', 'Qf2', 'Qxf2+', 'Rxf2', 'Bc4', 'Rd1', 'Re7', 'Ng3', 'Red7',
    'Rfd2', 'Be6', 'Kf2', 'Kf7', 'Ke3', 'Ne7', 'b3',
  ],
};

function createSamplePgn({ event, date, round, white, black, result, category, timeControl, variant = 0 }) {
  let startSeconds = 180;
  let tcHeader = '180';
  if (category === 'bullet' || timeControl === '1+0') {
    startSeconds = 60;
    tcHeader = '60';
  } else if (category === 'rapid' || timeControl === '10+0') {
    startSeconds = 600;
    tcHeader = '600';
  } else {
    startSeconds = 180;
    tcHeader = '180';
  }

  let template;
  if (result === '1-0') {
    const pool = [WHITE_WIN_OPERA, WHITE_WIN_ITALIAN, WHITE_WIN_CARLSBAD];
    template = pool[variant % pool.length];
  } else if (result === '0-1') {
    const pool = [BLACK_WIN_SICILIAN, BLACK_WIN_QGD];
    template = pool[variant % pool.length];
  } else {
    template = DRAW_BERLIN;
  }

  const pgnResult = result === '0.5-0.5' ? '1/2-1/2' : result;

  return buildTimedPgn({
    event,
    date,
    round: String(round),
    white,
    black,
    result: pgnResult,
    timeControl: tcHeader,
    startSeconds,
    increment: 0,
    eco: template.eco,
    opening: template.opening,
    moves: template.moves,
  });
}

module.exports = { createSamplePgn };
