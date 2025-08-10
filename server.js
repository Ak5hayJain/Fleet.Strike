const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIO(server);

app.use(express.static(path.join(__dirname, 'public')));

let players = {};
let currentTurn = 1;

io.on('connection', socket => {
  const playerIDs = Object.keys(players);

  if (playerIDs.length >= 2) {
    socket.emit('roomFull');
    return;
  }

  const playerNum = playerIDs.length + 1;
  players[socket.id] = { number: playerNum, ready: false };
  socket.emit('playerNumber', playerNum);

  if (Object.keys(players).length === 2) {
    io.emit('bothPlayersConnected');
  }

  // ✅ Wait for both players to place ships
  socket.on('playerReady', () => {
    if (players[socket.id]) {
      players[socket.id].ready = true;
    }

    const allReady = Object.values(players).length === 2 &&
                     Object.values(players).every(p => p.ready);

    if (allReady) {
      console.log("🎯 Both players are ready!");
      io.emit('gameStart', currentTurn);
    }
  });

  // ✅ Handle attack events
  socket.on('attack', data => {
    const opponentId = Object.keys(players).find(id => id !== socket.id);
    if (opponentId) {
      io.to(opponentId).emit('incomingAttack', data);
    }
  });

  socket.on('attackResult', ({ cellIndex, result }) => {
    socket.broadcast.emit('attackFeedback', { cellIndex, result });

    currentTurn = currentTurn === 1 ? 2 : 1;
    io.emit('turn', currentTurn);
  });

  // ✅ Handle Game Over
  socket.on('gameOver', ({ loser }) => {
    const winner = loser === 1 ? 2 : 1;
    io.emit('gameOver', winner);
  });

  // ✅ Handle disconnect
  socket.on('disconnect', () => {
    delete players[socket.id];
    io.emit('playerDisconnected');
    currentTurn = 1;
  });
});

server.listen(3000, () => {
  console.log('✅ Server running on http://localhost:3000');
});
