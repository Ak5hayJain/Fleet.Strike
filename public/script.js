const socket = io();

let myPlayerNumber = 0;
let myTurn = false;
let shipsPlaced = false;
let gameStarted = false;
let gameOver = false;

const playerBoard = document.getElementById('player-board');
const opponentBoard = document.getElementById('opponent-board');

function createGrid(board) {
  for (let i = 0; i < 100; i++) {
    const cell = document.createElement('div');
    cell.dataset.id = i;
    board.appendChild(cell);
  }
}

createGrid(playerBoard);
createGrid(opponentBoard);

const shipSelect = document.getElementById('ship-select');
const rotateBtn = document.getElementById('rotate-btn');
let isHorizontal = true;
let placedShips = {};

const shipSizes = {
  carrier: 5,
  battleship: 4,
  cruiser: 3,
  submarine: 3,
  destroyer: 2
};

// Track which cells have been hit
let myShipCells = new Set();
let myHitCells = new Set();
let myMissCells = new Set();

rotateBtn.addEventListener('click', () => {
  isHorizontal = !isHorizontal;
  rotateBtn.textContent = `Rotate: ${isHorizontal ? 'Horizontal' : 'Vertical'}`;
});

playerBoard.addEventListener('click', (e) => {
  const cell = e.target;
  const start = parseInt(cell.dataset.id);
  const ship = shipSelect.value;
  const length = shipSizes[ship];

  if (placedShips[ship]) {
    alert(`${ship} already placed!`);
    return;
  }

  const indexes = [];
  for (let i = 0; i < length; i++) {
    const index = isHorizontal ? start + i : start + i * 10;

    if (index >= 100) return alert("Ship can't go off board.");
    if (isHorizontal && Math.floor(start / 10) !== Math.floor(index / 10)) return alert("Can't place across rows.");

    indexes.push(index);
  }

  const allCells = playerBoard.querySelectorAll('div');
  if (indexes.some(i => allCells[i].classList.contains('ship'))) {
    alert("Can't overlap ships.");
    return;
  }

  indexes.forEach(i => {
    allCells[i].classList.add('ship');
    myShipCells.add(i); // Track for game over check
  });
  placedShips[ship] = indexes;

  if (Object.keys(placedShips).length === Object.keys(shipSizes).length) {
    shipsPlaced = true;
    document.getElementById('message').textContent += " All ships placed! Waiting for opponent...";
    socket.emit('playerReady');
  }
});

// Multiplayer Events
socket.on('playerNumber', num => {
  myPlayerNumber = num;
  document.getElementById('message').textContent = `You are Player ${num}. Waiting for opponent...`;
});

socket.on('bothPlayersConnected', () => {
  document.getElementById('message').textContent = 'Both players connected! Place your ships.';
});

socket.on('gameStart', (startingTurn) => {
  gameStarted = true;
  myTurn = (startingTurn === myPlayerNumber);
  const msg = myTurn ? "Your turn to attack!" : "Opponent's turn...";
  document.getElementById('message').textContent = msg;
});

socket.on('turn', (current) => {
  myTurn = (current === myPlayerNumber);
  if (gameStarted && shipsPlaced && !gameOver) {
    document.getElementById('message').textContent = myTurn ? "Your turn to attack!" : "Opponent's turn...";
  }
});

socket.on('roomFull', () => {
  document.getElementById('message').textContent = 'Room is full. Try again later.';
});

socket.on('playerDisconnected', () => {
  document.getElementById('message').textContent = 'Opponent disconnected.';
});

// Attack Logic
opponentBoard.addEventListener('click', (e) => {
  if (!shipsPlaced) return alert("Place all your ships first!");
  if (!gameStarted) return alert("Waiting for opponent to place ships...");
  if (!myTurn) return alert("Not your turn!");
  if (gameOver) return;

  const cellIndex = parseInt(e.target.dataset.id);
  if (myHitCells.has(cellIndex) || myMissCells.has(cellIndex)) return;

  socket.emit('attack', { cellIndex });
});

socket.on('incomingAttack', ({ cellIndex }) => {
  const cell = playerBoard.querySelector(`div[data-id="${cellIndex}"]`);
  const isHit = cell.classList.contains('ship');
  cell.style.backgroundColor = isHit ? 'red' : 'white';

  // Remove from tracking set
  if (isHit) {
    myShipCells.delete(parseInt(cellIndex));
    // Check for Game Over
    if (myShipCells.size === 0) {
      gameOver = true;
      socket.emit('gameOver', { loser: myPlayerNumber });
    }
  }

  socket.emit('attackResult', {
    cellIndex,
    result: isHit ? 'hit' : 'miss'
  });
});

socket.on('attackFeedback', ({ cellIndex, result }) => {
  const cell = opponentBoard.querySelector(`div[data-id="${cellIndex}"]`);
  if (result === 'hit') {
    cell.textContent = '💥';
    myHitCells.add(cellIndex);
  } else {
    cell.textContent = '⭕';
    myMissCells.add(cellIndex);
  }
});

socket.on('gameOver', (winner) => {
  gameOver = true;
  const msg = winner === myPlayerNumber ? "🎉 You Win!" : "😢 You Lost!";
  document.getElementById('message').textContent = `Game Over! ${msg}`;
});
