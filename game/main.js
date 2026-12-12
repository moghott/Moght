
// ============================================
// MOGHT 0.4 - ANIMATIONS & VISUAL EFFECTS
// ============================================

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm';

const container = document.getElementById('game-container');
const status = document.getElementById('status');

const chess = new Chess();

let gameFinished = false;
let isAnimating = false;
let selectedSquare = null;
let legalMoves = [];
let activeMotion = null;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101713);

const camera = new THREE.PerspectiveCamera(
  40,
  container.clientWidth / container.clientHeight,
  0.1,
  100
);

camera.position.set(8, 10, 11);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(container.clientWidth, container.clientHeight);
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

// LIGHTING

scene.add(new THREE.AmbientLight(0xffffff, 1.1));

const light = new THREE.DirectionalLight(0xffe6bd, 2.5);
light.position.set(-5, 12, 7);
light.castShadow = true;
scene.add(light);

// MATERIALS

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

// BOARD

const board = new THREE.Group();
scene.add(board);

const offset = 3.5;
const squares = new Map();
const pieces = new Map();

const floor = new THREE.Mesh(
  new THREE.BoxGeometry(9, 0.3, 9),
  new THREE.MeshStandardMaterial({ color: 0x453b2b })
);

floor.position.y = -0.22;
floor.receiveShadow = true;
board.add(floor);

for (let row = 0; row < 8; row++) {
  for (let col = 0; col < 8; col++) {

    const name = String.fromCharCode(97 + col) + (8 - row);
    const baseColor = (row + col) % 2 === 0 ? 0xb69b69 : 0x34433c;

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.12, 1),
      new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.65 })
    );

    mesh.position.set(col - offset, 0, row - offset);
    mesh.userData.square = name;
    mesh.receiveShadow = true;
    board.add(mesh);

    squares.set(name, { mesh, baseColor });
  }
}

// PIECE MODELS

function addCylinder(group, top, bottom, height, y, material) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(top, bottom, height, 24),
    material
  );

  mesh.position.y = y;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

function addSphere(group, radius, y, material) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 16),
    material
  );

  mesh.position.y = y;
  mesh.castShadow = true;
  group.add(mesh);
}

function createPiece(type, color, squareName) {

  const group = new THREE.Group();
  const material = color === 'w' ? whiteMaterial : blackMaterial;

  addCylinder(group, 0.27, 0.34, 0.12, 0.07, goldMaterial);
  addCylinder(group, 0.22, 0.27, 0.15, 0.19, material);
  addCylinder(group, 0.14, 0.19, 0.25, 0.39, material);

  if (type === 'p') addSphere(group, 0.16, 0.63, material);

  if (type === 'r') {
    addCylinder(group, 0.22, 0.17, 0.25, 0.63, material);
    addCylinder(group, 0.23, 0.23, 0.08, 0.80, goldMaterial);
  }

  if (type === 'n') {
    const neck = new THREE.Mesh(
      new THREE.ConeGeometry(0.19, 0.48, 4),
      material
    );
    neck.position.set(0, 0.70, 0);
    neck.rotation.z = -0.2;
    neck.castShadow = true;
    group.add(neck);
    addSphere(group, 0.13, 0.95, material);
  }

  if (type === 'b') {
    addSphere(group, 0.18, 0.69, material);
    addSphere(group, 0.07, 0.91, goldMaterial);
  }

  if (type === 'q') {
    addCylinder(group, 0.25, 0.15, 0.35, 0.68, material);
    addSphere(group, 0.17, 0.93, goldMaterial);
  }

  if (type === 'k') {
    addCylinder(group, 0.25, 0.15, 0.4, 0.68, material);
    addSphere(group, 0.16, 0.94, goldMaterial);

    const cross = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.38, 0.08),
      goldMaterial
    );

    cross.position.y = 1.22;
    cross.castShadow = true;
    group.add(cross);

    const horizontal = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.07, 0.07),
      goldMaterial
    );

    horizontal.position.y = 1.25;
    group.add(horizontal);
  }

  const col = squareName.charCodeAt(0) - 97;
  const row = 8 - Number(squareName[1]);

  group.position.set(col - offset, 0.07, row - offset);
  group.userData.square = squareName;

  board.add(group);
  pieces.set(squareName, group);

  return group;
}

