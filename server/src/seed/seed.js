require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const Player = require('../models/Player');
const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const ChampionFrame = require('../models/ChampionFrame');
const BulletinPost = require('../models/BulletinPost');
const { fetchPlayerFromChessCom } = require('../services/chessComService');
const { generateRoundRobinMatches, generateKnockoutBracket, reconcileMatchAndBracket } = require('../services/pairingService');
const { computeStandings } = require('../services/standingsService');
const { recalculateAllInternalElos } = require('../services/eloService');
const { createSamplePgn } = require('./samplePgns');

const SEED_PLAYERS = [
  {
    name: 'Magnus Carlsen',
    chessUsername: 'magnuscarlsen',
    title: 'GM',
    country: 'NO',
    bio: '5-time World Chess Champion and perennial top seed of the club league. Known for relentless endgame technique across Bullet, Blitz, and Rapid.',
    fallbackAvatar: 'https://images.chesscomfiles.com/uploads/v1/user/3889224.121e2094.200x200o.361c2f8a59c2.jpg',
    fallbackElo: { rapid: 2925, blitz: 3310, bullet: 3250 },
    baseInternalElo: 1200,
  },
  {
    name: 'Hikaru Nakamura',
    chessUsername: 'hikaru',
    title: 'GM',
    country: 'US',
    bio: 'Speed chess specialist and five-time U.S. Champion. Lethal in 1+0 Bullet and 3+0 Blitz scrambles.',
    fallbackAvatar: 'https://images.chesscomfiles.com/uploads/v1/user/15448422.88c010c1.200x200o.3c5619f5441e.png',
    fallbackElo: { rapid: 2790, blitz: 3305, bullet: 3320 },
    baseInternalElo: 1200,
  },
  {
    name: 'Fabiano Caruana',
    chessUsername: 'fabianocaruana',
    title: 'GM',
    country: 'US',
    bio: 'Classical powerhouse with razor-sharp opening preparation and rock-solid Rapid accuracy.',
    fallbackAvatar: 'https://images.chesscomfiles.com/uploads/v1/user/11177810.90377e45.200x200o.1f8e7d6c.jpg',
    fallbackElo: { rapid: 2815, blitz: 3140, bullet: 3040 },
    baseInternalElo: 1200,
  },
  {
    name: 'Alireza Firouzja',
    chessUsername: 'firouzja2003',
    title: 'GM',
    country: 'FR',
    bio: 'Dynamic attacking prodigy who thrives in tactical chaos and high-stakes knockout matches.',
    fallbackAvatar: 'https://images.chesscomfiles.com/uploads/v1/user/19918082.8b7c6e4d.200x200o.a1b2c3d4.jpg',
    fallbackElo: { rapid: 2765, blitz: 3210, bullet: 3260 },
    baseInternalElo: 1200,
  },
  {
    name: 'Daniel Naroditsky',
    chessUsername: 'danielnaroditsky',
    title: 'GM',
    country: 'US',
    bio: 'Master educator, commentator, and hyper-bullet virtuoso with deep positional understanding.',
    fallbackAvatar: 'https://images.chesscomfiles.com/uploads/v1/user/1715324.4a5b6c7d.200x200o.9e8f7a6b.jpg',
    fallbackElo: { rapid: 2720, blitz: 3165, bullet: 3215 },
    baseInternalElo: 1200,
  },
  {
    name: 'Levy Rozman',
    chessUsername: 'gothamchess',
    title: 'IM',
    country: 'US',
    bio: 'International Master, club ambassador, and master of chaotic gambits — always ready to sacrifice THE ROOK!',
    fallbackAvatar: 'https://images.chesscomfiles.com/uploads/v1/user/33945736.a027285c.200x200o.8a3f9f5d.jpeg',
    fallbackElo: { rapid: 2430, blitz: 2670, bullet: 2640 },
    baseInternalElo: 1200,
  },
];

