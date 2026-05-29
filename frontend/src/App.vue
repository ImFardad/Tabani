<template>
  <div class="game-container">
    <div v-if="errorMessage" class="alert-toast error">
      <CircleAlert class="toast-icon" :size="16" />
      <span>{{ errorMessage }}</span>
    </div>
    <div v-if="successMessage" class="alert-toast success">
      <CircleCheck class="toast-icon" :size="16" />
      <span>{{ successMessage }}</span>
    </div>

    <AuthScreen 
      v-if="!currentRoomId" 
      v-model:username="username"
      v-model:joinRoomId="joinRoomId"
      @create="createRoom"
      @join="joinRoom"
    />

    <GameScreen
      v-else-if="roomData.status === 'playing' || roomData.status === 'ended'"
      :roomData="roomData"
      :playerId="playerId"
      :allCharacters="allCharacters"
      :socket="socket"
    />

    <LobbyScreen 
      v-else
      :currentRoomId="currentRoomId"
      :roomData="roomData"
      :playerId="playerId"
      :allCharacters="allCharacters"
      @copy-code="copyCode"
      @copy-link="copyLink"
      @select-character="selectCharacter"
      @start-match="startMatch"
      @leave-room="leaveRoom"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue';
import { io } from 'socket.io-client';
import { CircleAlert, CircleCheck } from 'lucide-vue-next';
import AuthScreen from './components/AuthScreen.vue';
import LobbyScreen from './components/LobbyScreen.vue';
import GameScreen from './components/GameScreen.vue';

const socket = io('http://localhost:3000');

const playerId = ref('');
const username = ref('');
const joinRoomId = ref('');
const currentRoomId = ref('');
const roomData = ref({});
const allCharacters = ref([]);
const errorMessage = ref('');
const successMessage = ref('');

onMounted(() => {
  let storedPlayerId = localStorage.getItem('tabani_player_id');
  if (!storedPlayerId) {
    storedPlayerId = 'p_' + Math.random().toString(36).substring(2, 11);
    localStorage.setItem('tabani_player_id', storedPlayerId);
  }
  playerId.value = storedPlayerId;

  if (localStorage.getItem('tabani_username')) {
    username.value = localStorage.getItem('tabani_username');
  }

  const urlParams = new URLSearchParams(window.location.search);
  const roomQuery = urlParams.get('room');
  if (roomQuery) {
    joinRoomId.value = roomQuery.toUpperCase();
  }

  const savedRoomId = localStorage.getItem('tabani_room_id');
  if (savedRoomId) {
    socket.emit('reconnect_player', { roomId: savedRoomId, playerId: playerId.value });
  }

  socket.on('room_created', ({ roomId, room, characters }) => {
    saveSession(roomId);
    roomData.value = room;
    allCharacters.value = characters;
  });

  socket.on('room_joined', ({ roomId, room, characters }) => {
    saveSession(roomId);
    roomData.value = room;
    allCharacters.value = characters;
  });

  socket.on('room_updated', (updatedRoom) => {
    roomData.value = updatedRoom;
  });

  socket.on('clear_session', () => {
    clearLocalSession();
  });

  socket.on('error_message', (msg) => triggerAlert(msg, 'error'));
});

watch(username, (newUsername) => {
  localStorage.setItem('tabani_username', newUsername || '');
});

const saveSession = (roomId) => {
  currentRoomId.value = roomId;
  localStorage.setItem('tabani_room_id', roomId);
  localStorage.setItem('tabani_username', username.value);
  const newUrl = `${window.location.origin}${window.location.pathname}?room=${roomId}`;
  window.history.replaceState({ path: newUrl }, '', newUrl);
};

const clearLocalSession = () => {
  currentRoomId.value = '';
  roomData.value = {};
  localStorage.removeItem('tabani_room_id');
  window.history.replaceState({}, '', window.location.origin + window.location.pathname);
};

const createRoom = () => socket.emit('create_room', { username: username.value, playerId: playerId.value });
const joinRoom = () => socket.emit('join_room', { roomId: joinRoomId.value.toUpperCase().trim(), username: username.value, playerId: playerId.value });
const selectCharacter = (characterId) => socket.emit('select_character', { roomId: currentRoomId.value, characterId, playerId: playerId.value });
const startMatch = () => socket.emit('start_game', { roomId: currentRoomId.value });

const leaveRoom = () => {
  socket.emit('leave_room', { roomId: currentRoomId.value, playerId: playerId.value });
  clearLocalSession();
};

const copyCode = () => {
  navigator.clipboard.writeText(currentRoomId.value);
  triggerAlert('Room code copied!', 'success');
};

const copyLink = () => {
  const inviteLink = `${window.location.origin}${window.location.pathname}?room=${currentRoomId.value}`;
  navigator.clipboard.writeText(inviteLink);
  triggerAlert('Invitation link copied!', 'success');
};

const triggerAlert = (msg, type) => {
  if (type === 'error') {
    errorMessage.value = msg;
    setTimeout(() => errorMessage.value = '', 4000);
  } else {
    successMessage.value = msg;
    setTimeout(() => successMessage.value = '', 4000);
  }
};
</script>

<style>
html, body, #app {
  margin: 0;
  padding: 0;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background-color: #121214;
}
.game-container {
  font-family: system-ui, -apple-system, sans-serif;
  color: #e2e8f0;
  width: 100vw;
  height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  box-sizing: border-box;
  padding: 20px;
}
.alert-toast {
  position: fixed;
  top: 20px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  border-radius: 6px;
  font-weight: bold;
  box-shadow: 0 4px 12px rgba(0,0,0,0.4);
  z-index: 100;
}
.toast-icon { flex-shrink: 0; }
.alert-toast.error { background: #ef4444; color: white; }
.alert-toast.success { background: #22c55e; color: black; }
</style>
