import fs from 'fs';
import path from 'path';
import { rooms, createGameRoom, forceTimerEnd } from './mockEnv.js';

function simulateGame(gameIndex) {
  const { room, sockets, roomId } = createGameRoom();
  
  let output = `\n======================================================\n`;
  output += `GAME ${gameIndex} - ROOM ${roomId}\n`;
  output += `======================================================\n`;

  // Start game
  sockets[0].trigger('start_game', { roomId });

  let roundCounter = 0;
  const maxRounds = 30;

  while (room.status !== 'ended' && room.phase !== 'game_over' && roundCounter < maxRounds) {
    if (room.phase === 'ability_selection') {
      // 1. Ability Selection
      for (let i = 0; i < room.players.length; i++) {
        const p = room.players[i];
        if (p.isAlive && !p.abilityUsed) {
          // 20% chance to activate ability
          const activate = Math.random() < 0.2;
          const abilityId = activate ? p.character : null;
          sockets[i].trigger('submit_ability_choice', { roomId, playerId: p.id, abilityId });
        } else {
          sockets[i].trigger('submit_ability_choice', { roomId, playerId: p.id, abilityId: null });
        }
      }
      forceTimerEnd(roomId);
    } 
    else if (room.phase === 'vision_focus') {
      // 2. Focus Phase
      const alivePlayers = room.players.filter(p => p.isAlive);
      for (let i = 0; i < room.players.length; i++) {
        const p = room.players[i];
        if (p.isAlive) {
          // Focus on 1-3 random other alive players
          const others = alivePlayers.filter(o => o.id !== p.id);
          const focusCount = Math.floor(Math.random() * 3) + 1;
          const targets = [];
          for (let j = 0; j < focusCount && others.length > 0; j++) {
            const idx = Math.floor(Math.random() * others.length);
            targets.push(others.splice(idx, 1)[0].id);
          }
          sockets[i].trigger('submit_focus', { roomId, playerId: p.id, targets });
        }
      }
      forceTimerEnd(roomId);
    } 
    else if (room.phase === 'signal_phase') {
      // 3. Signal Phase
      const signalCount = Math.floor(Math.random() * 4) + 3;
      const signalTypes = ['wink', 'whisper', 'point'];
      for (let s = 0; s < signalCount; s++) {
        const alive = room.players.filter(p => p.isAlive);
        if (alive.length >= 2) {
          const actor = alive[Math.floor(Math.random() * alive.length)];
          const possibleTargets = alive.filter(o => o.id !== actor.id);
          const target = possibleTargets[Math.floor(Math.random() * possibleTargets.length)];
          const type = signalTypes[Math.floor(Math.random() * signalTypes.length)];
          
          let message = null;
          let pointTargetId = null;
          if (type === 'whisper') {
            message = `Secret msg ${s}`;
          } else if (type === 'point' && possibleTargets.length >= 2) {
            const validPts = possibleTargets.filter(o => o.id !== target.id);
            const pt = validPts[Math.floor(Math.random() * validPts.length)];
            pointTargetId = pt ? pt.id : null;
          }

          sockets[room.players.findIndex(p => p.id === actor.id)].trigger('fire_live_signal', {
            roomId,
            playerId: actor.id,
            type,
            targetId: target.id,
            message,
            pointTargetId
          });
        }
      }
      forceTimerEnd(roomId);
    } 
    else if (room.phase === 'discussion') {
      forceTimerEnd(roomId);
    } 
    else if (room.phase === 'voting') {
      // 4. Voting Phase
      const currentAlive = room.players.filter(p => p.isAlive);
      for (let i = 0; i < room.players.length; i++) {
        const p = room.players[i];
        if (p.isAlive) {
          // Vote for another random alive player (85% chance) or self-ambush (15% chance)
          const selfAmbush = Math.random() < 0.15;
          let voteTarget = p.id;
          if (!selfAmbush) {
            const others = currentAlive.filter(o => o.id !== p.id);
            if (others.length > 0) {
              voteTarget = others[Math.floor(Math.random() * others.length)].id;
            }
          }
          sockets[i].trigger('submit_vote', { roomId, playerId: p.id, targetId: voteTarget });
        }
      }
      forceTimerEnd(roomId); // Process voting results
    } 
    else if (room.phase === 'ambush_resolution') {
      // 5. Ambush Resolution
      while (room.phase === 'ambush_resolution' && room.pendingAmbush) {
        const victimId = room.pendingAmbush.victimId;
        const victimIndex = room.players.findIndex(p => p.id === victimId);
        const attackerId = room.pendingAmbush.candidateIds[Math.floor(Math.random() * room.pendingAmbush.candidateIds.length)];
        sockets[victimIndex].trigger('submit_ambush_choice', { roomId, playerId: victimId, targetId: attackerId });
      }
    } 
    else if (room.phase === 'duel') {
      // 6. Duel Phase
      const duelists = room.players.filter(p => p.isAlive);
      const duelChoices = ['partner', 'thief', 'content'];
      if (duelists.length === 2) {
        const idx0 = room.players.findIndex(p => p.id === duelists[0].id);
        const idx1 = room.players.findIndex(p => p.id === duelists[1].id);
        const choice0 = duelChoices[Math.floor(Math.random() * duelChoices.length)];
        const choice1 = duelChoices[Math.floor(Math.random() * duelChoices.length)];
        sockets[idx0].trigger('submit_duel_choice', { roomId, playerId: duelists[0].id, choice: choice0 });
        sockets[idx1].trigger('submit_duel_choice', { roomId, playerId: duelists[1].id, choice: choice1 });
      }
      forceTimerEnd(roomId); // Process duel results
    } 
    else if (room.phase === 'round_end') {
      // 7. Round End Phase
      roundCounter++;
      output += `\n--- END OF ROUND ${room.currentRound} ---\n`;
      forceTimerEnd(roomId); // Transition to next round or check winner
    }
  }

  // Collect raw logs of this game
  output += `\n--- Game Logs ---\n`;
  room.rawLogs.forEach(log => {
    if (log.fullText) {
      output += `[LOG] ${log.fullText}\n`;
    } else if (log.text) {
      output += `[LOG] ${log.text}\n`;
    } else if (log.type === 'signal') {
      let text = `[${log.actorName}] sent a secret ${log.signalType} signal to [${log.targetName}].`;
      if (log.hiddenData) text += ` (${log.hiddenData})`;
      output += `[LOG] ${text}\n`;
    }
  });

  output += `\n--- Final Game State ---\n`;
  output += `Winner: ${room.gameOverWinnerName || 'None'} (Score: ${room.gameOverWinnerScore || 'N/A'})\n`;
  if (room.gameOverMessage) output += `Reason: ${room.gameOverMessage}\n`;
  
  room.players.forEach(p => {
    output += `${p.username} (${p.character}): Score = ${p.score}, Alive = ${p.isAlive}, UsedAbility = ${p.abilityUsed}\n`;
  });

  const result = {
    output,
    winnerName: room.gameOverWinnerName,
    winnerScore: room.gameOverWinnerScore,
    roundsPlayed: roundCounter
  };

  // Cleanup
  if (global.gameTimers[roomId]) {
    clearInterval(global.gameTimers[roomId]);
    delete global.gameTimers[roomId];
  }
  delete rooms[roomId];

  return result;
}

