import { applyTommyShelbyTax, applyAntonChigurhSurvival, applyJokerChaos } from './abilityMechanics.js';

global.gameTimers = global.gameTimers || {};

const shuffleArray = (array) => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2);
const SIGNAL_TYPES = new Set(['wink', 'whisper', 'point']);
const DUEL_CHOICES = new Set(['partner', 'thief', 'content']);
const MAX_FOCUS_TARGETS = 3;
const GOLD_CARD_COUNT = 54;
const CENTER_GOLD_TARGET = 4;
const WIN_SCORE_THRESHOLD = 100;
const SIGNAL_LABELS = {
  wink: 'wink',
  whisper: 'whisper',
  point: 'point'
};

const uniqueIds = (ids = []) => [...new Set(ids.filter(Boolean))];
const getAlivePlayers = (room) => room.players.filter((p) => p.isAlive);
const getPlayerById = (room, id) => room.players.find((p) => p.id === id);
const drawGoldValue = () => {
  const roll = Math.random();
  if (roll < 0.5) return 3;
  if (roll < 0.8) return 4;
  return 5;
};
const createGoldDeck = () => shuffleArray(
  Array.from({ length: GOLD_CARD_COUNT }, (_, index) => ({
    id: `gold_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 8)}`,
    value: drawGoldValue()
  }))
);
const markDead = (room, player, message, logType = 'log-danger') => {
  if (!player || !player.isAlive) return;
  player.isAlive = false;
  room.rawLogs.push({ id: generateId(), fullText: message, logType });
};
const getAmbushCandidates = (room, victimId) => (
  room.players.filter((p) => p.isAlive && p.votedTargetId === victimId && p.id !== victimId)
);
const sumGoldCards = (cards = []) => cards.reduce((sum, card) => sum + (card?.value || 0), 0);

