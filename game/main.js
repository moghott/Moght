
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm';

// ==========================================
// MOGHT 1.0 - MAIN GAME ENGINE
// ==========================================

const $ = id => document.getElementById(id);

const chess = new Chess();

let gameMode = 'local';
let gameFinished = false;
let isAnimating = false;
let aiThinking = false;
let selectedSquare = null;
let legalMoves = [];
let activeMotion = null;
let lastMove = null;
let history = [];

const STORAGE_KEY = 'moght_player_stats';
const SETTINGS_KEY = 'moght_settings';

let stats = loadData(STORAGE_KEY, {
  games: 0,
  wins: 0,
  draws: 0,
  losses: 0
});

let settings = loadData(SETTINGS_KEY, {
  difficulty: 2,
  theme: 'classic'
});

function loadData(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? { ...fallback, ...JSON.parse(saved) } : fallback;
  } catch {
    return fallback;
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
}

// ==========================================
// SCREENS
// ==========================================

const screens = [
  'main-menu',
  'game-screen',
  'profile-screen',
  'settings-screen'
];

function showScreen(id) {
  screens.forEach(screen => {
    $(screen).classList.toggle('hidden', screen !== id);
  });

  if (id === 'game-screen') {
    setTimeout(resizeGame, 50);
  }

  if (id === 'profile-screen') {
    updateProfile();
  }
}

$('play-ai').addEventListener('click', () => {
  gameMode = 'ai';
  startGame();
});

$('play-local').addEventListener('click', () => {
  gameMode = 'local';
  startGame();
});

$('open-profile').addEventListener('click', () => {
  showScreen('profile-screen');
});

$('open-settings').addEventListener('click', () => {
  $('ai-level').value = settings.difficulty;
  $('board-theme').value = settings.theme;
  showScreen('settings-screen');
});

document.querySelectorAll('.back-button').forEach(button => {
  button.addEventListener('click', () => showScreen('main-menu'));
});

$('back-menu').addEventListener('click', () => {
  if (isAnimating || aiThinking) return;
  showScreen('main-menu');
});

$('end-menu').addEventListener('click', () => {
  $('end-modal').classList.add('hidden');
  showScreen('main-menu');
});

$('save-settings').addEventListener('click', () => {
  settings.difficulty = Number($('ai-level').value);
  settings.theme = $('board-theme').value;

  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

  applyBoardTheme();

  $('save-settings').textContent = 'SAVED ✓';

  setTimeout(() => {
    $('save-settings').textContent = 'SAVE SETTINGS';
  }, 1300);
});

function updateProfile() {
  $('stat-games').textContent = stats.games;
  $('stat-wins').textContent = stats.wins;
  $('stat-draws').textContent = stats.draws;
  $('stat-losses').textContent = stats.losses;
}

// ==========================================
// THREE.JS ENGINE
// ==========================================

const container = $('game-container');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101713);

const camera = new THREE.PerspectiveCamera(
  40,
  1,
  0.1,
  100
);

camera.position.set(8, 10, 11);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

controls.enableDamping = true;
controls.minDistance = 7;
controls.maxDistance = 19;
controls.maxPolarAngle = Math.PI / 2.05;

scene.add(new THREE.AmbientLight(0xffffff, 1.1));

const light = new THREE.DirectionalLight(0xffe6bd, 2.5);
light.position.set(-5, 12, 7);
light.castShadow = true;
scene.add(light);

const fillLight = new THREE.PointLight(0xc49b50, 0.6, 20);
fillLight.position.set(4, 6, -4);
scene.add(fillLight);

// ==========================================
// MATERIALS
// ==========================================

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

// ==========================================
// BOARD
// ==========================================

const board = new THREE.Group();
scene.add(board);

const offset = 3.5;
const squares = new Map();
const pieces = new Map();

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

    const baseColor =
      (row + col) % 2 === 0 ? 0xb69b69 : 0x34433c;

    const material = new THREE.MeshStandardMaterial({
      color: baseColor,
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
    squares.set(name, { mesh, baseColor });
  }
}