// BOARD SYNC

function syncBoard() {
  for (const piece of pieces.values()) board.remove(piece);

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
      const p = position[row][col];

      if (p && p.type === 'k' && p.color === color) {
        return String.fromCharCode(97 + col) + (8 - row);
      }
    }
  }

  return null;
}

function selectPiece(name) {
  if (gameFinished || isAnimating) return;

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

  status.textContent =
    'Selected: ' + piece.type.toUpperCase() +
    ' | Legal moves: ' + legalMoves.length;
}

// 0.4 PARTICLE EFFECTS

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
    effect.mesh.position.addScaledVector(effect.velocity, delta);
    effect.mesh.material.opacity = Math.max(0, effect.life / 0.65);

    if (effect.life <= 0) {
      scene.remove(effect.mesh);
      effect.mesh.geometry.dispose();
      effect.mesh.material.dispose();
      effects.splice(i, 1);
    }
  }
}

// 0.4 ANIMATED MOVE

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
  const target = new THREE.Vector3(col - offset, 0.07, row - offset);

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

  // Smooth ease-in-out
  const eased = t * t * (3 - 2 * t);

  motion.piece.position.lerpVectors(
    motion.start,
    motion.target,
    eased
  );

  // Small lift during movement
  motion.piece.position.y += Math.sin(t * Math.PI) * 0.22;

  if (t >= 1) {
    motion.piece.position.copy(motion.target);
    activeMotion = null;
    syncBoard();
    finishMove();
  }
}

// END GAME MODAL

const modalStyle = document.createElement('style');

modalStyle.textContent = `
#moght-end-modal {
  position:fixed;
  inset:0;
  z-index:9999;
  display:none;
  align-items:center;
  justify-content:center;
  padding:20px;
  background:rgba(5,10,8,.88);
  backdrop-filter:blur(10px);
  font-family:Arial,sans-serif;
}
#moght-end-modal .modal-card {
  width:100%;
  max-width:380px;
  box-sizing:border-box;
  padding:35px 25px;
  text-align:center;
  color:#eee4ca;
  background:linear-gradient(145deg,#26352d,#101713);
  border:1px solid #c49b50;
  border-radius:20px;
  box-shadow:0 20px 70px #0009;
  animation:moghtAppear .35s ease-out;
}
#moght-end-modal .modal-icon {
  font-size:60px;
  margin-bottom:15px;
}
#moght-end-modal h2 {
  color:#d5ad62;
  font-size:30px;
  letter-spacing:3px;
}
#moght-end-modal p {
  font-size:17px;
  line-height:1.7;
  color:#d4d7d0;
  margin-bottom:25px;
}
#moght-end-modal button {
  width:100%;
  padding:14px;
  color:#172019;
  background:linear-gradient(135deg,#e1bd72,#b68b40);
  border:none;
  border-radius:10px;
  font-weight:bold;
}
@keyframes moghtAppear {
  from { opacity:0; transform:translateY(20px) scale(.95); }
  to { opacity:1; transform:translateY(0) scale(1); }
}
`;

document.head.appendChild(modalStyle);

const endModal = document.createElement('div');
endModal.id = 'moght-end-modal';

endModal.innerHTML = `
  <div class="modal-card">
    <div class="modal-icon" id="moght-end-icon">♛</div>
    <h2 id="moght-end-title">CHECKMATE</h2>
    <p id="moght-end-message">WHITE WINS!</p>
    <button id="moght-new-game">NEW GAME</button>
  </div>
`;

document.body.appendChild(endModal);

function showEndModal(title, message, icon = '♛') {
  document.getElementById('moght-end-title').textContent = title;
  document.getElementById('moght-end-message').textContent = message;
  document.getElementById('moght-end-icon').textContent = icon;
  endModal.style.display = 'flex';
}

