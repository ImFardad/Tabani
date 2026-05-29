<template>
  <div class="auth-box">
    <h2>Collusion Online</h2>
    <div class="form-group">
      <label>Your Username:</label>
      <input 
        :value="username" 
        @input="$emit('update:username', $event.target.value)" 
        type="text" 
        placeholder="e.g., def" 
        maxLength="15" 
      />
    </div>

    <div class="actions">
      <button @click="$emit('create')" :disabled="!username">Create New Room</button>
      <div class="divider">OR</div>
      <div class="join-group">
        <input 
          :value="joinRoomId" 
          @input="$emit('update:joinRoomId', $event.target.value)" 
          type="text" 
          placeholder="6-digit Room Code" 
        />
        <button @click="$emit('join')" :disabled="!username || !joinRoomId">Join Room</button>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps(['username', 'joinRoomId']);
defineEmits(['update:username', 'update:joinRoomId', 'create', 'join']);
</script>

<style scoped>
.auth-box {
  background: #1a1a1e;
  border: 1px solid #2d2d34;
  border-radius: 12px;
  padding: 30px;
  width: 100%;
  max-width: 450px;
  box-shadow: 0 10px 25px rgba(0,0,0,0.5);
}
.form-group { margin-bottom: 20px; }
label { font-weight: 500; color: #a1a1aa; display: block; margin-bottom: 8px; }
input {
  width: 100%;
  padding: 12px;
  background: #26262b;
  border: 1px solid #3f3f46;
  border-radius: 6px;
  color: white;
  box-sizing: border-box;
}
button {
  width: 100%;
  background: #dc2626;
  color: white;
  border: none;
  padding: 12px 24px;
  border-radius: 6px;
  cursor: pointer;
  font-weight: bold;
  transition: 0.2s;
}
button:disabled { background: #4b1a1a; color: #71717a; cursor: not-allowed; }
.divider { text-align: center; margin: 15px 0; color: #71717a; font-size: 0.9rem; }
.join-group { display: flex; gap: 10px; }
</style>
