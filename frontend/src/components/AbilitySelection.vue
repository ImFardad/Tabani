<template>
  <div class="ability-overlay">
    <div class="ability-container" :style="{ '--char-color': charColor }">
      <div class="timer-banner" :class="{ 'danger-timer': roomData.timer <= 5 }">
        <Clock3 class="clock-icon" :size="18" />
        <span class="timer-val">{{ roomData.timer }}s remaining</span>
      </div>
      <h2>Select Ability</h2>
      <p class="subtitle">Choose an ability to activate for this round, or skip. You can only use one ability per game.</p>
      
      <div v-if="me?.abilityUsed" class="used-warning">
        You have already used your ability this game!
      </div>
      
      <div class="abilities-list">
        <button 
          v-for="ability in availableAbilities" 
          :key="ability.id"
          class="ability-item"
          :class="{ 'is-selected': selectedAbility === ability.id }"
          @click="selectedAbility = ability.id"
          :disabled="me?.abilityUsed"
        >
          <div class="ability-header">
            <h4>{{ ability.name }}</h4>
            <span class="type-badge">{{ ability.type.replace('_', ' ').toUpperCase() }}</span>
          </div>
          <p class="ability-desc">{{ ability.description }}</p>
        </button>
      </div>

      <div class="actions">
        <button class="skip-btn" @click="submit(null)">Skip (Save for later)</button>
        <button 
          class="confirm-btn" 
          :disabled="!selectedAbility || me?.abilityUsed" 
          @click="submit(selectedAbility)"
        >
          Activate Ability
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { Clock3 } from 'lucide-vue-next';
import { ABILITIES } from '../config/abilities.js';

const props = defineProps(['roomData', 'playerId', 'allCharacters']);
const emit = defineEmits(['submit']);

const me = computed(() => props.roomData.players?.find(p => p.id === props.playerId));
const selectedAbility = ref(null);

const availableAbilities = computed(() => {
  if (!me.value?.character) return [];
  const charDef = props.allCharacters.find(c => c.id === me.value.character);
  if (!charDef || !charDef.abilityId || !ABILITIES[charDef.abilityId]) return [];
  return [ABILITIES[charDef.abilityId]];
});

const charColor = computed(() => {
  if (!me.value?.character) return '#a855f7';
  const charDef = props.allCharacters.find(c => c.id === me.value.character);
  return charDef ? charDef.color : '#a855f7';
});

const submit = (abilityId) => {
  emit('submit', abilityId);
};
</script>

<style scoped>
.ability-overlay {
  position: absolute;
  inset: 0;
  background: rgba(7, 10, 17, 0.85);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  padding: 24px;
}

.ability-container {
  width: min(600px, 100%);
  background: #16161a;
  border: 1px solid #2b313d;
  border-radius: 16px;
  padding: 30px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
  display: flex;
  flex-direction: column;
  gap: 20px;
}

h2 { margin: 0; color: #f1f5f9; font-size: 1.8rem; text-align: center; }
.subtitle { margin: 0; color: #94a3b8; text-align: center; font-size: 0.95rem; }

.used-warning {
  background: #451a1a;
  color: #f87171;
  border: 1px solid #7f1d1d;
  padding: 10px;
  border-radius: 8px;
  text-align: center;
  font-weight: bold;
}

.abilities-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ability-item {
  background: #1c1c24;
  border: 2px solid #2d2d3d;
  border-radius: 12px;
  padding: 16px;
  text-align: left;
  cursor: pointer;
  transition: 0.2s;
  color: #cbd5e1;
}

.ability-item:hover:not(:disabled) {
  border-color: #475569;
  background: #24242e;
}

.ability-item.is-selected {
  border-color: var(--char-color);
  background: color-mix(in srgb, var(--char-color) 10%, #1c1c24);
}

.ability-item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ability-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.ability-header h4 {
  margin: 0;
  font-size: 1.2rem;
  color: var(--char-color);
}

.type-badge {
  background: #1e293b;
  color: #94a3b8;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: bold;
}

.ability-desc {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.5;
  color: #94a3b8;
}

.actions {
  display: flex;
  gap: 12px;
  margin-top: 10px;
}

.actions button {
  flex: 1;
  padding: 14px;
  border-radius: 8px;
  font-weight: bold;
  font-size: 1rem;
  cursor: pointer;
  border: none;
  transition: 0.2s;
}

.skip-btn {
  background: #334155;
  color: #f8fafc;
}
.skip-btn:hover { background: #475569; }

.confirm-btn {
  background: var(--char-color);
  color: #fff;
}
.confirm-btn:hover:not(:disabled) { filter: brightness(0.85); }
.confirm-btn:disabled { background: #475569; color: #94a3b8; cursor: not-allowed; }

.timer-banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(30, 41, 59, 0.6);
  border: 1px solid #334155;
  padding: 8px 16px;
  border-radius: 9999px;
  align-self: center;
  font-weight: 600;
  color: #f1f5f9;
  font-size: 0.95rem;
  transition: all 0.3s ease;
}

.timer-banner.danger-timer {
  background: rgba(69, 26, 26, 0.7);
  border-color: #7f1d1d;
  color: #f87171;
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.85; transform: scale(0.97); }
}
</style>
