export const ABILITIES = {
  joker: {
    id: 'chaos',
    name: 'Chaos',
    description: 'When used, all signals sent this round (winks, whispers, points) are randomized. No one can trust the Intel Log.',
    type: 'passive_round'
  },
  john_wick: {
    id: 'baba_yaga',
    name: 'Baba Yaga',
    description: 'During the voting phase, your vote counts as 2 votes instead of 1.',
    type: 'passive_round'
  },
  walter_white: {
    id: 'poison',
    name: 'Pure Chemistry',
    description: 'Poison the center gold this round. Anyone who wins gold this round will lose that amount instead (cannot go below 0).',
    type: 'passive_round'
  },
  tommy_shelby: {
    id: 'tax',
    name: 'By Order of the Peaky Blinders',
    description: 'At the end of this round, steal 1 gold from every player who has more than 0 gold.',
    type: 'passive_round'
  },
  professor: {
    id: 'the_plan',
    name: 'The Plan',
    description: 'If you enter a duel, you can see your opponent\'s choice in real-time and can change your choice until the timer ends.',
    type: 'passive_round'
  },
  jigsaw: {
    id: 'the_trap',
    name: 'The Trap',
    description: 'Any player who plays an Ambush this round will instantly commit suicide (eliminated).',
    type: 'passive_round'
  },
  anton_chigurh: {
    id: 'coin_toss',
    name: 'Call It',
    description: 'If you are eliminated by voting, you have a 50% chance to survive. If you survive, everyone who voted for you is eliminated instead.',
    type: 'passive_round'
  },
  hannibal: {
    id: 'mind_palace',
    name: 'Mind Palace',
    description: 'During this round, you Vision Lock EVERYONE automatically. You will see every signal sent by anyone.',
    type: 'passive_round'
  }
};
