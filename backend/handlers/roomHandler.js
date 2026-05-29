import { AVAILABLE_CHARACTERS } from '../config/characters.js';

// Using global scope for timers to prevent circular references and server crashes
global.gameTimers = global.gameTimers || {};

export default (io, socket, rooms) => {
  
  socket.on('create_room', ({ username, playerId }) => {
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    rooms[roomId] = {
      id: roomId,
      creatorId: playerId,
      status: 'lobby',
      phase: 'vision_focus',
      currentRound: 1,
      timer: 0,
      rawLogs: [],
      lastVoters: [],
      pendingAmbush: null,
      ambushQueue: [],
      centerGold: [],
      goldDeck: [],
      gameOverMessage: null,
      gameOverWinnerId: null,
      gameOverWinnerName: null,
      gameOverWinnerScore: null
    };

    rooms[roomId].players = [
      {
        id: playerId,
        socketId: socket.id,
        username: username,
        character: null,
        isAlive: true,
        score: 0,
        focusTargets: [],
        focusLocked: false,
        votedTargetId: null,
        duelChoice: null
      }
    ];

    socket.join(roomId);
    socket.emit('room_created', { roomId, room: rooms[roomId], characters: AVAILABLE_CHARACTERS });
  });

  socket.on('join_room', ({ roomId, username, playerId }) => {
    const room = rooms[roomId];
    if (!room) return socket.emit('error_message', 'Room not found!');
    
    const existingPlayer = room.players.find(p => p.id === playerId);
    if (existingPlayer) {
      existingPlayer.socketId = socket.id;
      socket.join(roomId);
      socket.emit('room_joined', { roomId, room, characters: AVAILABLE_CHARACTERS });
      return io.to(roomId).emit('room_updated', room);
    }

    if (room.players.length >= 8) return socket.emit('error_message', 'Room is full!');
    if (room.status !== 'lobby') return socket.emit('error_message', 'Game already started.');

    room.players.push({
      id: playerId,
      socketId: socket.id,
      username: username,
      character: null,
      isAlive: true,
      score: 0,
      focusTargets: [],
      focusLocked: false,
      votedTargetId: null,
      duelChoice: null
    });

    socket.join(roomId);
    socket.emit('room_joined', { roomId, room, characters: AVAILABLE_CHARACTERS });
    io.to(roomId).emit('room_updated', room);
  });

  socket.on('reconnect_player', ({ roomId, playerId }) => {
    const room = rooms[roomId];
    if (!room) return socket.emit('clear_session');

    const player = room.players.find(p => p.id === playerId);
    if (player) {
      player.socketId = socket.id;
      socket.join(roomId);
      socket.emit('room_joined', { roomId, room, characters: AVAILABLE_CHARACTERS });
      // Fire specific state to match the reconnected/refreshed client
      socket.emit('force_game_route');
    } else {
      socket.emit('clear_session');
    }
  });

  socket.on('select_character', ({ roomId, characterId, playerId }) => {
    const room = rooms[roomId];
    if (!room || room.status !== 'lobby') return;

    const isTaken = room.players.some(p => p.character === characterId);
    if (isTaken) return socket.emit('error_message', 'Character taken!');

    const player = room.players.find(p => p.id === playerId);
    if (player) {
      player.character = characterId;
      io.to(roomId).emit('room_updated', room);
    }
  });

  socket.on('leave_room', ({ roomId, playerId }) => {
    const room = rooms[roomId];
    if (!room) return;

    const playerIndex = room.players.findIndex(p => p.id === playerId);
    if (playerIndex !== -1) {
      room.players.splice(playerIndex, 1);
      socket.leave(roomId);

      if (room.players.length === 0) {
        if (global.gameTimers[roomId]) {
          clearInterval(global.gameTimers[roomId]);
          delete global.gameTimers[roomId];
        }
        delete rooms[roomId];
      } else {
        if (room.creatorId === playerId) room.creatorId = room.players[0].id;
        io.to(roomId).emit('room_updated', room);
      }
    }
  });

  socket.on('disconnect', () => {});
};
