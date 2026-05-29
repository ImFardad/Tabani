import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import registerRoomHandlers from './handlers/roomHandler.js';
import registerGameHandlers from './handlers/gameHandler.js';

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

// Primary global in-memory state dictionary
const rooms = {}; 

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);
  
  // Register modularized handlers
  registerRoomHandlers(io, socket, rooms);
  registerGameHandlers(io, socket, rooms);
});

const PORT = 3000;
httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});