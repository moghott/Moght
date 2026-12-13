
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm';

// ==========================================
// MOGHT 1.0 - REBUILT CHESS ENGINE
// PART 1 / 3
// ==========================================

const $ = id => document.getElementById(id);
const on = (id, event, callback) => {
  const el = $(id);
  if (el) el.addEventListener(event, callback);
};

const STORAGE_KEY = 'moght_player_stats';
const SETTINGS_KEY = 'moght_settings';

function loadData(key, fallback) {
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(key) || '{}') };
  } catch {
    return { ...fallback };
  }
}

let stats = loadData(STORAGE_KEY, {
  games: 0, wins: 0, draws: 0, losses: 0
});

let settings = loadData(SETTINGS_KEY, {
  difficulty: 2,
  theme: 'classic'
});

function saveStats() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

// GAME STATE

const chess = new Chess();

let gameMode = 'local';
let gameFinished = false;
let aiThinking = false;
let isAnimating = false;
let selectedSquare = null;
let legalMoves = [];
let lastMove = null;
let activeMotion = null;
let gameStarted = false;

// SCREENS

const screens = [
  'main-menu',
  'game-screen',
  'profile-screen',
  'settings-screen'
];

function showScreen(id) {
  screens.forEach(name => {
    const el = $(name);
    if (el) el.classList.toggle('hidden', name !== id);
  });

  if (id === 'game-screen') {
    setTimeout(resizeGame, 100);
  }

  if (id === 'profile-screen') updateProfile();
}

function updateProfile() {
  const values = {
    'stat-games': stats.games,
    'stat-wins': stats.wins,
    'stat-draws': stats.draws,
    'stat-losses': stats.losses
  };

  Object.entries(values).forEach(([id, value]) => {
    if ($(id)) $(id).textContent = value;
  });
}

// THREE.JS SCENE

const container = $('game-container');

if (!container) {
  throw new Error('MOGHT ERROR: game-container was not found in index.html');
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101713);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(8, 10, 11);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 7;
controls.maxDistance = 19;
controls.maxPolarAngle = Math.PI / 2.05;

scene.add(new THREE.AmbientLight(0xffffff, 1.2));

const mainLight = new THREE.DirectionalLight(0xffe6bd, 2.5);
mainLight.position.set(-5, 12, 7);
mainLight.castShadow = true;
scene.add(mainLight);

const fillLight = new THREE.PointLight(0xc49b50, 0.6, 20);
fillLight.position.set(4, 6, -4);
scene.add(fillLight);

// BOARD

const board = new THREE.Group();
scene.add(board);

const offset = 3.5;
const squares = new Map();
const pieces = new Map();

const themes = {
  classic: [0xb69b69, 0x34433c],
  blue: [0x9aacc2, 0x293b58],
  brown: [0xc69b70, 0x64452f]
};

const floor = new THREE.Mesh(
  new THREE.BoxGeometry(9, 0.3, 9),
  new THREE.MeshStandardMaterial({
    color: 0x453b2b,
    roughness: 0.7
  })
);

floor.position.y = -0.22;
floor.receiveShadow = true;
board.add(floor);

for (let row = 0; row < 8; row++) {
  for (let col = 0; col < 8; col++) {
    const name = String.fromCharCode(97 + col) + (8 - row);

    const color = (row + col) % 2 === 0
      ? themes.classic[0]
      : themes.classic[1];

    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.65
    });

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.12, 1),
      material
    );

    mesh.position.set(col - offset, 0, row - offset);
    mesh.userData.square = name;
    mesh.receiveShadow = true;

    board.add(mesh);
    squares.set(name, { mesh, baseColor: color });
  }
}

function applyBoardTheme() {
  const colors = themes[settings.theme] || themes.classic;

  for (const [name, data] of squares) {
    const col = name.charCodeAt(0) - 97;
    const row = 8 - Number(name[1]);

    const color = (row + col) % 2 === 0
      ? colors[0]
      : colors[1];

    data.baseColor = color;
    data.mesh.material.color.setHex(color);
  }
}

// PIECE MATERIALS

