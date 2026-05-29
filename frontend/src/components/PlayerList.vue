<template>
  <div class="players-list">
    <h4>Players Present:</h4>
    <div class="scrollable-container">
      <ul>
        <li v-for="player in roomData.players" :key="player.id" :class="{ 'is-me': player.id === playerId }">
          <div class="col left-col">
            <span class="name">{{ player.username }}</span>
          </div>
          
          <div class="col center-col">
            <Crown v-if="roomData.creatorId === player.id" class="leader-crown" title="Room Host" :size="16" />
          </div>
          
          <div class="col right-col">
            <span 
              class="char-tag" 
              v-if="player.character" 
              :style="{ backgroundColor: getCharacterColor(player.character) }"
            >
              {{ getCharacterName(player.character) }}
            </span>
            <span class="char-tag waiting" v-else>Selecting...</span>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { Crown } from 'lucide-vue-next';

const props = defineProps(['roomData', 'playerId', 'allCharacters']);

const getCharacterName = (charId) => {
  return props.allCharacters.find(c => c.id === charId)?.name || '';
};

const getCharacterColor = (charId) => {
  return props.allCharacters.find(c => c.id === charId)?.color || '#52525b';
};
</script>

<style scoped>
.players-list { flex: 1; background: #232329; padding: 15px; border-radius: 8px; border: 1px solid #2d2d34; display: flex; flex-direction: column; overflow: hidden; }
h4 { margin: 0 0 12px 0; }
.scrollable-container { flex: 1; overflow-y: auto; }

ul { list-style: none; padding: 0; margin: 0; }
li {
  padding: 10px 12px;
  background: #1a1a1e;
  margin-bottom: 8px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  height: 40px;
  box-sizing: border-box;
}
.is-me { border-left: 4px solid #ef4444; }

/* 3-Column Structured Layout Grid */
.col { display: flex; align-items: center; }
.left-col { flex: 1; justify-content: flex-start; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.center-col { width: 40px; justify-content: center; font-size: 1.1rem; }
.right-col { flex: 1; justify-content: flex-end; }
.leader-crown { color: #fbbf24; }

.char-tag { font-size: 0.75rem; font-weight: bold; padding: 4px 8px; border-radius: 4px; color: #000; text-align: center; max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.char-tag.waiting { color: #71717a; background: transparent; font-weight: normal; padding: 0; }
</style>