export default (io, socket, rooms) => {

  const broadcastState = (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    room.players.forEach((p) => {
      const scrubbedPlayers = room.players.map((other) => {
        let visualStatus = 'Thinking...';
        if (room.phase === 'ability_selection' && other.abilitySelectionSubmitted) visualStatus = 'Ready';
        if (room.phase === 'vision_focus' && other.focusLocked) visualStatus = 'Locked';
        if (room.phase === 'voting' && other.votedTargetId) visualStatus = 'Ready';
        if (room.phase === 'duel' && other.duelChoice) visualStatus = 'Ready';
        if (room.phase === 'ambush_resolution' && room.pendingAmbush?.victimId === other.id) visualStatus = 'Choose';
        if (room.phase === 'signal_phase') visualStatus = 'Active';

        return {
          id: other.id,
          username: other.username,
          character: other.character,
          isAlive: other.isAlive,
          score: other.id === p.id ? other.score : null,
          abilityUsed: Boolean(other.abilityUsed),
          abilitySelectionSubmitted: Boolean(other.abilitySelectionSubmitted),
          focusLocked: Boolean(other.focusLocked),
          focusTargetsCount: other.focusTargets.length,
          votedSubmitted: Boolean(other.votedTargetId),
          duelSubmitted: Boolean(other.duelChoice),
          ambushSubmitted: Boolean(room.pendingAmbush?.victimId === other.id),
          statusText: visualStatus
        };
      });

      const processedLogs = room.rawLogs.map((log) => {
        if (log.type === 'signal') {
          const isActor = log.fromId === p.id;
          const isTarget = log.toId === p.id;
          const watchesActor = p.focusTargets.includes(log.fromId);
          const watchesTarget = p.focusTargets.includes(log.toId);

          let text = '';
          let typeClass = '';
          let canReveal = false;

          if (!p.isAlive) {
            text = `[${log.actorName}] sent a secret ${SIGNAL_LABELS[log.signalType] || 'unknown'} signal to [${log.targetName}].` + (log.hiddenData ? ` (${log.hiddenData})` : '');
            typeClass = 'log-ghost';
          } else if (isActor) {
            text = `You sent a secret ${SIGNAL_LABELS[log.signalType] || 'unknown'} signal to [${log.targetName}].` + (log.hiddenData ? ` (${log.hiddenData})` : '');
            typeClass = 'log-direct';
          } else if (isTarget) {
            text = `[${log.actorName}] sent a secret ${SIGNAL_LABELS[log.signalType] || 'unknown'} signal to You.` + (log.hiddenData ? ` (${log.hiddenData})` : '');
            typeClass = 'log-direct';
          } else if (watchesActor && watchesTarget) {
            text = `[${log.actorName}] sent a secret ${SIGNAL_LABELS[log.signalType] || 'unknown'} signal to [${log.targetName}].`;
            typeClass = 'log-observed';
            if (log.hiddenData) canReveal = true;
          } else if (watchesActor) {
            text = `You saw [${log.actorName}] send a ${SIGNAL_LABELS[log.signalType] || 'unknown'} signal to someone.`;
            typeClass = 'log-observed';
          } else if (watchesTarget) {
            text = `You saw someone send a ${SIGNAL_LABELS[log.signalType] || 'unknown'} signal to [${log.targetName}].`;
            typeClass = 'log-observed';
          } else {
            text = `You sensed a vague movement in the dark corners of the room.`;
            typeClass = 'log-vague';
          }

          return {
            id: log.id,
            text,
            type: typeClass,
            signalType: log.signalType || null,
            hiddenData: canReveal ? log.hiddenData : null,
            revealUntil: canReveal ? (log.createdAt + 1000) : null
          };
        }

        return { id: log.id, text: log.fullText, type: log.logType || 'log-system' };
      });

      io.to(p.socketId).emit('room_updated', {
        id: room.id,
        creatorId: room.creatorId,
        status: room.status,
        phase: room.phase,
        currentRound: room.currentRound,
        timer: room.timer,
        centerGoldCount: room.centerGold?.length || 0,
        ambushResolution: room.pendingAmbush ? {
          victimId: room.pendingAmbush.victimId,
          victimName: room.pendingAmbush.victimName,
          candidateIds: room.pendingAmbush.candidateIds
        } : null,
        gameOverMessage: room.gameOverMessage || null,
        gameOverWinnerId: room.gameOverWinnerId || null,
        gameOverWinnerName: room.gameOverWinnerName || null,
        gameOverWinnerScore: room.gameOverWinnerScore ?? null,
        activeAbilities: room.activeAbilities || {},
        players: scrubbedPlayers,
        logs: processedLogs
      });
    });
  };

  const endGame = (roomId, winner = null, reasonText = 'The game has ended.') => {
    const room = rooms[roomId];
    if (!room) return;
    if (room.status === 'ended') return;
    room.status = 'ended';
    room.phase = 'game_over';
    room.timer = 10;
    room.gameOverMessage = reasonText;
    room.gameOverWinnerId = winner ? winner.id : null;
    room.gameOverWinnerName = winner ? winner.username : null;
    room.gameOverWinnerScore = winner ? winner.score : null;
    room.rawLogs.push({ id: generateId(), fullText: reasonText, logType: 'log-success' });
    broadcastState(roomId);
  };

  const resolveNoSurvivorsByLastVoters = (roomId, contextText) => {
    const room = rooms[roomId];
    if (!room) return;

    const eligible = (room.lastVoters || [])
      .map((id) => getPlayerById(room, id))
      .filter(Boolean);

    if (eligible.length === 0) {
      endGame(roomId, null, `${contextText} No eligible last voters remained. No winner.`);
      return;
    }

    const selected = eligible[Math.floor(Math.random() * eligible.length)];
    room.players.forEach((player) => { player.isAlive = player.id === selected.id; });
    room.rawLogs.push({
      id: generateId(),
      fullText: `${contextText} Last-voter fallback selected [${selected.username}] to advance.`,
      logType: 'log-system'
    });
  };

  const ensureCenterGold = (room) => {
    room.centerGold = room.centerGold || [];

    if (!room.goldDeck || room.goldDeck.length === 0) {
      room.goldDeck = createGoldDeck();
    }

    while (room.centerGold.length < CENTER_GOLD_TARGET) {
      if (room.goldDeck.length === 0) {
        room.goldDeck = createGoldDeck();
      }
      const nextCard = room.goldDeck.pop();
      if (!nextCard) break;
      room.centerGold.push(nextCard);
    }
  };

  const removeCardsFromCenterGold = (room, count) => {
    const removed = [];
    for (let i = 0; i < count && room.centerGold.length > 0; i++) {
      const index = Math.floor(Math.random() * room.centerGold.length);
      removed.push(room.centerGold.splice(index, 1)[0]);
    }
    return removed;
  };

  const awardGoldToPlayer = (room, player, count, label) => {
    const cards = removeCardsFromCenterGold(room, count);
    let value = sumGoldCards(cards);
    
    if (room.activeAbilities['walter_white']) {
      value *= -1; // Poison gold
      room.rawLogs.push({
        id: generateId(),
        fullText: `The gold was poisoned by Walter White!`,
        logType: 'log-danger'
      });
    }

    player.score = Math.max(0, player.score + value);
    const actionWord = value < 0 ? 'lost' : 'claimed';
    room.rawLogs.push({
      id: generateId(),
      fullText: `[${player.username}] ${actionWord} ${count} ${count === 1 ? 'bag' : 'bags'} of gold ${label ? `(${label}).` : '.'}`,
      logType: 'log-system'
    });
    return value;
  };

  const awardGoldSplit = (room, playerA, countA, labelA, playerB, countB, labelB) => {
    awardGoldToPlayer(room, playerA, countA, labelA);
    const winnerNow = checkForWinner(room);
    if (winnerNow) return winnerNow;
    awardGoldToPlayer(room, playerB, countB, labelB);
    return checkForWinner(room);
  };

  const checkForWinner = (room) => {
    const winner = room.players
      .filter((player) => player.score > WIN_SCORE_THRESHOLD)
      .sort((a, b) => b.score - a.score)[0];

    if (!winner) return null;
    return winner;
  };

  const startNewRound = (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    room.currentRound += 1;
    room.players.forEach((player) => {
      player.isAlive = true;
      player.focusTargets = [];
      player.focusLocked = false;
      player.votedTargetId = null;
      player.duelChoice = null;
      player.abilitySelectionSubmitted = false;
    });
    room.activeAbilities = {};
    room.roundEndSummary = [];
    clearAmbushResolution(room);
    ensureCenterGold(room);
    advancePhase(roomId, 'ability_selection');
  };

  const transitionToRoundEnd = (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    // Apply Tommy Shelby tax right at the end of the round, after all gold distributions
    applyTommyShelbyTax(room, generateId);

    room.phase = 'round_end';
    room.timer = 10;

    room.rawLogs.push({
      id: generateId(),
      fullText: `--- Round ${room.currentRound} Results ---`,
      logType: 'log-system'
    });

    if (room.roundEndSummary && room.roundEndSummary.length > 0) {
      room.roundEndSummary.forEach((summary) => {
        room.rawLogs.push({
          id: generateId(),
          fullText: summary,
          logType: 'log-system'
        });
      });
    }

    const playedAbilities = room.players.filter((p) => room.activeAbilities[p.character]);
    if (playedAbilities.length > 0) {
      const names = playedAbilities.map((p) => `[${p.username}] (${p.character})`).join(', ');
      room.rawLogs.push({
        id: generateId(),
        fullText: `Abilities used this round: ${names}`,
        logType: 'log-warning'
      });
    } else {
      room.rawLogs.push({
        id: generateId(),
        fullText: `No abilities were used this round.`,
        logType: 'log-warning'
      });
    }

    broadcastState(roomId);
  };

  const resetRoomToLobby = (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    clearAmbushResolution(room);
    room.status = 'lobby';
    room.phase = 'vision_focus';
    room.currentRound = 1;
    room.timer = 0;
    room.lastVoters = [];
    room.centerGold = [];
    room.goldDeck = createGoldDeck();
    room.pendingGameOver = null;
    room.gameOverMessage = null;
    room.gameOverWinnerId = null;
    room.gameOverWinnerName = null;
    room.gameOverWinnerScore = null;
    room.rawLogs = [];
    room.players.forEach((player) => {
      player.isAlive = true;
      player.score = 0;
      player.focusTargets = [];
      player.focusLocked = false;
      player.votedTargetId = null;
      player.duelChoice = null;
      player.character = null;
      player.abilityUsed = false;
      player.abilitySelectionSubmitted = false;
    });
    room.activeAbilities = {};
    room.roundEndSummary = [];

    broadcastState(roomId);
  };

  const settleCenterGoldForDuel = (room, player, count, label) => {
    const awardedCards = removeCardsFromCenterGold(room, count);
    let awardedValue = sumGoldCards(awardedCards);

    if (room.activeAbilities['walter_white']) {
      awardedValue *= -1;
      room.rawLogs.push({
        id: generateId(),
        fullText: `The gold was poisoned by Walter White!`,
        logType: 'log-danger'
      });
    }

    player.score = Math.max(0, player.score + awardedValue);
    const actionWord = awardedValue < 0 ? 'lost' : 'received';
    room.rawLogs.push({
      id: generateId(),
      fullText: `[${player.username}] ${actionWord} ${count} ${count === 1 ? 'bag' : 'bags'} of gold ${label ? `(${label}).` : '.'}`,
      logType: 'log-system'
    });
    return awardedValue;
  };

  const clearAmbushResolution = (room) => {
    if (!room) return;
    room.pendingAmbush = null;
    room.ambushQueue = [];
  };

  const startNextAmbushResolution = (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    const nextAmbush = room.ambushQueue?.shift() || null;
    if (!nextAmbush) {
      clearAmbushResolution(room);
      finalizeRoundState(roomId);
      return;
    }

    room.pendingAmbush = {
      victimId: nextAmbush.victimId,
      victimName: nextAmbush.victimName,
      candidateIds: nextAmbush.candidateIds
    };
    room.phase = 'ambush_resolution';
    room.timer = 10;
    room.rawLogs.push({
      id: generateId(),
      fullText: `[${nextAmbush.victimName}] has 10 seconds to choose an Ambush victim.`,
      logType: 'log-system'
    });
    broadcastState(roomId);
  };

  const resolveAmbushChoice = (roomId, chosenAttackerId = null, timedOut = false) => {
    const room = rooms[roomId];
    if (!room || !room.pendingAmbush) return;

    const { victimId } = room.pendingAmbush;
    const victim = getPlayerById(room, victimId);
    if (!victim || !victim.isAlive) {
      clearAmbushResolution(room);
      startNextAmbushResolution(roomId);
      return;
    }

    const candidates = getAmbushCandidates(room, victimId);
    if (candidates.length === 0) {
      room.rawLogs.push({
        id: generateId(),
        fullText: `[${victim.username}] had no eligible voters to eliminate with Ambush.`,
        logType: 'log-system'
      });
      clearAmbushResolution(room);
      startNextAmbushResolution(roomId);
      return;
    }

    const chosen = candidates.find((player) => player.id === chosenAttackerId) || candidates[Math.floor(Math.random() * candidates.length)];
    const prefix = timedOut ? 'Ambush timer expired. ' : '';
    room.rawLogs.push({
      id: generateId(),
      fullText: `${prefix}[${victim.username}] selected [${chosen.username}] as the Ambush victim.`,
      logType: 'log-danger'
    });
    markDead(room, chosen, `Attacker [${chosen.username}] was killed by [${victim.username}]'s Ambush trap.`);

    clearAmbushResolution(room);
    startNextAmbushResolution(roomId);
  };

  const finalizeRoundState = (roomId) => {
    const room = rooms[roomId];
    if (!room) return;
    const survivors = getAlivePlayers(room);

    if (survivors.length > 2) {
      clearAmbushResolution(room);
      advancePhase(roomId, 'discussion');
      return;
    }

    if (survivors.length === 2) {
      clearAmbushResolution(room);
      advancePhase(roomId, 'duel');
      return;
    }

    if (survivors.length === 1) {
      const winner = survivors[0];
      room.rawLogs.push({
        id: generateId(),
        fullText: `[${winner.username}] collected the center gold bags for surviving the round.`,
        logType: 'log-system'
      });
      awardGoldToPlayer(room, winner, CENTER_GOLD_TARGET, 'survival');

      room.roundEndSummary.push(`[${winner.username}] won ${CENTER_GOLD_TARGET} bags of gold because they were the last survivor.`);
      transitionToRoundEnd(roomId);
      return;
    }

    room.rawLogs.push({
      id: generateId(),
      fullText: 'No players survived the round. The center gold bags remain for the next round.',
      logType: 'log-system'
    });
    room.roundEndSummary.push('No players survived the round. The center gold bags remain.');
    transitionToRoundEnd(roomId);
  };

  const advancePhase = (roomId, nextPhase) => {
    const room = rooms[roomId];
    if (!room) return;

    room.phase = nextPhase;
    if (nextPhase !== 'ambush_resolution') {
      clearAmbushResolution(room);
    }
    
    if (nextPhase === 'ability_selection') {
      room.timer = 10;
      room.rawLogs.push({ id: generateId(), fullText: 'Ability selection phase. Choose to use your ability or skip.', logType: 'log-system' });
    } else if (nextPhase === 'round_end') {
      room.timer = 10;
    } else if (nextPhase === 'vision_focus') {
      room.timer = 25;
      room.players.forEach(p => {
        p.focusTargets = [];
        p.focusLocked = false;
        p.votedTargetId = null;
        p.duelChoice = null;
      });
    } else if (nextPhase === 'signal_phase') {
      room.timer = 90;
    } else if (nextPhase === 'discussion') {
      room.timer = 90;
    } else if (nextPhase === 'voting') {
      room.timer = 60;
      room.lastVoters = getAlivePlayers(room).map((p) => p.id);
      room.players.forEach((p) => { p.votedTargetId = null; });
    } else if (nextPhase === 'duel') {
      room.timer = 30;
      room.players.forEach((p) => {
        if (p.isAlive) p.duelChoice = null;
      });
      room.rawLogs.push({ id: generateId(), fullText: 'Duel phase started: select Partner, Thief, or Content before timer ends.', logType: 'log-system' });
    }

    broadcastState(roomId);
  };

  const runTicker = (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    if (global.gameTimers[roomId]) clearInterval(global.gameTimers[roomId]);

    global.gameTimers[roomId] = setInterval(() => {
      if (room.timer > 0) {
        room.timer--;
        broadcastState(roomId);
      } else {
        if (room.phase === 'ability_selection') advancePhase(roomId, 'vision_focus');
        else if (room.phase === 'vision_focus') advancePhase(roomId, 'signal_phase');
        else if (room.phase === 'signal_phase') advancePhase(roomId, 'discussion');
        else if (room.phase === 'discussion') advancePhase(roomId, 'voting');
        else if (room.phase === 'voting') processVotingResults(roomId);
        else if (room.phase === 'duel') processDuelResults(roomId);
        else if (room.phase === 'ambush_resolution') resolveAmbushChoice(roomId, null, true);
        else if (room.phase === 'round_end') {
          const gameWinner = checkForWinner(room);
          if (gameWinner) {
            endGame(roomId, gameWinner, `${gameWinner.username} won the game.`);
          } else {
            startNewRound(roomId);
          }
        }
        else if (room.phase === 'game_over') {
          clearInterval(global.gameTimers[roomId]);
          delete global.gameTimers[roomId];
          resetRoomToLobby(roomId);
        }
      }
    }, 1000);
  };

  const processVotingResults = (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    const livingPlayers = getAlivePlayers(room);
    const voteCounts = {};
    livingPlayers.forEach((p) => { voteCounts[p.id] = 0; });

    livingPlayers.forEach((p) => {
      if (!p.votedTargetId) {
        markDead(room, p, `[${p.username}] was eliminated due to AFK (did not vote).`);
      } else if (p.votedTargetId !== p.id) {
        if (voteCounts[p.votedTargetId] !== undefined) {
          const voteWeight = (room.activeAbilities['john_wick'] && p.character === 'john_wick') ? 2 : 1;
          voteCounts[p.votedTargetId] += voteWeight;
        }
      }
    });

    const activeSurvivors = getAlivePlayers(room);
    const topVoteIds = Object.entries(voteCounts)
      .filter(([targetId, count]) => {
        const targetPlayer = getPlayerById(room, targetId);
        return Boolean(targetPlayer && targetPlayer.isAlive && count > 0);
      })
      .sort((a, b) => b[1] - a[1]);

    const maxVotes = topVoteIds.length > 0 ? topVoteIds[0][1] : 0;
    const highestVotedIds = topVoteIds.filter(([, count]) => count === maxVotes).map(([targetId]) => targetId);

    if (highestVotedIds.length === 0) {
      if (activeSurvivors.length > 0) {
        activeSurvivors.forEach((player) => {
          markDead(room, player, `[${player.username}] was eliminated because no top-vote target was established.`);
        });
      }
    } else {
      const topTargetSet = new Set(highestVotedIds);
      const ambushQueue = [];

      activeSurvivors.forEach((player) => {
        const votedTopTarget = player.votedTargetId && topTargetSet.has(player.votedTargetId);
        const selfAmbushOnTopTarget = topTargetSet.has(player.id) && player.votedTargetId === player.id;
        if (!votedTopTarget && !selfAmbushOnTopTarget) {
          markDead(room, player, `[${player.username}] was eliminated for not voting with the top-vote crowd.`);
        }
      });

      highestVotedIds.forEach((targetId) => {
        const victim = getPlayerById(room, targetId);
        if (!victim || !victim.isAlive) return;

        if (victim.votedTargetId === victim.id) {
          const voters = getAmbushCandidates(room, targetId);
          room.rawLogs.push({ id: generateId(), fullText: `[${victim.username}] activated Ambush Counter and survived the vote.`, logType: 'log-system' });

          if (voters.length > 0) {
            ambushQueue.push({
              victimId: victim.id,
              victimName: victim.username,
              candidateIds: voters.map((p) => p.id)
            });
          } else {
            room.rawLogs.push({
              id: generateId(),
              fullText: `[${victim.username}] had no eligible voters to eliminate with Ambush.`,
              logType: 'log-system'
            });
          }
        } else {
          markDead(room, victim, `[${victim.username}] was eliminated by top vote (${maxVotes} votes).`);
          
          if (room.activeAbilities['anton_chigurh'] && victim.character === 'anton_chigurh') {
             const voters = livingPlayers.filter(p => p.votedTargetId === victim.id && p.id !== victim.id);
             applyAntonChigurhSurvival(room, victim, voters, markDead, generateId);
          }
        }
      });

      if (ambushQueue.length > 0) {
        room.ambushQueue = ambushQueue;
        startNextAmbushResolution(roomId);
        return;
      }
    }

    finalizeRoundState(roomId);
  };

  const processDuelResults = (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    const duelists = getAlivePlayers(room);
    duelists.forEach((player) => {
      if (!player.duelChoice) {
        markDead(room, player, `[${player.username}] was eliminated due to AFK (did not submit duel choice).`);
      }
    });

    let survivors = getAlivePlayers(room);
    if (survivors.length === 0) {
      room.rawLogs.push({
        id: generateId(),
        fullText: 'Both duelists were eliminated due to AFK. The center gold bags remain for the next round.',
        logType: 'log-system'
      });
      room.roundEndSummary.push('Both duelists were eliminated due to AFK. The center gold bags remain.');
      transitionToRoundEnd(roomId);
      return;
    }

    if (survivors.length === 1) {
      const loneSurvivor = survivors[0];
      room.rawLogs.push({
        id: generateId(),
        fullText: `[${loneSurvivor.username}] survived the duel and claimed all center gold bags.`,
        logType: 'log-system'
      });
      settleCenterGoldForDuel(room, loneSurvivor, CENTER_GOLD_TARGET, 'survival');
      room.roundEndSummary.push(`[${loneSurvivor.username}] won ${CENTER_GOLD_TARGET} bags of gold because they were the lone survivor.`);
      transitionToRoundEnd(roomId);
      return;
    }

    const [a, b] = survivors;
    const aChoice = a.duelChoice;
    const bChoice = b.duelChoice;

    room.rawLogs.push({
      id: generateId(),
      fullText: `Duel reveal: [${a.username}] chose ${aChoice}; [${b.username}] chose ${bChoice}.`,
      logType: 'log-system'
    });

    if (aChoice === 'thief' && bChoice === 'thief') {
      room.rawLogs.push({
        id: generateId(),
        fullText: 'Both duelists chose Thief. The center gold bags remain for the next round.',
        logType: 'log-system'
      });
      room.roundEndSummary.push('Both duelists chose Thief. The center gold bags remain.');
      transitionToRoundEnd(roomId);
      return;
    }

    const resolveDuelPayouts = (choiceA, choiceB) => {
      if (choiceA === 'thief' && choiceB === 'partner') return [4, 0];
      if (choiceA === 'partner' && choiceB === 'thief') return [0, 4];
      if (choiceA === 'thief' && choiceB === 'content') return [3, 1];
      if (choiceA === 'content' && choiceB === 'thief') return [1, 3];
      if (choiceA === 'partner' && choiceB === 'partner') return [2, 2];
      if (choiceA === 'partner' && choiceB === 'content') return [3, 1];
      if (choiceA === 'content' && choiceB === 'partner') return [1, 3];
      if (choiceA === 'content' && choiceB === 'content') return [1, 1];
      return [0, 0];
    };

    const [aPayout, bPayout] = resolveDuelPayouts(aChoice, bChoice);

    settleCenterGoldForDuel(room, a, aPayout, `duel ${aChoice} vs ${bChoice}`);
    settleCenterGoldForDuel(room, b, bPayout, `duel ${bChoice} vs ${aChoice}`);

    room.roundEndSummary.push(`[${a.username}] won ${aPayout} bags of gold (played ${aChoice} in the duel).`);
    room.roundEndSummary.push(`[${b.username}] won ${bPayout} bags of gold (played ${bChoice} in the duel).`);
    transitionToRoundEnd(roomId);
  };

  socket.on('start_game', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room || room.status !== 'lobby') return;

    room.players.forEach((p) => {
      p.isAlive = true;
      p.score = 0;
      p.focusTargets = [];
      p.focusLocked = false;
      p.votedTargetId = null;
      p.duelChoice = null;
      p.abilityUsed = false;
      p.abilitySelectionSubmitted = false;
    });

    room.status = 'playing';
    room.phase = 'ability_selection';
    room.timer = 10;
    room.lastVoters = [];
    room.centerGold = [];
    room.activeAbilities = {};
    room.roundEndSummary = [];
    room.goldDeck = createGoldDeck();
    clearAmbushResolution(room);
    room.gameOverMessage = null;
    room.gameOverWinnerId = null;
    room.gameOverWinnerName = null;
    room.gameOverWinnerScore = null;
    ensureCenterGold(room);
    room.rawLogs = [{ id: generateId(), fullText: 'The game of Tabani Plus has started. Ability Selection Phase.', logType: 'log-system' }];

    runTicker(roomId);
    broadcastState(roomId);
  });

  socket.on('submit_focus', ({ roomId, playerId, targets }) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'vision_focus') return;
    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.isAlive) return;

    if (room.activeAbilities['hannibal'] && player.character === 'hannibal') {
      // Hannibal sees everyone
      player.focusTargets = room.players.filter(p => p.id !== playerId).map(p => p.id);
      player.focusLocked = true;
      broadcastState(roomId);
      return;
    }

    const focusPool = new Set(room.players.filter((p) => p.id !== playerId).map((p) => p.id));
    const validTargets = uniqueIds(Array.isArray(targets) ? targets : []).filter((id) => focusPool.has(id));
    if (validTargets.length > MAX_FOCUS_TARGETS) return;

    player.focusTargets = validTargets;
    player.focusLocked = true;
    broadcastState(roomId);
  });

  socket.on('fire_live_signal', ({ roomId, playerId, type, targetId, message, pointTargetId }) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'signal_phase') return;
    if (!SIGNAL_TYPES.has(type)) return;

    const actor = room.players.find(p => p.id === playerId);
    if (!actor || !actor.isAlive) return;
    
    const { targetId: finalTargetId, signalType: finalType, pointTargetId: finalPointTarget } = applyJokerChaos(room, actor.id, targetId, type, pointTargetId);
    
    const target = room.players.find(p => p.id === finalTargetId);
    if (!target || !target.isAlive || actor.id === target.id) return;

    let hiddenData = null;
    if (finalType === 'whisper') {
      const cleanMessage = typeof message === 'string' ? message.trim().slice(0, 120) : '';
      hiddenData = `"${cleanMessage || '...'}"`;
    } else if (finalType === 'point') {
      if (!finalPointTarget) return;
      const pTarget = room.players.find(p => p.id === finalPointTarget);
      if (!pTarget || !pTarget.isAlive || pTarget.id === actor.id || pTarget.id === target.id) return;
      hiddenData = `Pointed at: [${pTarget.username}]`;
    }
    
    room.rawLogs.push({
      id: generateId(),
      createdAt: Date.now(),
      type: 'signal',
      fromId: actor.id,
      toId: target.id,
      actorName: actor.username,
      targetName: target.username,
      signalType: finalType,
      hiddenData: hiddenData
    });
    
    // Hannibal intercept happens via broadcast logic automatically if he focuses on everyone!
    // We already set his focusTargets to everyone in submit_focus.

    broadcastState(roomId);
  });

  socket.on('submit_vote', ({ roomId, playerId, targetId }) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'voting') return;
    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.isAlive) return;

    const target = room.players.find(p => p.id === targetId && p.isAlive);
    if (!target) return;

    player.votedTargetId = targetId;
    broadcastState(roomId);
  });

  socket.on('submit_duel_choice', ({ roomId, playerId, choice }) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'duel') return;
    if (!DUEL_CHOICES.has(choice)) return;

    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive) return;

    player.duelChoice = choice;
    
    // Professor real-time sync
    if (room.activeAbilities['professor']) {
      const opponent = room.players.find(p => p.isAlive && p.id !== playerId);
      if (opponent && opponent.character === 'professor') {
        io.to(opponent.socketId).emit('opponent_duel_update', { choice });
      }
    }

    broadcastState(roomId);
  });

  socket.on('submit_ambush_choice', ({ roomId, playerId, targetId }) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'ambush_resolution' || !room.pendingAmbush) return;
    if (room.pendingAmbush.victimId !== playerId) return;

    const victim = getPlayerById(room, playerId);
    const candidateIds = room.pendingAmbush.candidateIds || [];
    if (!victim || !victim.isAlive || !candidateIds.includes(targetId)) return;

    // Jigsaw check
    if (room.activeAbilities['jigsaw']) {
      room.rawLogs.push({
        id: generateId(),
        fullText: `[${victim.username}] fell into Jigsaw's Trap! Ambush turns into suicide.`,
        logType: 'log-danger'
      });
      markDead(room, victim, `[${victim.username}] committed suicide by playing an Ambush.`);
      clearAmbushResolution(room);
      startNextAmbushResolution(roomId);
      broadcastState(roomId);
      return;
    }

    resolveAmbushChoice(roomId, targetId, false);
  });

  socket.on('submit_ability_choice', ({ roomId, playerId, abilityId }) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'ability_selection') return;
    
    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.isAlive) return;

    if (abilityId) {
      if (player.abilityUsed) {
        socket.emit('error_message', 'You have already used your ability this game.');
        return;
      }
      player.abilityUsed = true;
      room.activeAbilities[player.character] = true;
    }

    player.abilitySelectionSubmitted = true;
    
    // Check if everyone has submitted
    const livingPlayers = room.players.filter(p => p.isAlive);
    const allSubmitted = livingPlayers.every(p => p.abilitySelectionSubmitted);
    
    if (allSubmitted) {
      room.timer = 0;
    }

    broadcastState(roomId);
  });
};
