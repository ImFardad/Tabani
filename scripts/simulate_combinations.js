import { rooms, createGameRoom, forceTimerEnd } from './mockEnv.js';

const characters = ['joker', 'john_wick', 'walter_white', 'tommy_shelby', 'professor', 'jigsaw', 'anton_chigurh', 'hannibal'];

function getCombinations(arr, size) {
  const result = [];
  function helper(start, combo) {
    if (combo.length === size) {
      result.push([...combo]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]);
      helper(i + 1, combo);
      combo.pop();
    }
  }
  helper(0, []);
  return result;
}

function runSimulatedRound(activeAbilities) {
  const { room, sockets, roomId } = createGameRoom();
  
  console.log(`\n======================================================`);
  console.log(`[SIMULATION] Starting Round with Active Abilities: ${activeAbilities.join(', ') || 'None'}`);
  console.log(`======================================================`);

  // 1. Start game
  sockets[0].trigger('start_game', { roomId });

  let iterations = 0;
  while (room.phase !== 'round_end' && room.phase !== 'game_over' && iterations < 50) {
    iterations++;
    if (room.phase === 'ability_selection') {
      for (let i = 0; i < room.players.length; i++) {
        const p = room.players[i];
        if (p.isAlive) {
          const wantActive = activeAbilities.includes(p.character);
          const abilityId = wantActive ? p.character : null;
          sockets[i].trigger('submit_ability_choice', { roomId, playerId: p.id, abilityId });
        }
      }
      forceTimerEnd(roomId);
    } 
    else if (room.phase === 'vision_focus') {
      const alivePlayers = room.players.filter(p => p.isAlive);
      for (let i = 0; i < room.players.length; i++) {
        const p = room.players[i];
        if (p.isAlive) {
          const others = alivePlayers.filter(o => o.id !== p.id);
          const targets = others.slice(0, 2).map(o => o.id);
          sockets[i].trigger('submit_focus', { roomId, playerId: p.id, targets });
        }
      }
      forceTimerEnd(roomId);
    } 
    else if (room.phase === 'signal_phase') {
      const alive = room.players.filter(p => p.isAlive);
      if (alive.length >= 2) {
        const idx0 = room.players.findIndex(p => p.id === alive[0].id);
        const idx1 = room.players.findIndex(p => p.id === alive[1].id);
        sockets[idx0].trigger('fire_live_signal', { roomId, playerId: alive[0].id, type: 'whisper', targetId: alive[1].id, message: 'Hello!' });
      }
      if (alive.length >= 3) {
        const idx2 = room.players.findIndex(p => p.id === alive[2].id);
        const idx0 = room.players.findIndex(p => p.id === alive[0].id);
        sockets[idx2].trigger('fire_live_signal', { roomId, playerId: alive[2].id, type: 'wink', targetId: alive[0].id });
      }
      if (alive.length >= 4) {
        const idx3 = room.players.findIndex(p => p.id === alive[3].id);
        const idx1 = room.players.findIndex(p => p.id === alive[1].id);
        const idx2 = room.players.findIndex(p => p.id === alive[2].id);
        sockets[idx3].trigger('fire_live_signal', { roomId, playerId: alive[3].id, type: 'point', targetId: alive[1].id, pointTargetId: alive[2].id });
      }
      forceTimerEnd(roomId);
    } 
    else if (room.phase === 'discussion') {
      forceTimerEnd(roomId);
    } 
    else if (room.phase === 'voting') {
      const currentAlive = room.players.filter(p => p.isAlive);
      for (let i = 0; i < room.players.length; i++) {
        const p = room.players[i];
        if (p.isAlive) {
          // Vote: first alive player self-ambushes, everyone else votes for them
          let voteTarget;
          if (p.id === currentAlive[0].id) {
            voteTarget = p.id;
          } else {
            voteTarget = currentAlive[0].id;
          }
          sockets[i].trigger('submit_vote', { roomId, playerId: p.id, targetId: voteTarget });
        }
      }
      forceTimerEnd(roomId);
    } 
    else if (room.phase === 'ambush_resolution') {
      while (room.phase === 'ambush_resolution' && room.pendingAmbush) {
        const victimId = room.pendingAmbush.victimId;
        const victimIndex = room.players.findIndex(p => p.id === victimId);
        const attackerId = room.pendingAmbush.candidateIds[0];
        sockets[victimIndex].trigger('submit_ambush_choice', { roomId, playerId: victimId, targetId: attackerId });
      }
    } 
    else if (room.phase === 'duel') {
      const duelists = room.players.filter(p => p.isAlive);
      if (duelists.length === 2) {
        const idx0 = room.players.findIndex(p => p.id === duelists[0].id);
        const idx1 = room.players.findIndex(p => p.id === duelists[1].id);
        sockets[idx0].trigger('submit_duel_choice', { roomId, playerId: duelists[0].id, choice: 'partner' });
        sockets[idx1].trigger('submit_duel_choice', { roomId, playerId: duelists[1].id, choice: 'thief' });
      }
      forceTimerEnd(roomId);
    }
  }

  // 8. Round End Phase
  if (room.phase === 'round_end') {
    forceTimerEnd(roomId);
  }

  // Print raw logs generated in this round
  console.log(`\n--- System Logs ---`);
  room.rawLogs.forEach(log => {
    if (log.fullText) {
      console.log(`[LOG] ${log.fullText}`);
    } else if (log.text) {
      console.log(`[LOG] ${log.text}`);
    } else if (log.type === 'signal') {
      let text = `[${log.actorName}] sent a secret ${log.signalType} signal to [${log.targetName}].`;
      if (log.hiddenData) text += ` (${log.hiddenData})`;
      console.log(`[LOG] ${text}`);
    }
  });

  // Print final player states
  console.log(`\n--- Player Scores & Status ---`);
  room.players.forEach(p => {
    console.log(`${p.username} (${p.character}): Score = ${p.score}, Alive = ${p.isAlive}, AbilityUsed = ${p.abilityUsed}`);
  });

  // Cleanup
  if (global.gameTimers[roomId]) {
    clearInterval(global.gameTimers[roomId]);
    delete global.gameTimers[roomId];
  }
  delete rooms[roomId];
}

// ----------------------------------------------------
// RUN COMBINATION SIMULATIONS
// ----------------------------------------------------

async function main() {
  console.log("Starting Combination Simulations...");

  // Part 1: First 8 rounds (individual ability activations in order)
  console.log("\n=================== PART 1: INDIVIDUAL ABILITY ACTIVATIONS ===================");
  for (let round = 1; round <= 8; round++) {
    const activeAb = characters[round - 1];
    runSimulatedRound([activeAb]);
  }

  // Part 2: All 2-player combinations (28 combinations)
  console.log("\n=================== PART 2: 2-PLAYER COMBINATIONS ===================");
  const combos2 = getCombinations(characters, 2);
  combos2.forEach((combo, idx) => {
    runSimulatedRound(combo);
  });

  // Part 3: All 3-player combinations (56 combinations)
  console.log("\n=================== PART 3: 3-PLAYER COMBINATIONS ===================");
  const combos3 = getCombinations(characters, 3);
  combos3.forEach((combo, idx) => {
    runSimulatedRound(combo);
  });

  console.log("\nAll Combination Simulations Finished!");
}

main().catch(console.error);
