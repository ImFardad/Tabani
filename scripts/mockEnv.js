import roomHandler from '../backend/handlers/roomHandler.js';
import gameHandler from '../backend/handlers/gameHandler.js';

export const rooms = {};
export const tickCallbacks = {};

global.setInterval = (callback, delay) => {
  const id = Math.random().toString();
  tickCallbacks[id] = callback;
  return id;
};

global.clearInterval = (id) => {
  delete tickCallbacks[id];
};

export class MockSocket {
  constructor(id, ioInstance) {
    this.id = id;
    this.io = ioInstance;
    this.events = {};
    this.emitted = [];
    this.rooms = new Set();
  }

  on(event, callback) {
    this.events[event] = callback;
  }

  emit(event, data) {
    this.emitted.push({ event, data });
    // Trigger local listeners if any
    if (this.events[event]) {
      this.events[event](data);
    }
  }

  join(roomId) {
    this.rooms.add(roomId);
  }

  leave(roomId) {
    this.rooms.delete(roomId);
  }

  trigger(event, data) {
    if (this.events[event]) {
      this.events[event](data);
    }
  }
}

export class MockIo {
  constructor() {
    this.emitted = {};
  }

  to(targetId) {
    if (!this.emitted[targetId]) {
      this.emitted[targetId] = [];
    }
    return {
      emit: (event, data) => {
        this.emitted[targetId].push({ event, data });
      }
    };
  }
}

export function forceTimerEnd(roomId) {
  const intervalId = global.gameTimers[roomId];
  const cb = tickCallbacks[intervalId];
  if (cb) {
    rooms[roomId].timer = 0;
    cb();
  }
}

export function createGameRoom() {
  const io = new MockIo();
  const sockets = [];
  
  // Register 8 sockets
  for (let i = 0; i < 8; i++) {
    const socket = new MockSocket(`socket_${i}`, io);
    roomHandler(io, socket, rooms);
    gameHandler(io, socket, rooms);
    sockets.push(socket);
  }

  let roomId;
  sockets[0].on('room_created', (data) => {
    roomId = data.roomId;
  });

  // Create room
  sockets[0].trigger('create_room', { username: 'Player0', playerId: 'p0' });
  
  // Join players
  for (let i = 1; i < 8; i++) {
    sockets[i].trigger('join_room', { roomId, username: `Player${i}`, playerId: `p${i}` });
  }

  // Choose characters
  const characters = ['joker', 'john_wick', 'walter_white', 'tommy_shelby', 'professor', 'jigsaw', 'anton_chigurh', 'hannibal'];
  for (let i = 0; i < 8; i++) {
    sockets[i].trigger('select_character', { roomId, characterId: characters[i], playerId: `p${i}` });
  }

  return { io, sockets, room: rooms[roomId], roomId };
}