async function main() {
  console.log("Starting 100 Random Game Simulations...");
  
  let fileContent = "======================================================\n";
  fileContent += "TABANI PLUS 100 RANDOM GAMES SIMULATION RESULTS\n";
  fileContent += "======================================================\n";

  let totalRounds = 0;
  const winnerCounts = {};

  for (let i = 1; i <= 100; i++) {
    const { output, winnerName, roundsPlayed } = simulateGame(i);
    fileContent += output;
    totalRounds += roundsPlayed;
    if (winnerName) {
      winnerCounts[winnerName] = (winnerCounts[winnerName] || 0) + 1;
    }
  }

  fileContent += `\n======================================================\n`;
  fileContent += `SUMMARY STATS OF 100 GAMES\n`;
  fileContent += `======================================================\n`;
  fileContent += `Total Rounds Played: ${totalRounds}\n`;
  fileContent += `Average Rounds Per Game: ${(totalRounds / 100).toFixed(2)}\n`;
  fileContent += `Winners distribution:\n`;
  Object.entries(winnerCounts).forEach(([name, count]) => {
    fileContent += `- ${name}: ${count} wins\n`;
  });

  const outputFilePath = path.join('scripts', 'simulation_results.txt');
  fs.writeFileSync(outputFilePath, fileContent, 'utf-8');
  console.log(`Simulation finished successfully! Results saved to ${outputFilePath}`);
}

main().catch(console.error);