const whiteMaterial = new THREE.MeshStandardMaterial({
  color: 0xe9dfc5,
  roughness: 0.3,
  metalness: 0.15
});

const blackMaterial = new THREE.MeshStandardMaterial({
  color: 0x303b37,
  roughness: 0.25,
  metalness: 0.4
});

const goldMaterial = new THREE.MeshStandardMaterial({
  color: 0xc49b50,
  metalness: 0.7,
  roughness: 0.25
});

// PIECE MODELS

function createPiece(type, color, squareName) {
  const group = new THREE.Group();
  const mat = color === 'w' ? whiteMaterial : blackMaterial;

  function cylinder(top, bottom, height, y, material = mat) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(top, bottom, height, 32),
      material
    );

    mesh.position.y = y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  function sphere(radius, y, material = mat) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 24, 20),
      material
    );

    mesh.position.y = y;
    mesh.castShadow = true;
    group.add(mesh);
  }

  cylinder(0.34, 0.38, 0.12, 0.07, goldMaterial);
  cylinder(0.29, 0.29, 0.07, 0.16);
  cylinder(0.23, 0.28, 0.16, 0.27);
  cylinder(0.15, 0.22, 0.24, 0.47);

  switch (type) {
    case 'p':
      cylinder(0.13, 0.16, 0.16, 0.66);
      sphere(0.17, 0.84);
      break;

    case 'r':
      cylinder(0.22, 0.19, 0.4, 0.78);
      cylinder(0.27, 0.27, 0.09, 1.02, goldMaterial);
      cylinder(0.25, 0.25, 0.08, 1.10);

      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI / 2;
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(0.13, 0.19, 0.13),
          mat
        );

        block.position.set(
          Math.cos(angle) * 0.17,
          1.20,
          Math.sin(angle) * 0.17
        );

        block.castShadow = true;
        group.add(block);
      }
      break;

    case 'n': {
      cylinder(0.20, 0.18, 0.4, 0.78);

      const horse = new THREE.Mesh(
        new THREE.SphereGeometry(0.23, 20, 20),
        mat
      );

      horse.scale.set(0.8, 1.6, 0.65);
      horse.position.set(0, 1.08, 0);
      horse.castShadow = true;
      group.add(horse);

      const nose = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.13, 0.3),
        mat
      );

      nose.position.set(0, 1.24, 0.17);
      group.add(nose);
      sphere(0.045, 1.30, goldMaterial);
      break;
    }

    case 'b':
      cylinder(0.20, 0.16, 0.4, 0.77);
      cylinder(0.16, 0.19, 0.08, 0.99, goldMaterial);
      sphere(0.18, 1.19);
      sphere(0.08, 1.42, goldMaterial);
      break;

    case 'q':
      cylinder(0.24, 0.16, 0.42, 0.77);
      cylinder(0.29, 0.23, 0.09, 1.02, goldMaterial);
      cylinder(0.12, 0.22, 0.25, 1.18, goldMaterial);

      for (let i = 0; i < 5; i++) {
        const angle = i / 5 * Math.PI * 2;
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 16, 16),
          goldMaterial
        );

        ball.position.set(
          Math.cos(angle) * 0.19,
          1.35,
          Math.sin(angle) * 0.19
        );

        group.add(ball);
      }
      break;

    case 'k':
      cylinder(0.25, 0.16, 0.43, 0.77);
      cylinder(0.30, 0.24, 0.09, 1.02, goldMaterial);
      sphere(0.17, 1.19, goldMaterial);

      const vertical = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.42, 0.09),
        goldMaterial
      );

      vertical.position.y = 1.49;
      group.add(vertical);

      const horizontal = new THREE.Mesh(
        new THREE.BoxGeometry(0.29, 0.09, 0.09),
        goldMaterial
      );

      horizontal.position.y = 1.53;
      group.add(horizontal);
      break;
  }

  const col = squareName.charCodeAt(0) - 97;
  const row = 8 - Number(squareName[1]);

  group.position.set(col - offset, 0.07, row - offset);
  group.userData.square = squareName;

  board.add(group);
  pieces.set(squareName, group);

  return group;
}

