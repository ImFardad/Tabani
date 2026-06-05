export const applyTommyShelbyTax = (room, generateId) => {
  if (!room.activeAbilities['tommy_shelby']) return;
  const tommy = room.players.find(p => p.character === 'tommy_shelby');
  if (!tommy) return;

  let stolen = 0;
  room.players.forEach(p => {
    if (p.id !== tommy.id && p.score > 0) {
      p.score -= 1;
      stolen += 1;
    }
  });

  if (stolen > 0) {
    tommy.score += stolen;
    room.rawLogs.push({
      id: generateId(),
      fullText: `By order of the Peaky Blinders, Tommy Shelby collected a ${stolen} gold tax.`,
      logType: 'log-danger'
    });
  }
};

export const applyAntonChigurhSurvival = (room, antonPlayer, voters, markDead, generateId) => {
  // Returns true if Anton survived
  if (Math.random() > 0.5) {
    room.rawLogs.push({
      id: generateId(),
      fullText: `Anton Chigurh flipped Heads and survived the vote!`,
      logType: 'log-danger'
    });
    
    // Revive Anton
    antonPlayer.isAlive = true;
    
    // Kill voters
    voters.forEach(voter => {
      if (voter.isAlive) {
        markDead(room, voter, `[${voter.username}] was eliminated by Anton Chigurh's coin toss.`);
      }
    });
    return true;
  } else {
    room.rawLogs.push({
      id: generateId(),
      fullText: `Anton Chigurh flipped Tails... and accepted his fate.`,
      logType: 'log-system'
    });
    return false;
  }
};

export const applyJokerChaos = (room, actorId, originalTargetId, originalSignalType, originalPointTargetId = null) => {
  if (!room.activeAbilities['joker']) {
    return {
      targetId: originalTargetId,
      signalType: originalSignalType,
      pointTargetId: originalPointTargetId
    };
  }

  // Pick a random signal type
  const types = ['wink', 'whisper', 'point'];
  const signalType = types[Math.floor(Math.random() * types.length)];

  // Pick a random target (must be alive and not actor)
  const possibleTargets = room.players.filter(p => p.isAlive && p.id !== actorId);
  const targetId = possibleTargets.length > 0
    ? possibleTargets[Math.floor(Math.random() * possibleTargets.length)].id
    : originalTargetId;

  let pointTargetId = originalPointTargetId;
  if (signalType === 'point') {
    // Pick a random point target (must be alive, not actor, and not target)
    const possiblePointTargets = room.players.filter(p => p.isAlive && p.id !== actorId && p.id !== targetId);
    pointTargetId = possiblePointTargets.length > 0
      ? possiblePointTargets[Math.floor(Math.random() * possiblePointTargets.length)].id
      : null;
  }

  return { targetId, signalType, pointTargetId };
};
