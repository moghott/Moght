
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm';

// ======================================
// MOGHT 0.3 - CHESS ENGINE
// ======================================

const container = document.getElementById('game-container');
const status = document.getElementById('status');

const chess = new Chess();
let gameFinished = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101713);

const camera = new THREE.PerspectiveCamera(
  40,
  container.clientWidth / container.clientHeight,
  0.1,
  100
);

camera.position.set(8, 10, 11);

const renderer = new THREE.WebGLRenderer({
  antialias: true
});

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

// ======================================
// LIGHTING
// ======================================

scene.add(new THREE.AmbientLight(0xffffff, 1.1));

const light = new THREE.DirectionalLight(0xffe6bd, 2.5);
light.position.set(-5, 12, 7);
light.castShadow = true;
scene.add(light);

// ======================================
// MATERIALS
// ======================================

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

// ======================================
// BOARD
// ======================================

const board = new THREE.Group();
scene.add(board);

const offset = 3.5;

const floor = new THREE.Mesh(
  new THREE.BoxGeometry(9, 0.3, 9),
  new THREE.MeshStandardMaterial({
    color: 0x453b2b,
    roughness: 0.5
  })
);

floor.position.y = -0.22;
floor.receiveShadow = true;
board.add(floor);

const squares = new Map();
const pieces = new Map();

for (let row = 0; row < 8; row++) {
  for (let col = 0; col < 8; col++) {

    const squareName =
      String.fromCharCode(97 + col) + (8 - row);

    const baseColor =
      (row + col) % 2 === 0 ? 0xb69b69 : 0x34433c;

    const material = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.65
    });

    const square = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.12, 1),
      material
    );

    square.position.set(
      col - offset,
      0,
      row - offset
    );

    square.userData.square = squareName;
    square.receiveShadow = true;

    board.add(square);

    squares.set(squareName, {
      mesh: square,
      baseColor
    });
  }
}

// ======================================
// PIECE MODELS
// ======================================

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

  const material =
    color === 'w' ? whiteMaterial : blackMaterial;

  addCylinder(group, 0.27, 0.34, 0.12, 0.07, goldMaterial);
  addCylinder(group, 0.22, 0.27, 0.15, 0.19, material);
  addCylinder(group, 0.14, 0.19, 0.25, 0.39, material);

  if (type === 'p') {
    addSphere(group, 0.16, 0.63, material);
  }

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

  group.position.set(
    col - offset,
    0.07,
    row - offset
  );

  group.userData.square = squareName;

  board.add(group);
  pieces.set(squareName, group);
}

// ======================================
// SYNC BOARD WITH CHESS ENGINE
// ======================================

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

      const squareName =
        String.fromCharCode(97 + col) + (8 - row);

      createPiece(
        piece.type,
        piece.color,
        squareName
      );
    }
  }
}

// ======================================
// SELECTION AND HIGHLIGHTS
// ======================================

let selectedSquare = null;
let legalMoves = [];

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

function selectPiece(squareName) {

  if (gameFinished) return;

  const piece = chess.get(squareName);

  if (!piece || piece.color !== chess.turn()) {
    return;
  }

  selectedSquare = squareName;

  legalMoves = chess.moves({
    square: squareName,
    verbose: true
  });

  clearHighlights();

  highlightSquare(squareName, 0xe0c45e);

  legalMoves.forEach(move => {
    highlightSquare(move.to, 0x70a66b);
  });

  status.textContent =
    'Selected: ' + piece.type.toUpperCase() +
    ' | Legal moves: ' + legalMoves.length;
}

// ======================================
// MOGHT 0.3 - END GAME MODAL
// ======================================

const modalStyle = document.createElement('style');

