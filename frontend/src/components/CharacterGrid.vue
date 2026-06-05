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
          @mouseenter="onHover(char.id, $event)"
          @mousemove="onMove"
          @mouseleave="onLeave"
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

    <Teleport to="body">
      <div 
        class="ability-tooltip-global" 
        v-if="hoveredCharId && ABILITIES[getAbilityId(hoveredCharId)]"
        :style="{ top: tooltipY + 'px', left: tooltipX + 'px', borderColor: hoveredCharColor, '--char-color': hoveredCharColor }"
      >
        <strong :style="{ color: hoveredCharColor }">{{ ABILITIES[getAbilityId(hoveredCharId)].name }}</strong>
        <span>{{ ABILITIES[getAbilityId(hoveredCharId)].description }}</span>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { ABILITIES } from '../config/abilities.js';

const props = defineProps(['roomData', 'playerId', 'allCharacters']);
defineEmits(['select']);

const myCharacter = computed(() => {
  const me = props.roomData.players?.find(p => p.id === props.playerId);
  return me ? me.character : null;
});

const isCharacterTaken = (charId) => {
  return props.roomData.players?.some(p => p.character === charId) || false;
};

import { ref } from 'vue';

const hoveredCharId = ref(null);
const tooltipX = ref(0);
const tooltipY = ref(0);

const onHover = (charId, e) => {
  hoveredCharId.value = charId;
  updateTooltipPos(e);
};

const onMove = (e) => {
  if (hoveredCharId.value) {
    updateTooltipPos(e);
  }
};

const onLeave = () => {
  hoveredCharId.value = null;
};

const updateTooltipPos = (e) => {
  tooltipX.value = e.clientX;
  tooltipY.value = e.clientY - 15; // slightly above cursor
};

const getAbilityId = (charId) => {
  const char = props.allCharacters?.find(c => c.id === charId);
  return char ? char.abilityId : null;
};

const hoveredCharColor = computed(() => {
  if (!hoveredCharId.value) return '#a855f7';
  const char = props.allCharacters?.find(c => c.id === hoveredCharId.value);
  return char ? char.color : '#a855f7';
});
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

button { position: relative; }
.ability-tooltip-global {
  position: fixed;
  transform: translate(-50%, -100%);
  background: rgba(0, 0, 0, 0.95);
  color: #fff;
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 0.8rem;
  width: max-content;
  max-width: 250px;
  text-align: left;
  z-index: 9999;
  border: 1px solid;
  pointer-events: none;
  box-shadow: 0 4px 16px rgba(0,0,0,0.6);
  backdrop-filter: blur(4px);
}
.ability-tooltip-global strong { display: block; margin-bottom: 4px; font-size: 0.9rem; }
</style>