function applyBoardTheme() {
  const themes = {
    classic: [0xb69b69, 0x34433c],
    blue: [0x9aacc2, 0x293b58],
    brown: [0xc69b70, 0x64452f]
  };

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

// ==========================================
// PIECE MODELS
// ==========================================

function createPiece(type, color, squareName) {
  const group = new THREE.Group();

  const material = color === 'w'
    ? whiteMaterial
    : blackMaterial;

  function cylinder(top, bottom, height, y, mat = material) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(top, bottom, height, 32),
      mat
    );

    mesh.position.y = y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function sphere(radius, x, y, z, mat = material) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 24, 20),
      mat
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  }

  function box(w, h, d, x, y, z, mat = material) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      mat
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  }

  cylinder(0.34, 0.38, 0.12, 0.07, goldMaterial);
  cylinder(0.29, 0.29, 0.07, 0.16);
  cylinder(0.23, 0.28, 0.16, 0.27);
  cylinder(0.15, 0.22, 0.24, 0.47);

  if (type === 'p') {
    cylinder(0.13, 0.16, 0.16, 0.66);
    sphere(0.17, 0, 0.84, 0);
    sphere(0.045, 0, 0.84, 0, goldMaterial);
  }

  if (type === 'r') {
    cylinder(0.22, 0.19, 0.40, 0.78);
    cylinder(0.27, 0.27, 0.09, 1.02, goldMaterial);
    cylinder(0.25, 0.25, 0.08, 1.10);

    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;

      box(
        0.13, 0.19, 0.13,
        Math.cos(angle) * 0.17,
        1.20,
        Math.sin(angle) * 0.17
      );
    }
  }

  if (type === 'n') {
    const shape = new THREE.Shape();

    shape.moveTo(-0.23, 0);
    shape.lineTo(-0.20, 0.28);
    shape.lineTo(-0.10, 0.52);
    shape.lineTo(-0.12, 0.72);
    shape.lineTo(0.02, 0.91);
    shape.lineTo(0.15, 0.83);
    shape.lineTo(0.13, 0.69);
    shape.lineTo(0.34, 0.61);
    shape.lineTo(0.27, 0.49);
    shape.lineTo(0.10, 0.45);
    shape.lineTo(0.04, 0.20);
    shape.lineTo(0.20, 0);
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.20,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.035,
      bevelThickness: 0.035
    });

    const horse = new THREE.Mesh(geometry, material);
    horse.position.set(-0.03, 0.48, -0.10);
    horse.castShadow = true;
    group.add(horse);

    sphere(0.035, 0.17, 1.17, 0.115, goldMaterial);

    const ear = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.19, 8),
      material
    );

    ear.position.set(-0.07, 1.37, 0);
    ear.castShadow = true;
    group.add(ear);
  }

  if (type === 'b') {
    cylinder(0.20, 0.16, 0.40, 0.77);
    cylinder(0.16, 0.19, 0.08, 0.99, goldMaterial);

    const mitre = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 24, 20),
      material
    );

    mitre.scale.set(0.85, 1.3, 0.85);
    mitre.position.y = 1.19;
    mitre.castShadow = true;
    group.add(mitre);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.19, 16),
      goldMaterial
    );

    tip.position.y = 1.42;
    tip.castShadow = true;
    group.add(tip);

    box(0.045, 0.25, 0.045, 0.06, 1.19, 0.14, goldMaterial)
      .rotation.z = -0.45;
  }

  if (type === 'q') {
    cylinder(0.24, 0.16, 0.42, 0.77);
    cylinder(0.29, 0.23, 0.09, 1.02, goldMaterial);

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.22, 0.25, 12),
      goldMaterial
    );

    crown.position.y = 1.18;
    crown.castShadow = true;
    group.add(crown);

    for (let i = 0; i < 5; i++) {
      const angle = i / 5 * Math.PI * 2;

      sphere(
        0.065,
        Math.cos(angle) * 0.19,
        1.35,
        Math.sin(angle) * 0.19,
        goldMaterial
      );
    }

    sphere(0.09, 0, 1.48, 0, goldMaterial);
  }

  if (type === 'k') {
    cylinder(0.25, 0.16, 0.43, 0.77);
    cylinder(0.30, 0.24, 0.09, 1.02, goldMaterial);

    sphere(0.17, 0, 1.19, 0, goldMaterial);

    box(0.09, 0.42, 0.09, 0, 1.49, 0, goldMaterial);
    box(0.29, 0.09, 0.09, 0, 1.53, 0, goldMaterial);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.035, 12, 32),
      goldMaterial
    );

    ring.position.y = 1.22;
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
  }

  const col = squareName.charCodeAt(0) - 97;
  const row = 8 - Number(squareName[1]);

  group.position.set(col - offset, 0.07, row - offset);
  group.userData.square = squareName;

  board.add(group);
  pieces.set(squareName, group);

  return group;
}

// ==========================================
// BOARD SYNC
// ==========================================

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

// ==========================================
// HIGHLIGHTS
// ==========================================

function clearHighlights() {
  for (const [name, data] of squares) {
    data.mesh.material.color.setHex(data.baseColor);
  }
}

function highlightSquare(name, color) {
  const data = squares.get(name);

  if (data) {
    data.mesh.material.color.setHex(color);
  }
}