modalStyle.textContent = `
  #moght-end-modal {
    position: fixed;
    inset: 0;
    z-index: 9999;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(5, 10, 8, 0.88);
    backdrop-filter: blur(10px);
    font-family: Arial, sans-serif;
  }

  #moght-end-modal .modal-card {
    width: 100%;
    max-width: 380px;
    box-sizing: border-box;
    padding: 35px 25px;
    text-align: center;
    color: #eee4ca;
    background: linear-gradient(145deg, #26352d, #101713);
    border: 1px solid #c49b50;
    border-radius: 20px;
    box-shadow: 0 20px 70px #0009;
    animation: moghtAppear .35s ease-out;
  }

  #moght-end-modal .modal-icon {
    font-size: 60px;
    margin-bottom: 15px;
  }

  #moght-end-modal h2 {
    color: #d5ad62;
    font-size: 30px;
    letter-spacing: 3px;
    margin: 0 0 15px;
  }

  #moght-end-modal p {
    font-size: 17px;
    line-height: 1.7;
    color: #d4d7d0;
    margin-bottom: 25px;
  }

  #moght-end-modal button {
    width: 100%;
    padding: 14px;
    color: #172019;
    background: linear-gradient(135deg, #e1bd72, #b68b40);
    border: none;
    border-radius: 10px;
    font-size: 15px;
    font-weight: bold;
    cursor: pointer;
  }

  #moght-end-modal button:hover {
    filter: brightness(1.12);
  }

  @keyframes moghtAppear {
    from {
      opacity: 0;
      transform: translateY(20px) scale(.95);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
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

// ======================================
// GAME STATUS
// ======================================

function updateStatus(move = null) {

  if (chess.isCheckmate()) {

    gameFinished = true;

    const winner =
      chess.turn() === 'w' ? 'BLACK' : 'WHITE';

    status.textContent = 'CHECKMATE! ' + winner + ' WINS!';

    showEndModal(
      'CHECKMATE',
      winner + ' WINS THE GAME!',
      '♛'
    );

    return;
  }

  if (chess.isDraw()) {

    gameFinished = true;

    status.textContent = 'DRAW GAME!';

    showEndModal(
      'GAME OVER',
      'THE GAME ENDED IN A DRAW.',
      '♔'
    );

    return;
  }

  const player =
    chess.turn() === 'w' ? 'WHITE' : 'BLACK';

  let message = player + "'S TURN";

  if (chess.isCheck()) {
    message += ' - CHECK!';
  }

  if (move && move.san) {
    message += ' | Last move: ' + move.san;
  }

  status.textContent = message;
}

// ======================================
// MOVE PIECES
// ======================================

function makeMove(from, to) {

  if (gameFinished) return false;

  const possibleMove = legalMoves.find(
    move => move.to === to
  );

  if (!possibleMove) return false;

  let promotion = 'q';

  if (possibleMove.promotion) {

    const answer = window.prompt(
      'Promote pawn to: q (Queen), r (Rook), b (Bishop), n (Knight)',
      'q'
    );

    const choice = (answer || 'q').toLowerCase();

    promotion =
      ['q', 'r', 'b', 'n'].includes(choice)
        ? choice
        : 'q';
  }

  try {

    const move = chess.move({
      from,
      to,
      promotion
    });

    selectedSquare = null;
    legalMoves = [];

    clearHighlights();
    syncBoard();
    updateStatus(move);

    return true;

  } catch (error) {

    console.error('Move error:', error);
    return false;
  }
}

// ======================================
// POINTER INTERACTION
// ======================================

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', event => {

  if (gameFinished) return;

  const rect = renderer.domElement.getBoundingClientRect();

  pointer.x =
    ((event.clientX - rect.left) / rect.width) * 2 - 1;

  pointer.y =
    -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  const pieceHits = raycaster.intersectObjects(
    [...pieces.values()],
    true
  );

  if (pieceHits.length > 0) {

    let object = pieceHits[0].object;

    while (
      object.parent &&
      !object.userData.square
    ) {
      object = object.parent;
    }

    if (object.userData.square) {

      const clickedSquare = object.userData.square;

      if (selectedSquare) {

        if (makeMove(selectedSquare, clickedSquare)) {
          return;
        }
      }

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

    const clickedSquare =
      squareHits[0].object.userData.square;

    makeMove(selectedSquare, clickedSquare);
  }
});

// ======================================
// NEW GAME
// ======================================

document.getElementById('moght-new-game').addEventListener('click', () => {

  chess.reset();

  gameFinished = false;
  selectedSquare = null;
  legalMoves = [];

  clearHighlights();
  syncBoard();
  hideEndModal();
  updateStatus();
});

// ======================================
// CAMERA RESET
// ======================================

document.getElementById('reset-camera').addEventListener('click', () => {

  camera.position.set(8, 10, 11);
  controls.target.set(0, 0, 0);
  controls.update();
});

// ======================================
// RESPONSIVE
// ======================================

window.addEventListener('resize', () => {

  const width = container.clientWidth;
  const height = container.clientHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
});

// ======================================
// START GAME
// ======================================

syncBoard();
updateStatus();

const loading = document.getElementById('loading');

if (loading) {
  loading.style.display = 'none';
}

function animate() {

  requestAnimationFrame(animate);

  controls.update();
  renderer.render(scene, camera);
}

animate();

console.log('MOGHT 0.3 - Chess Engine Ready');
