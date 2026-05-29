<template>
  <div class="characters-grid">
    <h4>Choose Your Character:</h4>
    <div class="scrollable-container">
      <div class="grid">
        <button 
          v-for="char in allCharacters" 
          :key="char.id"
          :disabled="isCharacterTaken(char.id) && myCharacter !== char.id"
          :class="{ 'taken': isCharacterTaken(char.id), 'my-choice': myCharacter === char.id }"
          :style="myCharacter === char.id ? { backgroundColor: char.color, borderColor: char.color, color: '#000' } : {}"
          @click="$emit('select', char.id)"
        >
          <span :style="(!isCharacterTaken(char.id) || myCharacter === char.id) ? { color: myCharacter === char.id ? '#000' : char.color, fontWeight: 'bold' } : {}">
            {{ char.name }}
          </span>
          <span v-if="isCharacterTaken(char.id) && myCharacter !== char.id" class="taken-label">
            (Taken)
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps(['roomData', 'playerId', 'allCharacters']);
defineEmits(['select']);

const myCharacter = computed(() => {
  const me = props.roomData.players?.find(p => p.id === props.playerId);
  return me ? me.character : null;
});

const isCharacterTaken = (charId) => {
  return props.roomData.players?.some(p => p.character === charId) || false;
};
</script>

<style scoped>
.characters-grid { flex: 1.4; display: flex; flex-direction: column; overflow: hidden; }
h4 { margin: 0 0 12px 0; }
.scrollable-container { flex: 1; overflow-y: auto; padding-right: 4px; }

.grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
button {
  background: #26262b;
  border: 1px solid #3f3f46;
  height: 55px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  transition: 0.1s;
}
button:hover:not(:disabled) { border-color: #71717a; background: #2d2d34; }
button.taken { background: #141416; border-color: #27272a; color: #52525b; cursor: not-allowed; }
button.my-choice { font-weight: bold; }
.taken-label { font-size: 0.7rem; color: #52525b; margin-top: 1px; }
</style>