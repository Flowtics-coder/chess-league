function toId(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val._id) return String(val._id);
  return String(val);
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Computes standings with FIDE-compliant tie-breaks adapted to tournament format.
 *
 * Round Robin tie-break order:
 *  (1) Direct Encounter (DE)
 *  (2) Sonneborn-Berger (SB)
 *  (3) Total Game Points
 *  (4) Game Wins
 *  (5) Games Played with Black
 *
 * Swiss System tie-break order:
 *  (1) Direct Encounter (DE)
 *  (2) Buchholz Cut-1 (BH-C1)
 *  (3) Buchholz Total (BH)
 *  (4) Total Game Points
 *  (5) Game Wins
 */
function computeStandings(tournament, matches) {
  const format = tournament.format;
  const statsMap = new Map();

  for (const entry of tournament.players || []) {
    const pObj = entry.player;
    const pid = toId(pObj);
    if (!pid) continue;
    statsMap.set(pid, {
      playerId: pid,
      player: pObj && typeof pObj === 'object' && pObj.name ? pObj : { _id: pid },
      seed: entry.seed || 999,
      matchesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      matchPoints: 0,
      gamePoints: 0,
      gameWins: 0,
      gameDraws: 0,
      gameLosses: 0,
      blackGames: 0,
      whiteGames: 0,
      directEncounter: null,
      sonnebornBerger: 0,
      buchholz: 0,
      buchholzCut1: 0,
      byeCount: 0,
      _matchRecords: [], // { opponentId, myMatchScore }
    });
  }

  // Pairwise match history for Direct Encounter: key = `${id1}:${id2}` => array of match scores for id1
  const h2hMatchScores = new Map();
  function recordH2H(p1, p2, score1, score2) {
    const k1 = `${p1}:${p2}`;
    const k2 = `${p2}:${p1}`;
    if (!h2hMatchScores.has(k1)) h2hMatchScores.set(k1, []);
    if (!h2hMatchScores.has(k2)) h2hMatchScores.set(k2, []);
    h2hMatchScores.get(k1).push(score1);
    h2hMatchScores.get(k2).push(score2);
  }

  for (const match of matches || []) {
    const aId = toId(match.playerA);
    const bId = toId(match.playerB);

    // Handle sub-game statistics for all recorded sub-games
    for (const sg of match.subGames || []) {
      if (!sg.result) continue;
      const wId = toId(sg.whitePlayer);
      const blId = toId(sg.blackPlayer);
      const wStat = statsMap.get(wId);
      const bStat = statsMap.get(blId);

      if (wStat) wStat.whiteGames += 1;
      if (bStat) bStat.blackGames += 1;

      if (sg.result === '1-0') {
        if (wStat) {
          wStat.gamePoints += 1;
          wStat.gameWins += 1;
        }
        if (bStat) {
          bStat.gameLosses += 1;
        }
      } else if (sg.result === '0-1') {
        if (bStat) {
          bStat.gamePoints += 1;
          bStat.gameWins += 1;
        }
        if (wStat) {
          wStat.gameLosses += 1;
        }
      } else if (sg.result === '0.5-0.5') {
        if (wStat) {
          wStat.gamePoints += 0.5;
          wStat.gameDraws += 1;
        }
        if (bStat) {
          bStat.gamePoints += 0.5;
          bStat.gameDraws += 1;
        }
      }
    }

    // Handle match-level points & records
    if (match.isBye) {
      if (format === 'swiss' && aId && statsMap.has(aId)) {
        const sA = statsMap.get(aId);
        sA.matchesPlayed += 1;
        sA.wins += 1;
        sA.matchPoints += 1;
        sA.byeCount += 1;
        sA._matchRecords.push({ opponentId: null, myMatchScore: 1, isBye: true });
      }
      continue;
    }

    if (match.status !== 'completed') continue;
    if (!aId || !bId) continue;

    const sA = statsMap.get(aId);
    const sB = statsMap.get(bId);
    if (!sA || !sB) continue;

    sA.matchesPlayed += 1;
    sB.matchesPlayed += 1;

    const winnerId = toId(match.winner);
    let scoreA = 0.5;
    let scoreB = 0.5;

    if (winnerId === aId) {
      scoreA = 1;
      scoreB = 0;
      sA.wins += 1;
      sB.losses += 1;
    } else if (winnerId === bId) {
      scoreA = 0;
      scoreB = 1;
      sB.wins += 1;
      sA.losses += 1;
    } else {
      sA.draws += 1;
      sB.draws += 1;
    }

    sA.matchPoints = round2(sA.matchPoints + scoreA);
    sB.matchPoints = round2(sB.matchPoints + scoreB);

    sA._matchRecords.push({ opponentId: bId, myMatchScore: scoreA, isBye: false });
    sB._matchRecords.push({ opponentId: aId, myMatchScore: scoreB, isBye: false });
    recordH2H(aId, bId, scoreA, scoreB);
  }

  // Compute Sonneborn-Berger (SB), Buchholz (BH), and Buchholz Cut-1 (BH-C1)
  for (const row of statsMap.values()) {
    let sb = 0;
    const oppScores = [];

    for (const rec of row._matchRecords) {
      if (rec.isBye) {
        // Standard Swiss virtual opponent for BYE equals player's own matchPoints
        oppScores.push(row.matchPoints);
        continue;
      }
      const opp = statsMap.get(rec.opponentId);
      if (!opp) continue;
      sb += rec.myMatchScore * opp.matchPoints;
      oppScores.push(opp.matchPoints);
    }

    row.sonnebornBerger = round2(sb);
    const bhTotal = oppScores.reduce((acc, v) => acc + v, 0);
    row.buchholz = round2(bhTotal);
    if (oppScores.length >= 2) {
      const minOpp = Math.min(...oppScores);
      row.buchholzCut1 = round2(bhTotal - minOpp);
    } else {
      row.buchholzCut1 = round2(bhTotal);
    }
    row.gamePoints = round2(row.gamePoints);
  }

  const allRows = Array.from(statsMap.values());

  // Check if all pairs in a tied group have met each other
  function computeDirectEncounterMap(group) {
    if (group.length < 2) return null;
    const ids = group.map((r) => r.playerId);

    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const scores = h2hMatchScores.get(`${ids[i]}:${ids[j]}`);
        if (!scores || scores.length === 0) {
          return null; // Not all players in the tied group have met
        }
      }
    }

    const deMap = new Map();
    for (const id of ids) {
      let sum = 0;
      for (const oppId of ids) {
        if (id === oppId) continue;
        const scores = h2hMatchScores.get(`${id}:${oppId}`) || [];
        for (const s of scores) sum += s;
      }
      deMap.set(id, round2(sum));
    }
    return deMap;
  }

  function secondaryComparator(a, b) {
    if (format === 'swiss') {
      if (b.buchholzCut1 !== a.buchholzCut1) return b.buchholzCut1 - a.buchholzCut1;
      if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
      if (b.gamePoints !== a.gamePoints) return b.gamePoints - a.gamePoints;
      if (b.gameWins !== a.gameWins) return b.gameWins - a.gameWins;
    } else {
      // round_robin (and default)
      if (b.sonnebornBerger !== a.sonnebornBerger) return b.sonnebornBerger - a.sonnebornBerger;
      if (b.gamePoints !== a.gamePoints) return b.gamePoints - a.gamePoints;
      if (b.gameWins !== a.gameWins) return b.gameWins - a.gameWins;
      if (b.blackGames !== a.blackGames) return b.blackGames - a.blackGames;
    }

    const eloA = a.player?.internalElo ?? 1200;
    const eloB = b.player?.internalElo ?? 1200;
    if (eloB !== eloA) return eloB - eloA;
    return String(a.player?.name || '').localeCompare(String(b.player?.name || ''));
  }

  function sortTiedGroup(group) {
    if (group.length <= 1) return group;

    const deMap = computeDirectEncounterMap(group);
    if (deMap) {
      const uniqueDeScores = new Set(Array.from(deMap.values()));
      if (uniqueDeScores.size > 1) {
        // Record DE values on rows for UI visibility
        for (const r of group) {
          r.directEncounter = deMap.get(r.playerId);
        }
        // Group by DE score descending and recursively sort sub-groups
        const buckets = new Map();
        for (const r of group) {
          const val = deMap.get(r.playerId);
          if (!buckets.has(val)) buckets.set(val, []);
          buckets.get(val).push(r);
        }
        const sortedKeys = Array.from(buckets.keys()).sort((a, b) => b - a);
        const result = [];
        for (const k of sortedKeys) {
          const sub = buckets.get(k);
          if (sub.length === 1) {
            result.push(sub[0]);
          } else {
            // Re-run DE check on smaller sub-group, else fall through to secondary criteria
            result.push(...sortTiedGroup(sub));
          }
        }
        return result;
      }
    }

    return [...group].sort(secondaryComparator);
  }

  // Group all rows by matchPoints descending
  const mpBuckets = new Map();
  for (const r of allRows) {
    const mp = r.matchPoints;
    if (!mpBuckets.has(mp)) mpBuckets.set(mp, []);
    mpBuckets.get(mp).push(r);
  }

  const sortedMpKeys = Array.from(mpBuckets.keys()).sort((a, b) => b - a);
  const finalSorted = [];
  for (const mp of sortedMpKeys) {
    finalSorted.push(...sortTiedGroup(mpBuckets.get(mp)));
  }

  return finalSorted.map((row, idx) => {
    const clean = { ...row, rank: idx + 1 };
    delete clean._matchRecords;
    if (format === 'swiss') {
      clean.primaryTiebreakLabel = 'BH-C1';
      clean.primaryTiebreakValue = clean.buchholzCut1;
      clean.secondaryTiebreakLabel = 'BH';
      clean.secondaryTiebreakValue = clean.buchholz;
    } else {
      clean.primaryTiebreakLabel = 'SB';
      clean.primaryTiebreakValue = clean.sonnebornBerger;
      clean.secondaryTiebreakLabel = 'BG';
      clean.secondaryTiebreakValue = clean.blackGames;
    }
    return clean;
  });
}

module.exports = { computeStandings };
