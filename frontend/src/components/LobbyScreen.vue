<template>
  <div class="lobby-box">
    <div class="lobby-header">
      <h3>
        Room Code: <span class="room-code">{{ currentRoomId }}</span>
        <button @click="$emit('copy-code')" class="copy-btn"><Clipboard :size="14" /> Code</button>
        <button @click="$emit('copy-link')" class="copy-btn"><Link2 :size="14" /> Link</button>
        <button @click="$emit('leave-room')" class="leave-btn"><LogOut :size="14" /> Leave</button>
      </h3>
      <p>Share this room with your friends. ({{ roomData.players?.length }}/8 Players)</p>
    </div>

    <div class="lobby-main">
      <PlayerList :roomData="roomData" :playerId="playerId" :allCharacters="allCharacters" />

      <CharacterGrid 
        :roomData="roomData" 
        :playerId="playerId" 
        :allCharacters="allCharacters" 
        @select="(id) => $emit('select-character', id)" 
      />
    </div>

    <div class="lobby-footer" v-if="roomData.creatorId === playerId">
      <button class="start-btn" :disabled="roomData.players?.length < 4 || hasUnselectedPlayers" @click="$emit('start-match')">
        <Rocket :size="16" /> Start Game
      </button>
      <p v-if="roomData.players?.length < 4" class="hint">Minimum of 4 players required to start.</p>
      <p v-else-if="hasUnselectedPlayers" class="hint">All players must select a character first.</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Clipboard, Link2, LogOut, Rocket } from 'lucide-vue-next';
import PlayerList from './PlayerList.vue';
import CharacterGrid from './CharacterGrid.vue';

const props = defineProps(['currentRoomId', 'roomData', 'playerId', 'allCharacters']);
defineEmits(['copy-code', 'copy-link', 'select-character', 'start-match', 'leave-room']);

const hasUnselectedPlayers = computed(() => {
  return props.roomData.players?.some(p => !p.character) || false;
});
</script>

<style scoped>
.lobby-box {
  background: #1a1a1e;
  border: 1px solid #2d2d34;
  border-radius: 12px;
  padding: 25px;
  width: 100%;
  max-width: 800px;
  max-height: 90vh; /* Keeps it within the bounds of the viewport screen */
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 25px rgba(0,0,0,0.5);
}
.lobby-header p { margin: 5px 0 0 0; color: #a1a1aa; font-size: 0.9rem; }
.room-code { color: #ef4444; font-family: monospace; font-size: 1.3rem; margin-right: 10px; background: #2d2d34; padding: 2px 8px; border-radius: 4px; }
.copy-btn { background: #27272a; color: #e4e4e7; border: 1px solid #3f3f46; padding: 4px 10px; font-size: 0.8rem; margin-left: 5px; border-radius: 4px; cursor: pointer; }
.copy-btn, .leave-btn, .start-btn { display: inline-flex; align-items: center; gap: 6px; }
.copy-btn:hover { background: #3f3f46; }

.leave-btn {
  background: #451a1a;
  color: #f87171;
  border: 1px solid #7f1d1d;
  padding: 4px 10px;
  font-size: 0.8rem;
  margin-left: 5px;
  border-radius: 4px;
  cursor: pointer;
  transition: 0.2s;
}
.leave-btn:hover {
  background: #991b1b;
  color: white;
}

.lobby-main { display: flex; gap: 20px; margin-top: 20px; flex: 1; overflow: hidden; }

.lobby-footer { margin-top: 20px; border-top: 1px solid #2d2d34; padding-top: 15px; text-align: center; }
.start-btn { width: 100%; font-size: 1.1rem; background: #22c55e; color: black; padding: 12px; border-radius: 6px; font-weight: bold; border: none; cursor: pointer; }
.start-btn:disabled { background: #14532d; color: #4b5563; cursor: not-allowed; }
.hint { font-size: 0.85rem; color: #a1a1aa; margin-top: 6px; }
</style>