function getKingSquare(color) {
  const position = chess.board();

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = position[row][col];

      if (piece && piece.type === 'k' && piece.color === color) {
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

  $('status').textContent =
    piece.type.toUpperCase() + ' SELECTED · ' +
    legalMoves.length + ' LEGAL MOVES';
}

// ==========================================
// PARTICLES
// ==========================================

const effects = [];

function createCaptureEffect(position) {
  for (let i = 0; i < 12; i++) {
    const particle = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshBasicMaterial({
        color: i % 2 ? 0xe4bd69 : 0xf5e5b9,
        transparent: true
      })
    );

    particle.position.copy(position);
    scene.add(particle);

    effects.push({
      mesh: particle,
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 2,
        (Math.random() - 0.5) * 2
      ),
      life: 0.65
    });
  }
}

function updateEffects(delta) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const effect = effects[i];

    effect.life -= delta;

    effect.mesh.position.addScaledVector(
      effect.velocity,
      delta
    );

    effect.mesh.material.opacity = Math.max(
      0,
      effect.life / 0.65
    );

    if (effect.life <= 0) {
      scene.remove(effect.mesh);
      effect.mesh.geometry.dispose();
      effect.mesh.material.dispose();
      effects.splice(i, 1);
    }
  }
}

// ==========================================
// ANIMATED MOVEMENT
// ==========================================

function animateMove(from, to, capturedSquare) {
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

  if (capturedSquare) {
    const victim = pieces.get(capturedSquare);

    if (victim) {
      createCaptureEffect(victim.position.clone());
      board.remove(victim);
      pieces.delete(capturedSquare);
    }
  }

  pieces.delete(from);
  pieces.set(to, movingPiece);
  movingPiece.userData.square = to;

  activeMotion = {
    piece: movingPiece,
    start,
    target,
    elapsed: 0,
    duration: 0.32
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

  motion.piece.position.y += Math.sin(t * Math.PI) * 0.22;

  if (t >= 1) {
    motion.piece.position.copy(motion.target);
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

  $('white-turn').classList.toggle('active', turn === 'w');
  $('black-turn').classList.toggle('active', turn === 'b');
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

  const player = chess.turn() === 'w' ? 'WHITE' : 'BLACK';

  let message = player + "'S TURN";

  if (chess.isCheck()) {
    message += ' · CHECK!';

    const kingSquare = getKingSquare(chess.turn());

    if (kingSquare) {
      highlightSquare(kingSquare, 0xd34d4d);
    }
  }

  if (move) {
    message += ' · LAST MOVE: ' + move.san;
  }

  if (aiThinking) {
    message = 'AI IS THINKING...';
  }

  $('status').textContent = message;
}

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
    const winnerName = winner === 'w' ? 'WHITE' : 'BLACK';

    title = reason;
    message = winnerName + ' WINS THE GAME!';

    icon = '♛';

    if (gameMode === 'ai') {
      if (winner === 'w') {
        stats.wins++;
      } else {
        stats.losses++;
      }
    } else {
      if (winner === 'w') stats.wins++;
      else stats.losses++;
    }
  }

  stats.games++;
  saveData();

  $('end-title').textContent = title;
  $('end-message').textContent = message;
  $('end-icon').textContent = icon;

  $('end-modal').classList.remove('hidden');

  $('status').textContent = title;
}

// ==========================================
// MAKE MOVE
// ==========================================

function makeMove(from, to) {
  if (
    gameFinished ||
    isAnimating ||
    aiThinking
  ) return false;

  const possibleMove = legalMoves.find(move => move.to === to);

  if (!possibleMove) return false;

  try {
    const move = chess.move({
      from,
      to,
      promotion: 'q'
    });

    lastMove = move;
    history.push(move);

    selectedSquare = null;
    legalMoves = [];

    isAnimating = true;
    clearHighlights();

    let capturedSquare = null;

    if (move.flags.includes('e')) {
      capturedSquare = to[0] + from[1];
    } else if (move.captured) {
      capturedSquare = to;
    }

    animateMove(from, to, capturedSquare);

    return true;

  } catch (error) {
    console.error('Move error:', error);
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
  const position = game.board();
  let score = 0;

  for (const row of position) {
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

      const score = minimax(game, depth - 1, alpha, beta, false);
      game.undo();

      best = Math.max(best, score);
      alpha = Math.max(alpha, best);

      if (beta <= alpha) break;
    }

    return best;

  } else {
    let best = Infinity;

    for (const move of moves) {
      game.move({
        from: move.from,
        to: move.to,
        promotion: 'q'
      });

      const score = minimax(game, depth - 1, alpha, beta, true);
      game.undo();

      best = Math.min(best, score);
      beta = Math.min(beta, best);

      if (beta <= alpha) break;
    }

    return best;
  }
}

function findBestMove() {
  const difficulty = Number(settings.difficulty);
  const depth = difficulty === 1 ? 1 : difficulty === 2 ? 2 : 3;

  const moves = chess.moves({ verbose: true });

  if (!moves.length) return null;

  let bestMove = null;
  let bestScore = -Inf
