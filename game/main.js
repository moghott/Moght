
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const container = document.getElementById('game-container');
const status = document.getElementById('status');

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

scene.add(new THREE.AmbientLight(0xffffff, 1.1));

const light = new THREE.DirectionalLight(0xffe6bd, 2.5);
light.position.set(-5, 12, 7);
light.castShadow = true;
scene.add(light);

// Materials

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

// Board

const board = new THREE.Group();
scene.add(board);

const squareSize = 1;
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

const squareGeometry = new THREE.BoxGeometry(1, 0.12, 1);

const pieces = [];
const squares = [];

for (let row = 0; row < 8; row++) {
  for (let col = 0; col < 8; col++) {

    const material = new THREE.MeshStandardMaterial({
      color: (row + col) % 2 === 0 ? 0xb69b69 : 0x34433c,
      roughness: 0.65
    });

    const square = new THREE.Mesh(squareGeometry, material);

    square.position.set(
      col - offset,
      0,
      row - offset
    );

    square.userData = { row, col };
    square.receiveShadow = true;

    board.add(square);
    squares.push(square);
  }
}

// Piece builder

function addCylinder(group, radiusTop, radiusBottom, height, y, material) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 24),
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

function createPiece(type, color, row, col) {

  const group = new THREE.Group();
  const material = color === 'white'
    ? whiteMaterial
    : blackMaterial;

  addCylinder(group, 0.27, 0.34, 0.12, 0.07, goldMaterial);
  addCylinder(group, 0.22, 0.27, 0.15, 0.19, material);
  addCylinder(group, 0.14, 0.19, 0.25, 0.39, material);

  if (type === 'pawn') {
    addSphere(group, 0.16, 0.63, material);
  }

  if (type === 'rook') {
    addCylinder(group, 0.22, 0.17, 0.25, 0.63, material);
    addCylinder(group, 0.23, 0.23, 0.08, 0.80, goldMaterial);
  }

  if (type === 'knight') {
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

  if (type === 'bishop') {
    addSphere(group, 0.18, 0.69, material);
    addSphere(group, 0.07, 0.91, goldMaterial);
  }

  if (type === 'queen') {
    addCylinder(group, 0.25, 0.15, 0.35, 0.68, material);
    addSphere(group, 0.17, 0.93, goldMaterial);
  }

  if (type === 'king') {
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

  group.position.set(col - offset, 0.07, row - offset);

  group.userData = {
    type,
    color,
    row,
    col
  };

  board.add(group);
  pieces.push(group);
}

// Initial position

const backRow = [
  'rook', 'knight', 'bishop', 'queen',
  'king', 'bishop', 'knight', 'rook'
];

for (let col = 0; col < 8; col++) {
  createPiece(backRow[col], 'black', 0, col);
  createPiece('pawn', 'black', 1, col);

  createPiece('pawn', 'white', 6, col);
  createPiece(backRow[col], 'white', 7, col);
}

// Selection and movement prototype

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let selected = null;
let turn = 'white';

function onPointerDown(event) {

  const rect = renderer.domElement.getBoundingClientRect();

  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  const pieceHits = raycaster.intersectObjects(pieces, true);

  if (pieceHits.length > 0) {

    let object = pieceHits[0].object;

    while (object.parent && !pieces.includes(object)) {
      object = object.parent;
    }

    if (pieces.includes(object) && object.userData.color === turn) {
      selected = object;
      status.textContent = 'Selected: ' + object.userData.type;
      return;
    }
  }

  const squareHits = raycaster.intersectObjects(squares);

  if (selected && squareHits.length > 0) {

    const square = squareHits[0].object;
    const { row, col } = square.userData;

    const target = pieces.find(piece =>
      piece.userData.row === row &&
      piece.userData.col === col
    );

    if (target === selected) return;

    if (target) {
      if (target.userData.color === turn) return;

      board.remove(target);
      pieces.splice(pieces.indexOf(target), 1);
    }

    selected.position.set(
      col - offset,
      0.07,
      row - offset
    );

    selected.userData.row = row;
    selected.userData.col = col;

    selected = null;

    turn = turn === 'white' ? 'black' : 'white';
    status.textContent = turn.charAt(0).toUpperCase() +
      turn.slice(1) + "'s turn";
  }
}

renderer.domElement.addEventListener('pointerdown', onPointerDown);

document.getElementById('reset-camera').addEventListener('click', () => {
  camera.position.set(8, 10, 11);
  controls.target.set(0, 0, 0);
  controls.update();
});

// Shadows

pieces.forEach(piece => {
  piece.traverse(object => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
});

// Responsive display

window.addEventListener('resize', () => {
  const width = container.clientWidth;
  const height = container.clientHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
});

// Animation

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

document.getElementById('loading').style.display = 'none';

animate();
                                  