// Desired Season 1 match outcomes (6 games per match) indexed by "usernameA:usernameB"
// Crafted so Magnus finishes 1st (4.5), Hikaru 2nd (4.0), Fabiano & Alireza tie at 2.5 (DE/SB tiebreak!),
// Daniel 5th (1.5), Levy 6th (0.0 -> wait let's give Levy a thrilling draw or win vs Daniel so everyone scores!).
// Let's craft realistic scores:
// magnuscarlsen: beats hikaru (4-2), beats fabi (4.5-1.5), beats alireza (4-2), beats danya (5-1), beats levy (5.5-0.5) => 5.0 pts (5-0-0)
// hikaru: loses magnus (2-4), beats fabi (3.5-2.5), beats alireza (4-2), beats danya (4.5-1.5), beats levy (5-1) => 4.0 pts (4-0-1)
// fabianocaruana: loses magnus (1.5-4.5), loses hikaru (2.5-3.5), beats alireza (4-2), draws danya (3-3), beats levy (4.5-1.5) => 2.5 pts (2-1-2)
// firouzja2003: loses magnus (2-4), loses hikaru (2-4), loses fabi (2-4), beats danya (4-2), beats levy (4.5-1.5) => 2.0 pts (2-0-3)
// Wait: let's make Fabiano and Alireza TIE on 2.5 pts so FIDE Direct Encounter & SB tie-breaks are demonstrated live!
// fabianocaruana: draws danya (3-3), beats alireza (3.5-2.5), beats levy (4.5-1.5), loses magnus (1.5-4.5), loses hikaru (2.5-3.5) => 2.5 pts
// firouzja2003: draws hikaru (3-3), loses fabi (2.5-3.5), beats danya (4-2), beats levy (4.5-1.5), loses magnus (2-4) => 2.5 pts!
// Then:
//   Magnus: 5.0 pts (5-0-0) -> 1st
//   Hikaru: 3.5 pts (3-1-1) -> 2nd
//   Fabiano: 2.5 pts (2-1-2) -> 3rd (beats Alireza on Direct Encounter 1 - 0!)
//   Alireza: 2.5 pts (2-1-2) -> 4th (higher SB because of draw vs Hikaru, but Fabiano wins DE!)
//   Daniel: 1.5 pts (1-1-3) -> 5th (beats Levy 4-2, draws Fabiano 3-3)
//   Levy: 0.0 pts -> wait let's let Levy draw Daniel (3-3) so Levy scores 0.5 pts and Daniel gets 1.0 pt!
// Let's verify:
//   Magnus: 5.0 (W hikaru, W fabi, W alireza, W danya, W levy)
//   Hikaru: 3.5 (L magnus, W fabi, D alireza, W danya, W levy)
//   Fabiano: 2.5 (L magnus, L hikaru, W alireza, D danya, W levy)
//   Alireza: 2.5 (L magnus, D hikaru, L fabi, W danya, W levy)
//   Daniel: 1.0 (L magnus, L hikaru, D fabi, L alireza, D levy)
//   Levy: 0.5 (L magnus, L hikaru, L fabi, L alireza, D danya)
// Total match points = 5 + 3.5 + 2.5 + 2.5 + 1 + 0.5 = 15.0 (exact match for 15 matches!).

const SEASON1_SCORES = {
  'magnuscarlsen|hikaru': [1, 0, 1, 0.5, 1, 0.5], // 4.0 - 2.0 (Magnus wins)
  'magnuscarlsen|fabianocaruana': [1, 0.5, 1, 0.5, 1, 0.5], // 4.5 - 1.5
  'magnuscarlsen|firouzja2003': [1, 0, 1, 1, 0.5, 0.5], // 4.0 - 2.0
  'magnuscarlsen|danielnaroditsky': [1, 1, 1, 0.5, 1, 0.5], // 5.0 - 1.0
  'magnuscarlsen|gothamchess': [1, 1, 1, 1, 1, 0.5], // 5.5 - 0.5
  'hikaru|fabianocaruana': [1, 0.5, 1, 0, 0.5, 0.5], // 3.5 - 2.5
  'hikaru|firouzja2003': [1, 0, 0.5, 0.5, 0, 1], // 3.0 - 3.0 (Draw!)
  'hikaru|danielnaroditsky': [1, 1, 0.5, 1, 0.5, 0.5], // 4.5 - 1.5
  'hikaru|gothamchess': [1, 1, 1, 0.5, 1, 0.5], // 5.0 - 1.0
  'fabianocaruana|firouzja2003': [0, 0.5, 1, 0.5, 1, 0.5], // 3.5 - 2.5 (Fabi wins DE!)
  'fabianocaruana|danielnaroditsky': [0.5, 0.5, 0, 1, 1, 0], // 3.0 - 3.0 (Draw!)
  'fabianocaruana|gothamchess': [1, 0.5, 1, 0.5, 1, 0.5], // 4.5 - 1.5
  'firouzja2003|danielnaroditsky': [1, 0.5, 1, 0, 1, 0.5], // 4.0 - 2.0
  'firouzja2003|gothamchess': [1, 1, 1, 0.5, 0.5, 0.5], // 4.5 - 1.5
  'danielnaroditsky|gothamchess': [1, 0, 0.5, 0.5, 1, 0], // 3.0 - 3.0 (Draw!)
};