function syncBoard() {
  for (const piece of pieces.values()) {
    board.remove(piece);
  }

  pieces.clear();

  const position = chess.board();

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = position[row][col];
      if (!piece) continue;

      const name = String.fromCharCode(97 + col) + (8 - row);
      createPiece(piece.type, piece.color, name);
    }
  }
}

// HIGHLIGHTS

function clearHighlights() {
  for (const [name, data] of squares) {
    data.mesh.material.color.setHex(data.baseColor);
  }
}

function highlightSquare(name, color) {
  const data = squares.get(name);
  if (data) data.mesh.material.color.setHex(color);
}

function getKingSquare(color) {
  const position = chess.board();

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = position[row][col];

      if (piece?.type === 'k' && piece.color === color) {
        return String.fromCharCode(97 + col) + (8 - row);
      }
    }
  }

  return null;
}

function selectPiece(name) {
  if (gameFinished || isAnimating || aiThinking) return;

  const piece = chess.get(name);
  if (!piece || piece.color !== chess.turn()) return;

  if (gameMode === 'ai' && chess.turn() === 'b') return;

  selectedSquare = name;

  legalMoves = chess.moves({
    square: name,
    verbose: true
  });

  clearHighlights();
  highlightSquare(name, 0xe0c45e);

  legalMoves.forEach(move => {
    highlightSquare(move.to, 0x70a66b);
  });

  if ($('status')) {
    $('status').textContent =
      piece.type.toUpperCase() + ' SELECTED · ' +
      legalMoves.length + ' LEGAL MOVES';
  }
                       }


// ==========================================
// RAYCASTING / BOARD INPUT
// ==========================================

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function handleBoardClick(event) {
  if (!gameStarted || gameFinished || isAnimating || aiThinking) return;

  const rect = renderer.domElement.getBoundingClientRect();

  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(board.children, true);

  let square = null;

  for (const hit of hits) {
    let object = hit.object;

    while (object && !object.userData.square) {
      object = object.parent;
    }

    if (object?.userData.square) {
      square = object.userData.square;
      break;
    }
  }

  if (square) handleSquareClick(square);
}

function handleSquareClick(square) {
  if (selectedSquare) {
    const move = legalMoves.find(m => m.to === square);

    if (move) {
      makeMove(selectedSquare, square);
      return;
    }
  }

  const piece = chess.get(square);

  if (piece && piece.color === chess.turn()) {
    selectPiece(square);
  } else {
    selectedSquare = null;
    legalMoves = [];
    clearHighlights();
    updateStatus();
  }
}

renderer.domElement.addEventListener('pointerdown', handleBoardClick);

// ==========================================
// MOVEMENT ANIMATION
// ==========================================

function animateMove(from, to) {
  const movingPiece = pieces.get(from);

  if (!movingPiece) {
    syncBoard();
    finishMove();
    return;
  }

  const col = to.charCodeAt(0) - 97;
  const row = 8 - Number(to[1]);

  const start = movingPiece.position.clone();

  const target = new THREE.Vector3(
    col - offset,
    0.07,
    row - offset
  );

  activeMotion = {
    piece: movingPiece,
    start,
    target,
    elapsed: 0,
    duration: 0.3
  };
}

function updateMotion(delta) {
  if (!activeMotion) return;

  const motion = activeMotion;
  motion.elapsed += delta;

  const t = Math.min(motion.elapsed / motion.duration, 1);
  const eased = t * t * (3 - 2 * t);

  motion.piece.position.lerpVectors(
    motion.start,
    motion.target,
    eased
  );

  motion.piece.position.y += Math.sin(t * Math.PI) * 0.25;

  if (t >= 1) {
    activeMotion = null;
    syncBoard();
    finishMove();
  }
}

// ==========================================
// GAME STATUS
// ==========================================

function updateTurnUI() {
  const turn = chess.turn();

  if ($('white-turn')) {
    $('white-turn').classList.toggle('active', turn === 'w');
  }

  if ($('black-turn')) {
    $('black-turn').classList.toggle('active', turn === 'b');
  }
}