function hideEndModal() {
  endModal.style.display = 'none';
}

// GAME STATUS

function updateStatus(move = null) {

  if (chess.isCheckmate()) {

    gameFinished = true;

    const winner = chess.turn() === 'w' ? 'BLACK' : 'WHITE';

    status.textContent = 'CHECKMATE! ' + winner + ' WINS!';

    showEndModal('CHECKMATE', winner + ' WINS THE GAME!', '♛');
    return;
  }

  if (chess.isDraw()) {

    gameFinished = true;
    status.textContent = 'DRAW GAME!';

    showEndModal('GAME OVER', 'THE GAME ENDED IN A DRAW.', '♔');
    return;
  }

  const player = chess.turn() === 'w' ? 'WHITE' : 'BLACK';

  let message = player + "'S TURN";

  clearHighlights();

  if (chess.isCheck()) {

    message += ' - CHECK!';

    const kingSquare = getKingSquare(chess.turn());

    if (kingSquare) highlightSquare(kingSquare, 0xd34d4d);
  }

  if (move && move.san) {
    message += ' | Last move: ' + move.san;
  }

  status.textContent = message;
}

let lastMove = null;

function finishMove() {
  isAnimating = false;
  updateStatus(lastMove);
}

// MOVE

function makeMove(from, to) {

  if (gameFinished || isAnimating) return false;

  const possibleMove = legalMoves.find(move => move.to === to);

  if (!possibleMove) return false;

  let promotion = 'q';

  if (possibleMove.promotion) {
    const answer = window.prompt(
      'Promote pawn: q (Queen), r (Rook), b (Bishop), n (Knight)',
      'q'
    );

    const choice = (answer || 'q').toLowerCase();

    promotion = ['q', 'r', 'b', 'n'].includes(choice) ? choice : 'q';
  }

  try {

    const move = chess.move({ from, to, promotion });

    lastMove = move;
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

// POINTER INTERACTION

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', event => {

  if (gameFinished || isAnimating) return;

  const rect = renderer.domElement.getBoundingClientRect();

  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  const pieceHits = raycaster.intersectObjects([...pieces.values()], true);

  if (pieceHits.length > 0) {

    let object = pieceHits[0].object;

    while (object.parent && !object.userData.square) {
      object = object.parent;
    }

    if (object.userData.square) {

      const clickedSquare = object.userData.square;

      if (selectedSquare && makeMove(selectedSquare, clickedSquare)) return;

      const clickedPiece = chess.get(clickedSquare);

      if (clickedPiece && clickedPiece.color === chess.turn()) {
        selectPiece(clickedSquare);
        return;
      }
    }
  }

  const squareHits = raycaster.intersectObjects(
    [...squares.values()].map(item => item.mesh)
  );

  if (squareHits.length > 0 && selectedSquare) {
    makeMove(selectedSquare, squareHits[0].object.userData.square);
  }
});

// NEW GAME

document.getElementById('moght-new-game').addEventListener('click', () => {

  if (isAnimating) return;

  chess.reset();

  gameFinished = false;
  selectedSquare = null;
  legalMoves = [];
  lastMove = null;

  clearHighlights();
  syncBoard();
  hideEndModal();
  updateStatus();
});

// CAMERA RESET

document.getElementById('reset-camera').addEventListener('click', () => {

  camera.position.set(8, 10, 11);
  controls.target.set(0, 0, 0);
  controls.update();
});

// RESPONSIVE

window.addEventListener('resize', () => {

  const width = container.clientWidth;
  const height = container.clientHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
});

// START

syncBoard();
updateStatus();

const loading = document.getElementById('loading');

if (loading) loading.style.display = 'none';

const clock = new THREE.Clock();

function animate() {

  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);

  controls.update();
  updateMotion(delta);
  updateEffects(delta);

  renderer.render(scene, camera);
}

animate();

console.log('MOGHT 0.4 - Animations Ready');
  