function getSubGameResultForFirstPlayer(firstUsername, secondUsername, subGame, firstScore) {
  // subGame has whitePlayer & blackPlayer (ObjectIds); we know who firstUsername is
  const isFirstWhite = subGame._whiteUsername === firstUsername;
  if (firstScore === 0.5) return '0.5-0.5';
  if (firstScore === 1) return isFirstWhite ? '1-0' : '0-1';
  return isFirstWhite ? '0-1' : '1-0';
}

async function seedDatabase({ disconnect = true, skipChessComFetch = false } = {}) {
  if (mongoose.connection.readyState === 0) {
    await connectDB();
  }

  console.log('[Seed] Clearing existing database collections...');
  await Promise.all([
    Player.deleteMany({}),
    Tournament.deleteMany({}),
    Match.deleteMany({}),
    ChampionFrame.deleteMany({}),
    BulletinPost.deleteMany({}),
  ]);

  console.log('[Seed] Creating 6 club players (syncing live profiles from Chess.com)...');
  const createdPlayers = [];
  for (const sp of SEED_PLAYERS) {
    let fetched = null;
    if (!skipChessComFetch) {
      try {
        fetched = await fetchPlayerFromChessCom(sp.chessUsername);
        console.log(`  ✓ Synced ${sp.chessUsername} (Rapid: ${fetched.chessElo.rapid ?? '-'}, Blitz: ${fetched.chessElo.blitz ?? '-'}, Bullet: ${fetched.chessElo.bullet ?? '-'})`);
      } catch (err) {
        console.log(`  ! Chess.com API unavailable for ${sp.chessUsername} (${err.message}) — using fallback data`);
      }
    }

    const doc = await Player.create({
      name: sp.name,
      chessUsername: sp.chessUsername,
      avatar: fetched?.avatar || sp.fallbackAvatar,
      profileUrl: fetched?.profileUrl || `https://www.chess.com/member/${sp.chessUsername}`,
      title: fetched?.title || sp.title,
      country: fetched?.country || sp.country,
      bio: sp.bio,
      chessElo: {
        rapid: fetched?.chessElo?.rapid ?? sp.fallbackElo.rapid,
        blitz: fetched?.chessElo?.blitz ?? sp.fallbackElo.blitz,
        bullet: fetched?.chessElo?.bullet ?? sp.fallbackElo.bullet,
      },
      baseInternalElo: sp.baseInternalElo,
      internalElo: sp.baseInternalElo,
      lastSyncedAt: fetched ? new Date() : null,
    });
    createdPlayers.push(doc);
  }

  const playerById = new Map(createdPlayers.map((p) => [String(p._id), p]));

  const seriesConfig = [
    { stageName: 'Bullet', category: 'bullet', timeControl: '1+0', gamesCount: 2 },
    { stageName: 'Blitz', category: 'blitz', timeControl: '3+0', gamesCount: 2 },
    { stageName: 'Rapid', category: 'rapid', timeControl: '10+0', gamesCount: 2 },
  ];

  // =========================================================================
  // SEASON 1: Completed Round Robin (6 games/match: 2x1+0, 2x3+0, 2x10+0)
  // =========================================================================
  console.log('[Seed] Building Season 1 (Completed Round Robin)...');
  const s1Start = new Date('2026-09-01T13:00:00Z');
  const s1End = new Date('2026-09-25T18:00:00Z');

  const s1Players = createdPlayers.map((p, idx) => ({ player: p._id, seed: idx + 1 }));
  const season1 = await Tournament.create({
    name: 'Season 1: Grand Opening Cup',
    description: 'Inaugural 6-player Round Robin multi-format series: 2 Bullet (1+0) + 2 Blitz (3+0) + 2 Rapid (10+0) per match.',
    format: 'round_robin',
    status: 'ongoing',
    legs: 1,
    totalRounds: 5,
    currentRound: 5,
    seedingBasis: 'rapid',
    players: s1Players,
    seriesConfig,
    startDate: s1Start,
  });

  const rrGen = generateRoundRobinMatches(season1, s1Players);
  const s1MatchDocs = await Match.insertMany(rrGen.matches);

  let pgnVariant = 0;
  for (const match of s1MatchDocs) {
    const pA = playerById.get(String(match.playerA));
    const pB = playerById.get(String(match.playerB));
    if (!pA || !pB) continue;

    // Schedule each round 4 days apart
    const matchDate = new Date(s1Start.getTime() + (match.round - 1) * 4 * 24 * 3600 * 1000);
    match.scheduledAt = matchDate;

    const keyForward = `${pA.chessUsername}|${pB.chessUsername}`;
    const keyReverse = `${pB.chessUsername}|${pA.chessUsername}`;
    const scorePattern = SEASON1_SCORES[keyForward] || SEASON1_SCORES[keyReverse];
    const firstUsername = SEASON1_SCORES[keyForward] ? pA.chessUsername : pB.chessUsername;
    const secondUsername = firstUsername === pA.chessUsername ? pB.chessUsername : pA.chessUsername;

    match.subGames.forEach((sg, idx) => {
      const wPlayer = playerById.get(String(sg.whitePlayer));
      const bPlayer = playerById.get(String(sg.blackPlayer));
      const firstScore = scorePattern ? scorePattern[idx] : 0.5;
      const result = getSubGameResultForFirstPlayer(
        firstUsername,
        secondUsername,
        { _whiteUsername: wPlayer.chessUsername },
        firstScore
      );

      sg.result = result;
      sg.playedAt = new Date(matchDate.getTime() + (idx + 1) * 15 * 60 * 1000);

      // Attach rich PGNs with {[%clk]} tags to at least 3 games per match (1 Bullet, 1 Blitz, 1 Rapid)
      if (idx === 0 || idx === 2 || idx === 4 || (match.round === 1 && idx === 5)) {
        sg.pgn = createSamplePgn({
          event: `${season1.name} - ${sg.stageName} (${sg.timeControl})`,
          date: matchDate.toISOString().slice(0, 10).replace(/-/g, '.'),
          round: `${match.round}.${sg.gameNumber}`,
          white: wPlayer.name,
          black: bPlayer.name,
          result,
          category: sg.category,
          timeControl: sg.timeControl,
          variant: pgnVariant,
        });
        pgnVariant += 1;
      }
    });

    await reconcileMatchAndBracket(match, season1);
  }

  // Finalize Season 1 Podium & Wall of Champions
  const populatedS1 = await Tournament.findById(season1._id).populate('players.player').lean();
  const s1FinalMatches = await Match.find({ tournamentId: season1._id }).lean();
  const s1Standings = computeStandings(populatedS1, s1FinalMatches);

  const toPodium = (row) =>
    row
      ? {
          player: row.playerId,
          matchPoints: row.matchPoints,
          tiebreakLabel: row.primaryTiebreakLabel,
          tiebreakValue: row.primaryTiebreakValue,
          gamePoints: row.gamePoints,
          wins: row.wins,
          draws: row.draws,
          losses: row.losses,
        }
      : null;

  season1.status = 'completed';
  season1.endDate = s1End;
  season1.podium = {
    first: toPodium(s1Standings[0]),
    second: toPodium(s1Standings[1]),
    third: toPodium(s1Standings[2]),
  };
  await season1.save();

  const champ1 = playerById.get(s1Standings[0].playerId);
  await ChampionFrame.create({
    tournamentId: season1._id,
    playerId: champ1._id,
    seasonName: season1.name,
    championName: champ1.name,
    portraitUrl: champ1.avatar,
    format: 'round_robin',
    awardedAt: s1End,
    caption: 'Undefeated 5.0/5.0 match score across Bullet, Blitz & Rapid',
  });

  // Recalculate Internal Elos after Season 1 so Season 2 seeds reflect Season 1 form!
  await recalculateAllInternalElos();
  const updatedPlayers = await Player.find({}).sort({ internalElo: -1, name: 1 });
  const updatedById = new Map(updatedPlayers.map((p) => [String(p._id), p]));

  // =========================================================================
  // SEASON 2: Ongoing Knockout Cup (6 players -> 2 Round 1 BYEs + QF + SF + Final + 3rd Place)
  // =========================================================================
  console.log('[Seed] Building Season 2 (Ongoing Knockout Cup)...');
  const s2Start = new Date('2026-11-15T14:00:00Z');
  const s2Players = updatedPlayers.map((p, idx) => ({ player: p._id, seed: idx + 1 }));

  const season2 = await Tournament.create({
    name: 'Season 2: Champions Knockout Cup',
    description: 'Single-elimination Knockout bracket seeded by Internal Elo. Top 2 seeds receive Round 1 BYEs; ties decided via sudden-death Tie-break games.',
    format: 'knockout',
    status: 'ongoing',
    legs: 1,
    totalRounds: 3,
    currentRound: 1,
    seedingBasis: 'internalElo',
    players: s2Players,
    seriesConfig,
    startDate: s2Start,
  });

  const koGen = generateKnockoutBracket(season2, s2Players);
  await Match.insertMany(koGen.matches);

  // Find the two playable Quarterfinal matches
  const qfMatches = await Match.find({
    tournamentId: season2._id,
    round: 1,
    isBye: false,
  }).sort({ matchOrder: 1 });

  // QF 1 (Seed 4 vs Seed 5): Completed 4 - 2 so Seed 4 advances to Semifinal 1!
  if (qfMatches[0]) {
    const qf1 = qfMatches[0];
    const qf1Date = new Date('2026-11-18T14:00:00Z');
    qf1.scheduledAt = qf1Date;
    const pA = updatedById.get(String(qf1.playerA));
    const pB = updatedById.get(String(qf1.playerB));
    const pattern = [1, 0, 1, 0.5, 1, 0.5]; // 4.0 - 2.0 for playerA

    qf1.subGames.forEach((sg, idx) => {
      const wP = updatedById.get(String(sg.whitePlayer));
      const bP = updatedById.get(String(sg.blackPlayer));
      const isAWhite = String(sg.whitePlayer) === String(pA._id);
      const res = pattern[idx] === 0.5 ? '0.5-0.5' : pattern[idx] === 1 ? (isAWhite ? '1-0' : '0-1') : isAWhite ? '0-1' : '1-0';
      sg.result = res;
      sg.playedAt = new Date(qf1Date.getTime() + (idx + 1) * 15 * 60 * 1000);
      if (idx === 0 || idx === 2 || idx === 4) {
        sg.pgn = createSamplePgn({
          event: `${season2.name} - Quarterfinal`,
          date: '2026.11.18',
          round: `QF.${sg.gameNumber}`,
          white: wP.name,
          black: bP.name,
          result: res,
          category: sg.category,
          timeControl: sg.timeControl,
          variant: pgnVariant++,
        });
      }
    });

    await reconcileMatchAndBracket(qf1, season2);
  }

  // QF 2 (Seed 3 vs Seed 6): Tied 3 - 3 after 6 regular games -> Ready to test "+ Add Tie-break"!
  if (qfMatches[1]) {
    const qf2 = qfMatches[1];
    const qf2Date = new Date('2026-12-10T15:00:00Z');
    qf2.scheduledAt = qf2Date;
    const pA = updatedById.get(String(qf2.playerA));
    const pB = updatedById.get(String(qf2.playerB));
    const pattern = [1, 0, 0.5, 0.5, 1, 0]; // 3.0 - 3.0 thriller!

    qf2.subGames.forEach((sg, idx) => {
      const wP = updatedById.get(String(sg.whitePlayer));
      const bP = updatedById.get(String(sg.blackPlayer));
      const isAWhite = String(sg.whitePlayer) === String(pA._id);
      const res = pattern[idx] === 0.5 ? '0.5-0.5' : pattern[idx] === 1 ? (isAWhite ? '1-0' : '0-1') : isAWhite ? '0-1' : '1-0';
      sg.result = res;
      sg.playedAt = new Date(qf2Date.getTime() + (idx + 1) * 15 * 60 * 1000);
      if (idx === 0 || idx === 3 || idx === 5) {
        sg.pgn = createSamplePgn({
          event: `${season2.name} - Quarterfinal`,
          date: '2026.12.10',
          round: `QF.${sg.gameNumber}`,
          white: wP.name,
          black: bP.name,
          result: res,
          category: sg.category,
          timeControl: sg.timeControl,
          variant: pgnVariant++,
        });
      }
    });

    await reconcileMatchAndBracket(qf2, season2);
  }

  // Schedule Semifinal 1 nicely
  const sf1 = await Match.findOne({ tournamentId: season2._id, round: 2, matchOrder: 0 });
  if (sf1) {
    sf1.scheduledAt = new Date('2026-12-20T14:00:00Z');
    await sf1.save();
  }

  // Final Elo sync across all Season 1 & Season 2 games
  await recalculateAllInternalElos();

  // =========================================================================
  // BULLETIN BOARD SEED POSTS
  // =========================================================================
  console.log('[Seed] Creating Bulletin Board posts...');
  await BulletinPost.insertMany([
    {
      title: 'Official Club Rules & FIDE Tie-break Regulations',
      category: 'rules',
      author: 'Tournament Arbiter',
      pinned: true,
      content:
        'Welcome to the Internal Chess League!\n\n1. Match Series Format: Every match consists of the configured time-control stages (default: 2 Bullet 1+0, 2 Blitz 3+0, 2 Rapid 10+0) with balanced White/Black colors.\n2. Scoring: Match Win = 1.0 pt, Match Draw = 0.5 pt, Match Loss = 0.0 pt.\n3. FIDE Tie-breaks:\n   • Round Robin: Direct Encounter (DE) → Sonneborn-Berger (SB) → Total Game Points → Game Wins → Games with Black.\n   • Swiss System: Direct Encounter (DE) → Buchholz Cut-1 → Buchholz Total → Total Game Points → Game Wins.\n   • Knockout: If a series ends tied, Admin adds sudden-death Tie-break games until a winner is decided.\n4. Internal Elo starts at 1200 and updates automatically after every official game (K=24).',
      comments: [
        {
          authorName: 'Levy Rozman',
          content: 'Love the 6-game mixed format! Bullet keeps everyone on their toes.',
          createdAt: new Date('2026-09-02T10:15:00Z'),
        },
      ],
    },
    {
      title: 'Season 2 Knockout Quarterfinal Thriller — Tie-break Incoming!',
      category: 'schedule',
      author: 'Admin',
      pinned: false,
      content:
        'Quarterfinal #1 is in the books and our first Semifinal matchup is locked in! Meanwhile, Quarterfinal #2 is deadlocked at 3.0 - 3.0 after all 6 regulation games. Unlock Admin PIN to add a Tie-break game and decide who grabs the last Semifinal ticket!',
      comments: [
        {
          authorName: 'Hikaru Nakamura',
          content: 'Bring on the 1+0 Bullet tiebreak! Waiting in the Semifinals.',
          createdAt: new Date('2026-12-11T09:30:00Z'),
        },
        {
          authorName: 'Daniel Naroditsky',
          content: 'Already rewatched Game 6 in the PGN Viewer — insane time scramble at the end.',
          createdAt: new Date('2026-12-12T16:45:00Z'),
        },
      ],
    },
    {
      title: 'Congratulations to Magnus Carlsen — Season 1 Champion!',
      category: 'result',
      author: 'Admin',
      pinned: false,
      content:
        'Season 1: Grand Opening Cup has officially concluded! Magnus Carlsen swept the Round Robin table with a perfect 5.0/5.0 match score, followed by Hikaru Nakamura (3.5) and Fabiano Caruana (2.5, edging Alireza Firouzja on Direct Encounter!). Check out the Wall of Champions and Tournament History to relive the Podium and games.',
      comments: [],
    },
  ]);

  console.log('[Seed] Database seeded successfully!');
  console.log(`  • Players: ${createdPlayers.length}`);
  console.log(`  • Season 1 (Completed Round Robin): ${season1.name} — Champion: ${champ1.name}`);
  console.log(`  • Season 2 (Ongoing Knockout): ${season2.name}`);

  if (disconnect) {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seedDatabase({ disconnect: true })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed Error]', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
