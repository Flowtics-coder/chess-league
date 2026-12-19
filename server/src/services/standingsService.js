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
 * Computes standings adapted to tournament format.
 *
 * Round Robin (FIDE):
 *  (1) Match Points -> (2) Direct Encounter (DE) -> (3) Sonneborn-Berger (SB)
 *  -> (4) Total Game Points -> (5) Game Wins -> (6) Games Played with Black
 *
 * Swiss System (FIDE):
 *  (1) Match Points -> (2) Direct Encounter (DE) -> (3) Buchholz Cut-1 (BH-C1)
 *  -> (4) Buchholz Total (BH) -> (5) Total Game Points -> (6) Game Wins
 *
 * TCTKY League (Group Stage only — Final excluded from Group Standings):
 *  (1) Total Match Points (Win +1, Draw +0.5, Loss 0, BYE 0)
 *  (2) Total Game Differential (HS Ván = sum of gamePointsFor - gamePointsAgainst)
 *  (3) Total Color Differential (HS Trắng/Đen: 1-0 => 0/0; 0.5-0.5 => -0.5/+0.5; 0-1 => -1/+1)
 *  (4) Direct Encounter (match points among tied players)
 *  (5) Total Match Wins
 *  (6) Alphabetical order of player name (A -> Z)
 */