function updateStatus(move = null) {
  clearHighlights();
  updateTurnUI();

  if (chess.isCheckmate()) {
    finishGame(chess.turn() === 'w' ? 'b' : 'w', 'CHECKMATE');
    return;
  }

  if (chess.isDraw()) {
    finishGame(null, 'DRAW');
    return;
  }

  let message = chess.turn() === 'w'
    ? "WHITE'S TURN"
    : "BLACK'S TURN";

  if (chess.isCheck()) {
    message += ' · CHECK!';

    const king = getKingSquare(chess.turn());
    if (king) highlightSquare(king, 0xd34d4d);
  }

  if (move) message += ' · LAST MOVE: ' + move.san;
  if (aiThinking) message = 'AI IS THINKING...';

  if ($('status')) $('status').textContent = message;
}

// ==========================================
// FINISH MOVE
// ==========================================

function finishMove() {
  isAnimating = false;
  updateStatus(lastMove);

  if (
    gameMode === 'ai' &&
    !gameFinished &&
    chess.turn() === 'b'
  ) {
    scheduleAIMove();
  }
}

// ==========================================
// GAME END
// ==========================================

function finishGame(winner, reason) {
  if (gameFinished) return;

  gameFinished = true;
  aiThinking = false;
  updateTurnUI();

  let title;
  let message;
  let icon;

  if (winner === null) {
    title = 'DRAW GAME';
    message = 'THE GAME ENDED IN A DRAW.';
    icon = '♔';
    stats.draws++;
  } else {
    title = reason;
    message = (winner === 'w' ? 'WHITE' : 'BLACK') + ' WINS THE GAME!';
    icon = '♛';

    if (winner === 'w') stats.wins++;
    else stats.losses++;
  }

  stats.games++;
  saveStats();

  if ($('end-title')) $('end-title').textContent = title;
  if ($('end-message')) $('end-message').textContent = message;
  if ($('end-icon')) $('end-icon').textContent = icon;
  if ($('end-modal')) $('end-modal').classList.remove('hidden');
  if ($('status')) $('status').textContent = title;
}

// ==========================================
// MAKE MOVE
// ==========================================

function makeMove(from, to) {
  if (gameFinished || isAnimating || aiThinking) return false;

  const possibleMove = legalMoves.find(move => move.to === to);
  if (!possibleMove) return false;

  try {
    const move = chess.move({
      from,
      to,
      promotion: 'q'
    });

    if (!move) return false;

    lastMove = move;
    selectedSquare = null;
    legalMoves = [];

    isAnimating = true;
    clearHighlights();

    animateMove(from, to);

    return true;
  } catch (error) {
    console.error('MOGHT move error:', error);
    return false;
  }
}

// ==========================================
// ARTIFICIAL INTELLIGENCE
// ==========================================

const pieceValues = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000
};

function evaluatePosition(game) {
  let score = 0;

  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece) continue;

      const value = pieceValues[piece.type] || 0;
      score += piece.color === 'b' ? value : -value;
    }
  }

  return score;
}

function minimax(game, depth, alpha, beta, maximizing) {
  if (depth === 0 || game.isGameOver()) {
    if (game.isCheckmate()) {
      return maximizing ? -100000 : 100000;
    }

    return evaluatePosition(game);
  }

  const moves = game.moves({ verbose: true });

  if (maximizing) {
    let best = -Infinity;

    for (const move of moves) {
      game.move({
        from: move.from,
        to: move.to,
        promotion: 'q'
      });

      const score = minimax(
        game,
        depth - 1,
        alpha,
        beta,
        false
      );

      game.undo();

      best = Math.max(best, score);
      alpha = Math.max(alpha, best);

      if (beta <= alpha) break;
    }

    return best;
  }

  let best = Infinity;

  for (const move of moves) {
    game.move({
      from: move.from,
      to: move.to,
      promotion: 'q'
    });

    const score = minimax(
      game,
      depth - 1,
      alpha,
      beta,
      true
    );

    game.undo();

    best = Math.min(best, score);
    beta = Math.min(beta, best);

    if (beta <= alpha) break;
  }

  return best;
}

