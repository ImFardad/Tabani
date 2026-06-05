<template>
  <div class="game-board" :class="{ 'ghost-spectator': !me?.isAlive }">
    <AbilitySelection 
      v-if="roomData.phase === 'ability_selection' && me?.isAlive && !me.abilitySelectionSubmitted" 
      :roomData="roomData" 
      :playerId="playerId" 
      :allCharacters="allCharacters" 
      @submit="submitAbilityChoice" 
    />
    
    <div class="board-header">
      <div class="meta-round">Round {{ roomData.currentRound }}</div>
      <div class="phase-display">
        <h2>Phase: <span class="phase-badge">{{ roomData.phase?.replace('_', ' ').toUpperCase() }}</span></h2>
      </div>
      <div class="resource-pills">
        <span class="resource-pill"><Coins :size="14" />Center Gold Bags {{ roomData.centerGoldCount ?? 0 }}</span>
        <span class="resource-pill"><HandCoins :size="14" />Your Gold {{ me?.score ?? 0 }}</span>
      </div>
      <div class="countdown-wrapper" :class="{ 'danger-timer': roomData.timer <= 5 }">
        <Clock3 class="clock-icon" :size="16" /> <span class="timer-digits">{{ roomData.timer }}s</span>
      </div>
      <div class="status-badge-panel">
        <span v-if="me?.isAlive" class="alive-status-indicator"><Circle :size="12" class="icon-inline" />ALIVE</span>
        <span v-else class="ghost-sub-tag"><Eye :size="12" class="icon-inline" />GHOST SPECTATOR OVERLAY</span>
      </div>
    </div>

    <div v-if="pendingPointActorId" class="point-selection-banner">
      <Crosshair :size="16" class="icon-inline" /> Select a third player to complete your Point signal...
      <button @click="pendingPointActorId = null" class="cancel-btn">Cancel</button>
    </div>

    <div class="board-layout">
      
      <div class="players-grid">
        <div 
          v-for="player in roomData.players" 
          :key="player.id" 
          class="player-card"
          :class="{ 
            'is-me': player.id === playerId, 
            'is-dead': !player.isAlive,
            'is-focused': isFocusMarked(player.id),
            'is-hovered': hoveredPlayerId === player.id,
            'is-vote-selected': roomData.phase === 'voting' && actionTargetId === player.id
          }"
          :style="{ '--char-color': getCharColor(player.character) }"
          @click="handleCardClick(player.id)"
          @mouseenter="hoveredPlayerId = player.id"
          @mouseleave="hoveredPlayerId = null"
        >
          <div class="status-indicator">
            <span class="badge" :class="player.isAlive ? 'alive-tag' : 'dead-tag'">
              <template v-if="player.isAlive">{{ player.statusText }}</template>
              <template v-else><Skull :size="12" class="icon-inline" />ELIMINATED</template>
            </span>
          </div>

          <div v-if="isFocusMarked(player.id)" class="vision-marker" title="Under Vision Focus">
            <Eye :size="28" />
          </div>
          <div class="card-info">
            <h4>{{ player.username }}</h4>
            <span class="char-name">{{ getCharName(player.character) }}</span>
            <div class="card-intel-icons">
              <Crosshair
                v-if="pendingPointActorId && canSelectPointTarget(player.id)"
                :size="13"
                class="intel-icon"
                title="Valid Point target"
              />
            </div>
          </div>

          <div v-if="showSignalHud(player)" class="signal-hud" :class="{ 'is-whispering': whisperTargetId === player.id }" @click.stop>
            
            <template v-if="whisperTargetId === player.id">
              <div class="whisper-input-container">
                <input v-model="whisperText" @keyup.enter="submitWhisper" placeholder="Type whisper..." autofocus />
                <button @click="submitWhisper" class="send-btn"><SendHorizontal :size="14" /></button>
              </div>
            </template>
            <template v-else>
              <button @click="fireSignal('wink', player.id)" class="sig-btn" title="Wink"><Smile :size="14" /></button>
              <button @click="triggerWhisper(player.id)" class="sig-btn" title="Whisper"><MessageSquareLock :size="14" /></button>
              <button @click="triggerPoint(player.id)" class="sig-btn" title="Point"><MousePointer2 :size="14" /></button>
            </template>

          </div>

          <div v-if="roomData.phase === 'voting' && me?.isAlive && !hasVoted" class="voting-hud" @click.stop>
            <button v-if="player.id === playerId" @click="dispatchVote(player.id)" class="vote-btn ambush-trigger">
              <ShieldAlert :size="14" /> Activate Ambush Counter
            </button>
            <button v-else-if="actionTargetId === player.id" @click="dispatchVote(player.id)" class="vote-btn execute-trigger">
              <Vote :size="14" /> Vote to Eliminate
            </button>
          </div>
        </div>
      </div>

      <div class="control-panel">
        <div class="panel-header">
          <h3>Intel Log</h3>
          <span v-if="!me?.isAlive" class="uncensored-banner"><TriangleAlert :size="12" class="icon-inline" />ALL CHANNELS UNLOCKED FOR GHOSTS</span>
        </div>

        <div class="logs-container" ref="logsContainer" @scroll="handleLogsScroll">
          <p
            v-for="log in roomData.logs"
            :key="log.id || Math.random()"
            class="log-entry"
            :class="[log.type, { 'log-highlighted': isLogHighlighted(log), 'log-dimmed': shouldDimLog(log) }]"
          >
            <component v-if="getLogIcon(log)" :is="getLogIcon(log)" :size="14" class="log-icon" />
            <span v-html="formatLogText(log.text)"></span>
            
            <template v-if="log.hiddenData && activeReveals[log.id]">
              <button 
                v-if="!activeReveals[log.id].expired && !activeReveals[log.id].revealed" 
                @click="revealLog(log.id)" 
                class="reveal-btn"
              >
                <Search :size="12" /> CLICK TO REVEAL
              </button>
              <span v-if="activeReveals[log.id].revealed" class="revealed-text">
                <ArrowRight :size="12" class="icon-inline" /> {{ log.hiddenData }}
              </span>
            </template>
          </p>
        </div>
        <span v-if="highlightedPlayer" class="highlight-badge">
          Tracking logs for {{ highlightedPlayer.username }}
        </span>

        <div class="action-footer-area" v-if="roomData.phase === 'vision_focus' && me?.isAlive && !hasLockedFocus">
          <div class="focus-counter">Targets Locked: {{ tempFocusTargets.length }} / 3</div>
          <button @click="confirmFocusTargets" class="action-confirm-btn"><Lock :size="14" />Lock Focus (0-3 targets)</button>
        </div>
        <div class="action-footer-area" v-else-if="roomData.phase === 'duel' && me?.isAlive">
          <div class="focus-counter">
            Choose any time before the timer ends. You can change your choice until the last second.
          </div>
          <div class="duel-actions">
            <button class="duel-btn" :class="{ 'is-selected': duelChoiceDraft === 'partner' }" @click="submitDuelChoice('partner')">
              <Handshake :size="14" />Partner
            </button>
            <button class="duel-btn" :class="{ 'is-selected': duelChoiceDraft === 'thief' }" @click="submitDuelChoice('thief')">
              <VenetianMask :size="14" />Thief
            </button>
            <button class="duel-btn" :class="{ 'is-selected': duelChoiceDraft === 'content' }" @click="submitDuelChoice('content')">
              <HandCoins :size="14" />Content
            </button>
          </div>
          <div class="duel-selection-hint">
            Current selection: <strong>{{ duelChoiceDraft ? duelChoiceDraft.toUpperCase() : 'NONE' }}</strong>
          </div>
          <div v-if="me?.character === 'professor' && roomData.activeAbilities['professor'] && opponentChoice" class="duel-selection-hint opponent-hint">
            The Plan activated: Opponent is currently selecting <strong>{{ opponentChoice.toUpperCase() }}</strong>
          </div>
        </div>
        <div class="action-footer-area" v-else-if="roomData.phase === 'ambush_resolution'">
          <div class="focus-counter">
            {{ isCurrentAmbushVictim ? `Choose one of your attackers. ${ambushCandidatePlayers.length} candidate(s) remain.` : 'Ambush resolution in progress.' }}
          </div>
          <div v-if="isCurrentAmbushVictim" class="ambush-actions">
            <button
              v-for="candidate in ambushCandidatePlayers"
              :key="candidate.id"
              class="ambush-btn"
              @click="submitAmbushChoice(candidate.id)"
            >
              <ShieldAlert :size="14" /> {{ candidate.username }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="isGameOver" class="game-over-overlay">
      <div class="game-over-card">
        <Trophy :size="30" class="game-over-icon" />
        <h2>Game Over</h2>
        <p class="game-over-message">{{ roomData.gameOverMessage || 'The match has ended.' }}</p>
        <p v-if="roomData.gameOverWinnerName" class="game-over-winner">
          Winner: <strong>{{ roomData.gameOverWinnerName }}</strong>
          <span v-if="roomData.gameOverWinnerId === playerId && roomData.gameOverWinnerScore !== null">({{ roomData.gameOverWinnerScore }} gold)</span>
        </p>
        <p class="game-over-countdown">Returning to lobby in {{ roomData.timer }}s</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import AbilitySelection from './AbilitySelection.vue';
import {
  ArrowRight,
  Circle,
  Clock3,
  Crosshair,
  Eye,
  Lock,
  MessageSquareLock,
  MousePointer2,
  Search,
  SendHorizontal,
  ShieldAlert,
  Skull,
  Smile,
  TriangleAlert,
  Vote,
  Activity,
  BadgeAlert,
  CircleCheck,
  Coins,
  Trophy,
  Swords,
  Handshake,
  VenetianMask,
  HandCoins
} from 'lucide-vue-next';

const props = defineProps(['roomData', 'playerId', 'allCharacters', 'socket']);

const actionTargetId = ref(null);
const tempFocusTargets = ref([]);
const logsContainer = ref(null);
const userIsScrolling = ref(false);
let scrollTimeout = null;

const handleLogsScroll = () => {
  if (!logsContainer.value) return;

  if (scrollTimeout) clearTimeout(scrollTimeout);

  const threshold = 30; // px
  const isAtBottom = logsContainer.value.scrollHeight - logsContainer.value.scrollTop - logsContainer.value.clientHeight < threshold;

  if (!isAtBottom) {
    // Manually scrolled up to read. Suspends auto-scroll indefinitely.
    userIsScrolling.value = true;
  } else {
    // Near the bottom. Lock back to auto-scroll after a short delay of inactivity.
    const isAtBottomStrict = logsContainer.value.scrollHeight - logsContainer.value.scrollTop - logsContainer.value.clientHeight < 10;
    if (isAtBottomStrict) {
      userIsScrolling.value = false;
    } else {
      userIsScrolling.value = true;
      scrollTimeout = setTimeout(() => {
        userIsScrolling.value = false;
        scrollToBottom();
      }, 2000);
    }
  }
};

const scrollToBottom = () => {
  if (logsContainer.value && !userIsScrolling.value) {
    logsContainer.value.scrollTop = logsContainer.value.scrollHeight;
  }
};

const whisperTargetId = ref(null);
const whisperText = ref('');
const pendingPointActorId = ref(null);
const hoveredPlayerId = ref(null);
const duelChoiceDraft = ref(null);
const opponentChoice = ref(null);

const activeReveals = ref({});
const signalIconMap = {
  wink: Smile,
  whisper: MessageSquareLock,
  point: MousePointer2
};
const logIconMap = {
  'log-danger': BadgeAlert,
  'log-success': CircleCheck,
  'log-vague': Activity,
  'log-system': Activity
};

const me = computed(() => props.roomData.players?.find(p => p.id === props.playerId));
const hasLockedFocus = computed(() => Boolean(me.value?.focusLocked) && props.roomData.phase === 'vision_focus');
const hasVoted = computed(() => Boolean(me.value?.votedSubmitted) && props.roomData.phase === 'voting');
const hasDuelChoice = computed(() => Boolean(me.value?.duelSubmitted) && props.roomData.phase === 'duel');
const isGameOver = computed(() => props.roomData.status === 'ended' || props.roomData.phase === 'game_over');
const ambushResolution = computed(() => props.roomData.ambushResolution || null);
const isCurrentAmbushVictim = computed(() => ambushResolution.value?.victimId === props.playerId);
const ambushCandidatePlayers = computed(() => {
  const candidateIds = ambushResolution.value?.candidateIds || [];
  return props.roomData.players?.filter((player) => candidateIds.includes(player.id) && player.isAlive) || [];
});
const highlightedPlayer = computed(() => props.roomData.players?.find((p) => p.id === hoveredPlayerId.value) || null);

watch(() => props.roomData.phase, () => {
  actionTargetId.value = null;
  whisperTargetId.value = null;
  pendingPointActorId.value = null;
  if (props.roomData.phase === 'vision_focus') tempFocusTargets.value = [];
  if (props.roomData.phase !== 'duel') {
    duelChoiceDraft.value = null;
    opponentChoice.value = null;
  }
});

onMounted(() => {
  if (props.socket) {
    props.socket.on('opponent_duel_update', (data) => {
      opponentChoice.value = data.choice;
    });
  }
});

onUnmounted(() => {
  if (props.socket) {
    props.socket.off('opponent_duel_update');
  }
});

watch(() => props.roomData.logs, async (newLogs) => {
  const activeLogIds = new Set((newLogs || []).map((log) => log.id));
  Object.keys(activeReveals.value).forEach((logId) => {
    if (!activeLogIds.has(logId)) delete activeReveals.value[logId];
  });

  if (newLogs) {
    newLogs.forEach(log => {
      if (log.hiddenData && !activeReveals.value[log.id]) {
        const remainingMs = Math.max(0, Number(log.revealUntil || 0) - Date.now());
        activeReveals.value[log.id] = { expired: remainingMs <= 0, revealed: false };
        if (remainingMs > 0) {
          setTimeout(() => {
            if (activeReveals.value[log.id]) {
              activeReveals.value[log.id].expired = true;
            }
          }, remainingMs);
        }
      }
    });
  }
  await nextTick();
  scrollToBottom();
}, { deep: true });

const getCharColor = (charId) => props.allCharacters.find(c => c.id === charId)?.color || '#3f3f46';
const getCharName = (charId) => props.allCharacters.find(c => c.id === charId)?.name || 'Unknown';

const getPlayerColorByName = (username) => {
  const player = props.roomData.players?.find(p => p.username === username);
  return player ? getCharColor(player.character) : '#cbd5e1';
};

const formatLogText = (text) => {
  if (!text) return '';
  return text.replace(/\[(.*?)\]/g, (match, username) => {
    const color = getPlayerColorByName(username);
    return `<span style="color: ${color}; font-weight: bold;">${username}</span>`;
  });
};

const revealLog = (logId) => {
  if (activeReveals.value[logId] && !activeReveals.value[logId].expired) {
    activeReveals.value[logId].revealed = true;
  }
};

const getLogIcon = (log) => {
  if (log?.signalType && signalIconMap[log.signalType]) return signalIconMap[log.signalType];
  if (log?.type === 'log-direct') return Swords;
  return logIconMap[log?.type] || null;
};

const logMentionsPlayer = (log, player) => {
  if (!log?.text || !player) return false;
  if (player.id === props.playerId && log.text.includes('You')) return true;
  return log.text.includes(`[${player.username}]`);
};

const isLogHighlighted = (log) => logMentionsPlayer(log, highlightedPlayer.value);
const shouldDimLog = (log) => Boolean(highlightedPlayer.value) && !isLogHighlighted(log);
const isFocusMarked = (targetId) => tempFocusTargets.value.includes(targetId) || Boolean(me.value?.focusTargets?.includes(targetId));
const canSelectPointTarget = (targetId) => {
  if (!pendingPointActorId.value) return false;
  const targetPlayer = props.roomData.players.find((p) => p.id === targetId);
  return Boolean(
    targetPlayer &&
    targetPlayer.isAlive &&
    targetId !== props.playerId &&
    targetId !== pendingPointActorId.value
  );
};
const showSignalHud = (player) => {
  const isWhisperOpen = whisperTargetId.value === player?.id;
  return Boolean(
    props.roomData.phase === 'signal_phase' &&
    me.value?.isAlive &&
    player?.isAlive &&
    player.id !== props.playerId &&
    (hoveredPlayerId.value === player.id || isWhisperOpen) &&
    !pendingPointActorId.value
  );
};

const handleCardClick = (targetId) => {
  if (!me.value?.isAlive) return;

  if (pendingPointActorId.value) {
    if (canSelectPointTarget(targetId)) {
      fireSignal('point', pendingPointActorId.value, { pointTargetId: targetId });
      pendingPointActorId.value = null;
    }
    return;
  }

  if (props.roomData.phase === 'vision_focus') {
    if (targetId === props.playerId || hasLockedFocus.value) return;
    if (tempFocusTargets.value.includes(targetId)) {
      tempFocusTargets.value = tempFocusTargets.value.filter(id => id !== targetId);
    } else if (tempFocusTargets.value.length < 3) {
      tempFocusTargets.value.push(targetId);
    }
    return;
  }

  if (props.roomData.phase === 'signal_phase') return;

  if (actionTargetId.value === targetId) {
    actionTargetId.value = null;
    whisperTargetId.value = null;
  } else {
    actionTargetId.value = targetId;
    whisperTargetId.value = null;
  }
};

const confirmFocusTargets = () => {
  if (tempFocusTargets.value.length > 3) return;
  props.socket.emit('submit_focus', {
    roomId: props.roomData.id,
    playerId: props.playerId,
    targets: tempFocusTargets.value
  });
};

const fireSignal = (type, targetId, extraData = {}) => {
  props.socket.emit('fire_live_signal', {
    roomId: props.roomData.id,
    playerId: props.playerId,
    type,
    targetId,
    ...extraData
  });
};

const triggerWhisper = (targetId) => {
  whisperTargetId.value = targetId;
  whisperText.value = '';
};

const submitWhisper = () => {
  if (!whisperText.value.trim()) return;
  fireSignal('whisper', whisperTargetId.value, { message: whisperText.value });
  whisperTargetId.value = null;
  actionTargetId.value = null;
};

const triggerPoint = (targetId) => {
  pendingPointActorId.value = targetId;
};

const dispatchVote = (targetId) => {
  props.socket.emit('submit_vote', {
    roomId: props.roomData.id,
    playerId: props.playerId,
    targetId
  });
  actionTargetId.value = null;
};

const submitDuelChoice = (choice) => {
  duelChoiceDraft.value = choice;
  props.socket.emit('submit_duel_choice', {
    roomId: props.roomData.id,
    playerId: props.playerId,
    choice
  });
};

const submitAmbushChoice = (targetId) => {
  props.socket.emit('submit_ambush_choice', {
    roomId: props.roomData.id,
    playerId: props.playerId,
    targetId
  });
};

const submitAbilityChoice = (abilityId) => {
  props.socket.emit('submit_ability_choice', {
    roomId: props.roomData.id,
    playerId: props.playerId,
    abilityId
  });
};
</script>

<style scoped>
.game-board { width: 100%; max-width: 1250px; height: 92vh; display: flex; flex-direction: column; gap: 20px; box-sizing: border-box; position: relative; }
.ghost-spectator { filter: grayscale(0.1) contrast(1.02); }
.icon-inline { display: inline-flex; vertical-align: text-bottom; margin-right: 4px; }

.board-header { display: flex; justify-content: space-between; align-items: center; background: #16161a; padding: 15px 30px; border-radius: 12px; border: 1px solid #24242b; box-shadow: 0 4px 20px rgba(0,0,0,0.3); }
.meta-round { font-weight: 800; color: #64748b; font-size: 1.1rem; }
.phase-badge { color: #f59e0b; background: #2d2206; padding: 6px 14px; border-radius: 6px; font-size: 0.95rem; letter-spacing: 1px; }
.resource-pills { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center; }
.resource-pill { display: inline-flex; align-items: center; gap: 6px; background: #0f172a; color: #cbd5e1; border: 1px solid #1f2a44; border-radius: 999px; padding: 6px 12px; font-size: 0.8rem; font-weight: 700; white-space: nowrap; }

.point-selection-banner { background: #3b82f6; color: white; text-align: center; padding: 10px; border-radius: 8px; font-weight: bold; display: flex; justify-content: center; align-items: center; gap: 15px; animation: pulse 1.5s infinite; }
.cancel-btn { background: #1e3a8a; border: none; color: white; padding: 4px 12px; border-radius: 4px; cursor: pointer; }

.countdown-wrapper { display: flex; align-items: center; gap: 8px; background: #1e293b; padding: 6px 16px; border-radius: 20px; font-weight: bold; border: 1px solid #334155; }
.countdown-wrapper.danger-timer { background: #451a1a; border-color: #7f1d1d; color: #ef4444; animation: pulse 1s infinite; }

.status-badge-panel { background: #1c1c24; padding: 8px 16px; border-radius: 6px; border: 1px solid #2d2d3d; }
.alive-status-indicator, .ghost-sub-tag { display: inline-flex; align-items: center; gap: 4px; font-weight: bold; }
.alive-status-indicator { color: #4ade80; font-size: 0.9rem; }
.ghost-sub-tag { color: #ef4444; font-size: 0.85rem; }

.board-layout { display: flex; gap: 24px; flex: 1; min-height: 0; }
.players-grid { flex: 2.2; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 18px; overflow-y: auto; padding-right: 6px; }

.player-card { background: color-mix(in srgb, var(--char-color) 10%, #16161a); border: 1px solid #2b313d; border-left: 6px solid var(--char-color); border-radius: 12px; padding: 20px; display: flex; flex-direction: column; position: relative; gap: 15px; transition: box-shadow 0.18s ease; cursor: pointer; min-height: 140px; box-sizing: border-box; }
.player-card:hover, .player-card.is-hovered { box-shadow: 0 0 0 1px color-mix(in srgb, var(--char-color) 42%, transparent), 0 0 18px color-mix(in srgb, var(--char-color) 34%, transparent); }
.player-card.is-me { border-style: dotted; }
.player-card.is-dead { opacity: 0.35; background: #0b0b0d; border-left-color: #111 !important; cursor: not-allowed; }
.player-card.is-dead:hover { box-shadow: none; }

.status-indicator { position: absolute; top: 12px; right: 12px; font-size: 0.75rem; }
.badge { padding: 3px 8px; border-radius: 4px; font-weight: 600; }
.badge.alive-tag { background: #1b2e22; color: #4ade80; }
.badge.dead-tag { background: #2a1818; color: #f87171; }

.vision-marker {
  position: absolute;
  top: 12px;
  left: 12px;
  color: var(--char-color);
  line-height: 1;
  display: inline-flex;
  pointer-events: none;
}
.card-info h4 { margin: 0; font-size: 1.15rem; color: var(--char-color); }
.char-name { font-size: 0.85rem; color: #94a3b8; display: block; margin-top: 2px; }
.card-intel-icons { display: flex; gap: 6px; margin-top: 8px; }
.intel-icon { color: #cbd5e1; }

.signal-hud, .voting-hud { display: flex; gap: 6px; margin-top: auto; padding-top: 12px; border-top: 1px solid #24242b; }
.signal-hud { border-top: none; position: absolute; right: 12px; bottom: 12px; margin-top: 0; padding-top: 0; background: rgba(10, 15, 24, 0.9); border: 1px solid #334155; border-radius: 999px; padding: 6px; }
.signal-hud.is-whispering { left: 12px; right: 12px; width: auto; border-radius: 10px; padding: 8px; }
.sig-btn { width: 30px; height: 30px; display: inline-flex; justify-content: center; align-items: center; background: #1f2937; color: #e5e7eb; border: 1px solid #475569; border-radius: 999px; cursor: pointer; }
.sig-btn:hover { background: #334155; border-color: #94a3b8; }

.whisper-input-container { display: flex; gap: 8px; width: 100%; }
.whisper-input-container input { flex: 1; background: #0b1220; border: 1px solid #475569; color: #e2e8f0; padding: 10px 12px; border-radius: 8px; font-size: 0.9rem; outline: none; }
.whisper-input-container input:focus { border-color: #60a5fa; box-shadow: 0 0 0 2px rgba(96, 165, 250, 0.2); }
.whisper-input-container .send-btn { width: 40px; display: inline-flex; align-items: center; justify-content: center; background: #2563eb; border: 1px solid #3b82f6; color: white; border-radius: 8px; cursor: pointer; }
.whisper-input-container .send-btn:hover { background: #1d4ed8; }

.vote-btn { width: 100%; display: inline-flex; justify-content: center; align-items: center; gap: 6px; border: none; padding: 10px; border-radius: 6px; font-weight: bold; cursor: pointer; color: white; font-size: 0.85rem; }
.vote-btn.ambush-trigger { background: #7c2d12; border: 1px solid #ea580c; }
.vote-btn.ambush-trigger:hover { background: #9a3412; }
.vote-btn.execute-trigger { background: #991b1b; }
.vote-btn.execute-trigger:hover { background: #b91c1c; }

.control-panel { flex: 1; background: #16161a; border: 1px solid #24242b; border-radius: 12px; padding: 24px; display: flex; flex-direction: column; gap: 20px; box-shadow: 0 4px 20px rgba(0,0,0,0.3); min-width: 0; }
.panel-header { display: flex; flex-direction: column; gap: 4px; }
.panel-header h3 { margin: 0; font-size: 1.2rem; color: #f1f5f9; }
.uncensored-banner { font-size: 0.75rem; background: #311515; color: #f87171; border: 1px solid #7f1d1d; padding: 4px 8px; border-radius: 4px; font-weight: bold; text-align: center; }
.highlight-badge {
  display: block;
  text-align: center;
  font-size: 0.7rem;
  color: rgba(148, 163, 184, 0.7);
  background: transparent;
  border: none;
  padding: 0 0 2px 0;
  margin: -6px 0 4px 0;
  pointer-events: none;
}

.logs-container { flex: 1; background: #0c0c0e; border-radius: 8px; padding: 18px; overflow-y: auto; font-family: monospace; font-size: 0.9rem; line-height: 1.5; border: 1px solid #1c1c22; scroll-behavior: smooth; }
.log-entry { margin: 0 0 10px 0; padding-bottom: 6px; border-bottom: 1px solid #161619; word-break: break-word; display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-start; text-align: left; }
.log-icon { flex-shrink: 0; opacity: 0.9; }
.log-entry.log-highlighted { outline: 1px solid #60a5fa; border-radius: 6px; padding: 6px; background: rgba(30, 58, 138, 0.18); }
.log-entry.log-dimmed { opacity: 0.42; }

.reveal-btn { display: inline-flex; align-items: center; gap: 4px; background: #f59e0b; border: none; color: #000; font-size: 0.7rem; font-weight: bold; padding: 2px 8px; border-radius: 4px; cursor: pointer; animation: pulse 0.5s infinite; }
.revealed-text { display: inline-flex; align-items: center; gap: 4px; color: #34d399; font-weight: bold; font-style: italic; }

.log-entry.log-direct { color: #60a5fa; }
.log-entry.log-observed { color: #fcd34d; }
.log-entry.log-ghost { color: #a78bfa; }
.log-entry.log-vague { color: #94a3b8; font-style: italic; }
.log-entry.log-danger { color: #f87171; }
.log-entry.log-success { color: #4ade80; }
.log-entry.log-system { color: #cbd5e1; }

.action-footer-area { display: flex; flex-direction: column; gap: 10px; padding-top: 10px; }
.focus-counter { font-size: 0.9rem; font-weight: 600; text-align: center; color: #94a3b8; }
.action-confirm-btn { width: 100%; display: inline-flex; justify-content: center; align-items: center; gap: 6px; background: #3b82f6; color: white; border: none; padding: 12px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 1rem; }
.action-confirm-btn:disabled { background: #1e293b; color: #475569; cursor: not-allowed; }
.duel-actions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.duel-btn { display: inline-flex; justify-content: center; align-items: center; gap: 6px; background: #1f2937; color: #e2e8f0; border: 1px solid #475569; padding: 10px 8px; border-radius: 8px; font-weight: 700; cursor: pointer; }
.duel-btn:hover { background: #334155; border-color: #94a3b8; }
.duel-btn.is-selected { background: #0f3d2e; border-color: #22c55e; color: #dcfce7; box-shadow: 0 0 0 1px rgba(34, 197, 94, 0.35), 0 0 16px rgba(34, 197, 94, 0.16); }
.duel-selection-hint { text-align: center; font-size: 0.8rem; color: #94a3b8; }
.ambush-actions { display: grid; gap: 8px; }
.ambush-btn { display: inline-flex; justify-content: center; align-items: center; gap: 6px; background: #3b1d1d; color: #fecaca; border: 1px solid #7f1d1d; padding: 10px 8px; border-radius: 8px; font-weight: 700; cursor: pointer; }
.ambush-btn:hover { background: #5c2626; border-color: #ef4444; }
.opponent-hint { color: #f59e0b; font-weight: bold; margin-top: 8px; }

.game-over-overlay {
  position: absolute;
  inset: 0;
  background: rgba(7, 10, 17, 0.82);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 20;
  padding: 24px;
  box-sizing: border-box;
}
.game-over-card {
  width: min(560px, 100%);
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.98), rgba(10, 14, 25, 0.98));
  border: 1px solid #243041;
  border-radius: 20px;
  padding: 28px;
  text-align: center;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.55);
}
.game-over-icon { color: #fbbf24; margin-bottom: 10px; }
.game-over-card h2 { margin: 0 0 10px 0; font-size: 2rem; color: #f8fafc; }
.game-over-message { margin: 0 0 12px 0; color: #cbd5e1; line-height: 1.6; }
.game-over-winner { margin: 0 0 10px 0; color: #fef3c7; font-weight: 700; }
.game-over-countdown { margin: 0; color: #94a3b8; font-size: 0.95rem; }

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}
</style>