function computeStandings(tournament, matches) {
  const format = tournament.format;
  const isTctky = format === 'tctky_league';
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
      gamePointsAgainst: 0,
      gameDiff: 0,
      colorDiff: 0,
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
    // In TCTKY League, Group Stage standings strictly evaluate Group Stage matches only
    if (isTctky && match.stage === 'final') continue;

    const aId = toId(match.playerA);
    const bId = toId(match.playerB);

    // Handle sub-game statistics for all valid played (non-cancelled) sub-games
    for (const sg of match.subGames || []) {
      if (sg.isCancelled || !sg.result) continue;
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
          // Color Differential Table 1: White win => White 0, Black 0
        }
        if (bStat) {
          bStat.gamePointsAgainst += 1;
          bStat.gameLosses += 1;
        }
      } else if (sg.result === '0-1') {
        if (bStat) {
          bStat.gamePoints += 1;
          bStat.gameWins += 1;
          // Color Differential Table 1: Black win => White -1, Black +1
          bStat.colorDiff += 1;
        }
        if (wStat) {
          wStat.gamePointsAgainst += 1;
          wStat.gameLosses += 1;
          wStat.colorDiff -= 1;
        }
      } else if (sg.result === '0.5-0.5') {
        if (wStat) {
          wStat.gamePoints += 0.5;
          wStat.gamePointsAgainst += 0.5;
          wStat.gameDraws += 1;
          // Color Differential Table 1: Draw => White -0.5, Black +0.5
          wStat.colorDiff -= 0.5;
        }
        if (bStat) {
          bStat.gamePoints += 0.5;
          bStat.gamePointsAgainst += 0.5;
          bStat.gameDraws += 1;
          bStat.colorDiff += 0.5;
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
      // In Round Robin & TCTKY League, BYE gives 0 points and does not count as a match played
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

  // Compute Sonneborn-Berger (SB), Buchholz (BH), Buchholz Cut-1 (BH-C1), Game Diff & Color Diff
  for (const row of statsMap.values()) {
    let sb = 0;
    const oppScores = [];

    for (const rec of row._matchRecords) {
      if (rec.isBye) {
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
    row.gamePointsAgainst = round2(row.gamePointsAgainst);
    row.gameDiff = round2(row.gamePoints - row.gamePointsAgainst);
    row.colorDiff = round2(row.colorDiff);
  }

  const allRows = Array.from(statsMap.values());

  // Direct Encounter helper: match points scored solely among players in `group`
  function computeDirectEncounterMap(group, requireAllMet = true) {
    if (group.length < 2) return null;
    const ids = group.map((r) => r.playerId);

    if (requireAllMet) {
      for (let i = 0; i < ids.length; i += 1) {
        for (let j = i + 1; j < ids.length; j += 1) {
          const scores = h2hMatchScores.get(`${ids[i]}:${ids[j]}`);
          if (!scores || scores.length === 0) {
            return null;
          }
        }
      }
    }

    const deMap = new Map();
    let anyMet = false;
    for (const id of ids) {
      let sum = 0;
      for (const oppId of ids) {
        if (id === oppId) continue;
        const scores = h2hMatchScores.get(`${id}:${oppId}`) || [];
        if (scores.length > 0) anyMet = true;
        for (const s of scores) sum += s;
      }
      deMap.set(id, round2(sum));
    }
    return anyMet ? deMap : null;
  }

  // =========================================================================
  // TCTKY LEAGUE 6-TIER RANKING (Mục 5):
  // 1. Match Points -> 2. Game Diff -> 3. Color Diff -> 4. Direct Encounter
  // -> 5. Total Match Wins -> 6. Alphabetical Name (A -> Z)
  // =========================================================================
  if (isTctky) {
    function sortTctkyTiedGroup(group) {
      if (group.length <= 1) return group;

      // Tier 4: Direct Encounter (match points earned in head-to-head among tied players)
      const deMap = computeDirectEncounterMap(group, false);
      if (deMap) {
        const uniqueDe = new Set(Array.from(deMap.values()));
        if (uniqueDe.size > 1) {
          for (const r of group) {
            r.directEncounter = deMap.get(r.playerId);
          }
          const buckets = new Map();
          for (const r of group) {
            const val = deMap.get(r.playerId);
            if (!buckets.has(val)) buckets.set(val, []);
            buckets.get(val).push(r);
          }
          const sortedDeKeys = Array.from(buckets.keys()).sort((a, b) => b - a);
          const out = [];
          for (const k of sortedDeKeys) {
            const sub = buckets.get(k);
            out.push(...(sub.length > 1 ? sortTctkyTiedGroup(sub) : sub));
          }
          return out;
        }
      }

      // Tier 5: Total Match Wins DESC -> Tier 6: Alphabetical player name ASC
      return [...group].sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        return String(a.player?.name || '').localeCompare(String(b.player?.name || ''), 'vi');
      });
    }

    // Group by Tier 1 (matchPoints), Tier 2 (gameDiff), Tier 3 (colorDiff)
    const preSorted = [...allRows].sort((a, b) => {
      if (b.matchPoints !== a.matchPoints) return b.matchPoints - a.matchPoints;
      if (b.gameDiff !== a.gameDiff) return b.gameDiff - a.gameDiff;
      if (b.colorDiff !== a.colorDiff) return b.colorDiff - a.colorDiff;
      return 0;
    });

    const finalSorted = [];
    let i = 0;
    while (i < preSorted.length) {
      let j = i + 1;
      while (
        j < preSorted.length &&
        preSorted[j].matchPoints === preSorted[i].matchPoints &&
        preSorted[j].gameDiff === preSorted[i].gameDiff &&
        preSorted[j].colorDiff === preSorted[i].colorDiff
      ) {
        j += 1;
      }
      const chunk = preSorted.slice(i, j);
      finalSorted.push(...sortTctkyTiedGroup(chunk));
      i = j;
    }

    return finalSorted.map((row, idx) => {
      const clean = { ...row, rank: idx + 1 };
      delete clean._matchRecords;
      clean.primaryTiebreakLabel = 'HS Ván';
      clean.primaryTiebreakValue = clean.gameDiff;
      clean.secondaryTiebreakLabel = 'HS Trắng/Đen';
      clean.secondaryTiebreakValue = clean.colorDiff;
      return clean;
    });
  }

  // =========================================================================
  // FIDE ROUND ROBIN & SWISS RANKING
  // =========================================================================
  function secondaryComparator(a, b) {
    if (format === 'swiss') {
      if (b.buchholzCut1 !== a.buchholzCut1) return b.buchholzCut1 - a.buchholzCut1;
      if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
      if (b.gamePoints !== a.gamePoints) return b.gamePoints - a.gamePoints;
      if (b.gameWins !== a.gameWins) return b.gameWins - a.gameWins;
    } else {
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

    const deMap = computeDirectEncounterMap(group, true);
    if (deMap) {
      const uniqueDeScores = new Set(Array.from(deMap.values()));
      if (uniqueDeScores.size > 1) {
        for (const r of group) {
          r.directEncounter = deMap.get(r.playerId);
        }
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
            result.push(...sortTiedGroup(sub));
          }
        }
        return result;
      }
    }

    return [...group].sort(secondaryComparator);
  }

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