function findBestMove() {
  const difficulty = Number(settings.difficulty);
  const depth = difficulty === 1 ? 1 : difficulty === 2 ? 2 : 3;

  const moves = chess.moves({ verbose: true });
  if (!moves.length) return null;

  let bestMove = null;
  let bestScore = -Infinity;

  for (const move of moves) {
    chess.move({
      from: move.from,
      to: move.to,
      promotion: 'q'
    });

    const score = minimax(
      chess,
      depth - 1,
      -Infinity,
      Infinity,
      false
    );

    chess.undo();

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

function scheduleAIMove() {
  if (gameFinished || gameMode !== 'ai' || chess.turn() !== 'b') return;

  aiThinking = true;
  updateStatus();

  setTimeout(() => {
    if (gameFinished || chess.turn() !== 'b') {
      aiThinking = false;
      return;
    }

    const move = findBestMove();

    if (!move) {
      aiThinking = false;
      updateStatus();
      return;
    }

    aiThinking = false;

    legalMoves = chess.moves({
      square: move.from,
      verbose: true
    });

    makeMove(move.from, move.to);
  }, 350);
}


// ==========================================
// START / RESET GAME
// ==========================================

function startGame() {
  try {
    chess.reset();

    gameFinished = false;
    aiThinking = false;
    isAnimating = false;
    selectedSquare = null;
    legalMoves = [];
    lastMove = null;
    activeMotion = null;

    if ($('end-modal')) {
      $('end-modal').classList.add('hidden');
    }

    syncBoard();
    applyBoardTheme();

    gameStarted = true;
    showScreen('game-screen');
    updateStatus();

    console.log('MOGHT: Game started:', gameMode);

  } catch (error) {
    console.error('MOGHT start error:', error);
    alert('Could not start the game. Check the console for details.');
  }
}

function restartGame() {
  if (!gameStarted) return;
  startGame();
}

// ==========================================
// BUTTONS
// ==========================================

on('play-ai', 'click', () => {
  gameMode = 'ai';
  startGame();
});

on('play-local', 'click', () => {
  gameMode = 'local';
  startGame();
});

on('open-profile', 'click', () => {
  showScreen('profile-screen');
});

on('open-settings', 'click', () => {
  if ($('ai-level')) {
    $('ai-level').value = settings.difficulty;
  }

  if ($('board-theme')) {
    $('board-theme').value = settings.theme;
  }

  showScreen('settings-screen');
});

document.querySelectorAll('.back-button').forEach(button => {
  button.addEventListener('click', () => {
    showScreen('main-menu');
  });
});

on('back-menu', 'click', () => {
  if (isAnimating || aiThinking) return;

  gameStarted = false;
  showScreen('main-menu');
});

on('end-menu', 'click', () => {
  if ($('end-modal')) {
    $('end-modal').classList.add('hidden');
  }

  gameStarted = false;
  showScreen('main-menu');
});

on('save-settings', 'click', () => {
  if ($('ai-level')) {
    settings.difficulty = Number($('ai-level').value);
  }

  if ($('board-theme')) {
    settings.theme = $('board-theme').value;
  }

  saveSettings();
  applyBoardTheme();

  const button = $('save-settings');

  if (button) {
    button.textContent = 'SAVED ✓';

    setTimeout(() => {
      button.textContent = 'SAVE SETTINGS';
    }, 1300);
  }
});

// Optional restart buttons
on('restart-game', 'click', restartGame);
on('restart-button', 'click', restartGame);

// ==========================================
// RESIZE
// ==========================================

function resizeGame() {
  const width = container.clientWidth;
  const height = container.clientHeight;

  if (!width || !height) return;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
}

window.addEventListener('resize', resizeGame);

// ==========================================
// RENDER LOOP
// ==========================================

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);

  updateMotion(delta);
  controls.update();

  renderer.render(scene, camera);
}

syncBoard();
applyBoardTheme();
resizeGame();
animate();

console.log('================================');
console.log('MOGHT 1.0 ENGINE READY');
console.log('Three.js initialized');
console.log('Chess.js initialized');
console.log('AI initialized');
console.log('================================');
