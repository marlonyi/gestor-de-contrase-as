/** Escenario 3D del login: pared de cajillas de seguridad y dial de combinación. */
import * as THREE from 'three';

const CELL_W = 1.08;
const CELL_H = 0.76;
const DOOR_CLEARANCE = 2.95;

/** Pared de cajillas alrededor de la puerta, con un hueco circular para la bóveda. */
export function createDepositWall(): THREE.Group {
  const wall = new THREE.Group();

  const cells: Array<[number, number]> = [];
  for (let col = -10; col <= 14; col++) {
    for (let row = -9; row <= 9; row++) {
      const x = col * CELL_W;
      const y = row * CELL_H;
      // Distancia del centro de la puerta al punto más cercano de la cajilla
      const nx = Math.max(Math.abs(x) - CELL_W / 2, 0);
      const ny = Math.max(Math.abs(y) - CELL_H / 2, 0);
      if (Math.hypot(nx, ny) < DOOR_CLEARANCE - 0.45) continue;
      cells.push([x, y]);
    }
  }

  const steel = new THREE.MeshStandardMaterial({ color: 0x2a354f, metalness: 0.85, roughness: 0.42 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc99a45, metalness: 0.95, roughness: 0.3 });
  const hole = new THREE.MeshStandardMaterial({ color: 0x05070c, metalness: 0.4, roughness: 0.8 });

  const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, dx: number, dy: number, z: number) => {
    const mesh = new THREE.InstancedMesh(geometry, material, cells.length);
    const matrix = new THREE.Matrix4();
    cells.forEach(([x, y], i) => {
      matrix.setPosition(x + dx, y + dy, z);
      mesh.setMatrixAt(i, matrix);
    });
    wall.add(mesh);
  };

  const keyhole = new THREE.CylinderGeometry(0.075, 0.075, 0.05, 20).rotateX(Math.PI / 2);
  const slot = new THREE.BoxGeometry(0.025, 0.085, 0.02);

  instanced(new THREE.BoxGeometry(CELL_W - 0.07, CELL_H - 0.07, 0.22), steel, 0, 0, -0.85); // puerta de la cajilla
  instanced(new THREE.BoxGeometry(0.34, 0.11, 0.03), brass, -0.18, 0.13, -0.73); // placa del número
  instanced(keyhole, brass, 0.25, -0.1, -0.72);
  instanced(slot, hole, 0.25, -0.1, -0.69);
  instanced(new THREE.BoxGeometry(0.05, CELL_H - 0.26, 0.03), brass, -CELL_W / 2 + 0.12, 0, -0.73); // bisagra

  // Marco de acero que sella el hueco entre la pared y la puerta
  const surround = new THREE.Mesh(new THREE.RingGeometry(2.2, DOOR_CLEARANCE, 96), steel);
  surround.position.z = -0.62;
  wall.add(surround);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(DOOR_CLEARANCE - 0.05, 0.035, 12, 128), brass);
  trim.position.z = -0.58;
  wall.add(trim);

  return wall;
}

function numberTexture(value: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFE3A8';
  ctx.font = '600 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(value), 32, 34);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Dial numerado (0–95) como el de una caja fuerte mecánica. Gira al escribir. */
export function createCombinationDial(): { dial: THREE.Group; marker: THREE.Mesh } {
  const dial = new THREE.Group();
  const tickMat = new THREE.MeshBasicMaterial({ color: 0xd9a441 });
  const minorGeo = new THREE.BoxGeometry(0.012, 0.07, 0.01);
  const majorGeo = new THREE.BoxGeometry(0.024, 0.13, 0.01);

  for (let i = 0; i < 96; i++) {
    const angle = Math.PI / 2 - (i / 96) * Math.PI * 2;
    const major = i % 8 === 0;
    const tick = new THREE.Mesh(major ? majorGeo : minorGeo, tickMat);
    tick.position.set(Math.cos(angle) * 2.52, Math.sin(angle) * 2.52, 0.2);
    tick.rotation.z = angle - Math.PI / 2;
    dial.add(tick);

    if (major) {
      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.24),
        new THREE.MeshBasicMaterial({ map: numberTexture(i), transparent: true, depthWrite: false })
      );
      label.position.set(Math.cos(angle) * 2.74, Math.sin(angle) * 2.74, 0.2);
      label.rotation.z = angle - Math.PI / 2;
      dial.add(label);
    }
  }

  // Índice fijo en la parte superior
  const marker = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.24, 3),
    new THREE.MeshBasicMaterial({ color: 0x4fe0b5 })
  );
  marker.position.set(0, 2.38, 0.32);

  return { dial, marker };
}
