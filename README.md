# Tabani

Tabani is a real-time online hidden-information card game built around bluffing, voting, ambushes, and score-driven gold collection.

Players join a room, choose characters, lock vision targets, exchange secret signals, vote to eliminate opponents, and duel for center gold bags. The match continues until one player exceeds the win threshold and becomes the final winner.

## Tabani Plus Expansion

Tabani Plus introduces a win condition of **100 gold bags** along with **unique character abilities** played during a new secret phase at the start of each round, and a comprehensive **Round End** summary phase.

## Features

- **Real-Time Multiplayer Rooms**: Powered by Socket.IO.
- **Secret Signal System**: Wink, whisper, and point actions with built-in scrambling under Joker's chaos.
- **Vision Lock Mechanic**: Observe hidden interactions of targeted players.
- **Secret Ability Selection Phase**: A secret 10-second phase to choose to activate character abilities.
- **Unique Character Abilities**: 8 distinct characters, each with their own passive or active round mechanics.
- **Round End Phase**: 10-second phase summarizing round payouts, winner's bag count, and played abilities.
- **Score Privacy**: Payouts are reported in "bags" (not exact coins) to protect player scores. Winner scores are only shown to the winner.
- **Intel Log Smart Scroll**: Auto-scroll is smart; scrolling up freezes auto-scrolling so you can read logs, and lock-on resumes when scrolling back to the bottom.
- **Headless Game Simulations**: Headless test suite to simulate individual/combination character abilities and 100 random games.

## Tech Stack

### Frontend
- Vue 3
- Vite
- Socket.IO Client
- lucide-vue-next

### Backend
- Node.js
- Express
- Socket.IO
- CORS

---

## Project Structure

```text
tabani/
  backend/
    config/
      abilities.js      # Character ability definitions
      characters.js     # Character metadata
    handlers/
      abilityMechanics.js # Backend mechanics for passive/active abilities
      gameHandler.js      # State machine and game loop
      roomHandler.js      # Room creation and management
    index.js
    package.json
  frontend/
    src/
      components/
        AbilitySelection.vue # Modal for ability choice
        GameScreen.vue       # Main playing screen
        LobbyScreen.vue      # Lobby and character selector
      package.json
  scripts/
    mockEnv.js               # Mock socket/timer environment for headless tests
    simulate_combinations.js # Combinatorial tests (1-way, 2-way, 3-way abilities)
    simulate_random_games.js # 100 randomized game runs
    simulation_results.txt   # Output statistics of the 100 game runs
  README.md
```

---

## Game Overview

Tabani is a social deduction card game with hidden information and round-based decision making.

### Core Flow of a Round:
1. **Ability Selection** (10s): Secretly choose to activate your character's ability or skip.
2. **Vision Focus**: Target specific players to spy on.
3. **Signal Phase**: Send secret signals (wink, whisper, point).
4. **Discussion**: Analyze signals and talk with other players.
5. **Voting**: Vote to eliminate suspicious players or self-ambush.
6. **Ambush Resolution**: Targets who self-ambushed counter-attack their voters.
7. **Duel Resolution**: If exactly 2 survivors remain, they duel using thief, partner, or content choices.
8. **Round End** (10s): Summarize who won what and list all active abilities played this round.

### Win Condition
The match ends when a player exceeds **100 gold**. The exact winning score is shown only to the winner, and the room returns to the lobby after 10 seconds.

### Gold Rules
- Each round starts with 4 center gold bags.
- Each bag has a hidden value of 3, 4, or 5 coins.
- If one player remains, that player takes all 4 bags.
- If nobody remains, the center gold stays for the next round.
- If 2 players remain, they enter a duel.

#### Duel Outcomes
- **Thief vs Partner**: Thief takes all 4 bags.
- **Thief vs Content**: Thief takes 3 bags, Content takes 1 bag.
- **Partner vs Partner**: Each player takes 2 bags.
- **Partner vs Content**: Partner takes 3 bags, Content takes 1 bag.
- **Thief vs Thief**: Nobody takes anything; all gold stays for the next round.
- **Content vs Content**: Each player takes 1 bag; 2 bags stay for the next round.

---

## Character Abilities

### 🃏 Joker (Chaos)
- **Passive Round**: When activated, all signals sent this round (winks, whispers, points) are randomized. No one can trust the Intel Log.

### 🔫 John Wick (Baba Yaga)
- **Passive Round**: During the voting phase, John Wick's vote carries double the weight (counts as 2 votes instead of 1).

### 🧪 Walter White (Pure Chemistry)
- **Passive Round**: Poison the center gold this round. Anyone who wins gold this round will lose that amount instead (cannot go below 0).

### 🎩 Tommy Shelby (Peaky Blinders Tax)
- **Passive Round**: At the end of the round (after gold distribution), Tommy Shelby steals 1 gold from every player (alive or dead) whose gold score is positive.

### 👨‍🏫 Professor (The Plan)
- **Passive Round**: If the Professor enters a duel, they can see their opponent's choice in real-time and change their choice until the timer ends.

### 🧩 Jigsaw (The Trap)
- **Passive Round**: Any player who plays an Ambush this round will instantly commit suicide (gets eliminated).

### 🪙 Anton Chigurh (Call It)
- **Passive Round**: If Anton is eliminated by voting, he has a 50% chance to survive. If he survives, everyone who voted for him is eliminated instead.

### 🧠 Hannibal (Mind Palace)
- **Passive Round**: Hannibal automatically Vision Locks every single player in the room, seeing all signals sent this round.

---

## Headless Game Simulations

You can run automated tests to check ability logic and game balance:

### 1. Ability Combination Tests
Simulates 93 custom rounds: 8 individual character tests, 28 2-way combinations, and 56 3-way combinations:
```bash
node scripts/simulate_combinations.js
```
The output logs will be printed to the console (or you can write them to a file: `node scripts/simulate_combinations.js > scripts/combination_results.txt`).

### 2. Random Match Simulation
Runs 100 complete randomized matches from lobby to victory, logging all actions and saving the statistics/win distribution in `scripts/simulation_results.txt`:
```bash
node scripts/simulate_random_games.js
```

---

## Local Development

### Install Dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd frontend
npm install
```

### Run Project
```bash
# Run Backend (http://localhost:3000)
cd backend
npm run dev

# Run Frontend (http://localhost:5173)
cd frontend
npm run dev
```

---

## Verification Before Committing

Verify code correctness using the commands below:
```bash
# Backend syntax checks
cd backend
node --check index.js
node --check handlers/gameHandler.js

# Frontend production compile check
cd frontend
npm run build
```
