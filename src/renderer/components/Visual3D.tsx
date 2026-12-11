import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

function createBaseScene(container: HTMLDivElement, camZ: number) {
  const scene = new THREE.Scene();
  const w = container.clientWidth || 260;
  const h = container.clientHeight || 190;
  const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 50);
  camera.position.set(0, 0, camZ);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  scene.add(new THREE.AmbientLight(0xdbe4f5, 0.55));
  const key = new THREE.DirectionalLight(0xffe7bf, 2.5);
  key.position.set(4, 5, 6);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x5b8eff, 1.8);
  rim.position.set(-5, -3, 4);
  scene.add(rim);

  const resizeObserver = new ResizeObserver(() => {
    const nw = container.clientWidth || 260;
    const nh = container.clientHeight || 190;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  });
  resizeObserver.observe(container);

  return { scene, camera, renderer, resizeObserver };
}

/**
 * #2 — Interactive 3D Shamir Secret Sharing Core:
 * Visually splits a central cryptographic crystal into N orbiting shards,
 * illuminating K active threshold shards in brushed brass.
 */
export const ShamirCore3D: React.FC<{ totalShares: number; threshold: number }> = ({
  totalShares,
  threshold,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ totalShares, threshold });

  useEffect(() => {
    propsRef.current = { totalShares, threshold };
  }, [totalShares, threshold]);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    const { scene, camera, renderer, resizeObserver } = createBaseScene(container, 5.8);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf2c46d,
      emissive: 0x5c3e0f,
      emissiveIntensity: 0.45,
      metalness: 0.9,
      roughness: 0.22,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x3b4b66,
      metalness: 0.85,
      roughness: 0.35,
    });
    const wireMat = new THREE.LineBasicMaterial({
      color: 0xe3ba66,
      transparent: true,
      opacity: 0.4,
    });

    const root = new THREE.Group();
    scene.add(root);

    // Central secret crystal
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), brassMat);
    root.add(core);

    const orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.015, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x31415d, transparent: true, opacity: 0.55 })
    );
    orbitRing.rotation.x = Math.PI / 2.6;
    root.add(orbitRing);

    // Pool of up to 7 shard meshes + connecting lines
    const shardGeo = new THREE.OctahedronGeometry(0.26, 0);
    const shards: THREE.Mesh[] = [];
    const lines: THREE.Line[] = [];

    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(shardGeo, steelMat);
      root.add(m);
      shards.push(m);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(1, 0, 0),
      ]);
      const l = new THREE.Line(lineGeo, wireMat);
      root.add(l);
      lines.push(l);
    }

    let animId = 0;
    const timer = new THREE.Timer();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      timer.update();
      const t = timer.getElapsed();
      const { totalShares: n, threshold: k } = propsRef.current;

      core.rotation.y = t * 0.65;
      core.rotation.x = Math.sin(t * 0.5) * 0.25;
      orbitRing.rotation.z = -t * 0.2;

      for (let i = 0; i < 7; i++) {
        const visible = i < n;
        shards[i].visible = visible;
        lines[i].visible = visible && i < k;
        if (!visible) continue;

        const angle = (i / n) * Math.PI * 2 + t * 0.45;
        const radius = 1.55;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle * 1.2 + i) * 0.42;
        const z = Math.sin(angle) * radius * 0.72;

        shards[i].position.set(x, y, z);
        shards[i].rotation.y = -t * 1.1 + i;
        shards[i].rotation.x = t * 0.7;
        shards[i].material = i < k ? brassMat : steelMat;

        if (i < k) {
          const pos = lines[i].geometry.attributes.position as THREE.BufferAttribute;
          pos.setXYZ(1, x, y, z);
          pos.needsUpdate = true;
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={ref} className="w-full h-[180px] select-none pointer-events-none" />;
};

/**
 * #3 — 3D Armored USB Physical Key:
 * Glows in brushed brass/cobalt when a removable USB drive is detected in Windows.
 */
export const UsbKey3D: React.FC<{ connected: boolean }> = ({ connected }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const connRef = useRef(connected);

  useEffect(() => {
    connRef.current = connected;
  }, [connected]);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    const { scene, camera, renderer, resizeObserver } = createBaseScene(container, 4.8);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x182233,
      metalness: 0.88,
      roughness: 0.3,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.94,
      roughness: 0.2,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf2c46d,
      metalness: 0.92,
      roughness: 0.22,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x334462,
      emissive: 0x223047,
      emissiveIntensity: 0.6,
    });

    const usbGroup = new THREE.Group();
    usbGroup.rotation.z = -0.35;
    scene.add(usbGroup);

    // Main armored titanium casing
    const casing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.68, 0.26), bodyMat);
    usbGroup.add(casing);

    // Brass trim collar
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.7, 0.28), brassMat);
    collar.position.x = 0.85;
    usbGroup.add(collar);

    // Metallic USB-A connector plug
    const plug = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.16), steelMat);
    plug.position.x = 1.24;
    usbGroup.add(plug);

    // Status LED bar embedded in casing
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.28), ledMat);
    led.position.set(-0.2, 0, 0);
    usbGroup.add(led);

    // Keychain metal ring on the tail
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 16, 32), brassMat);
    ring.position.x = -1.04;
    usbGroup.add(ring);

    let animId = 0;
    const timer = new THREE.Timer();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      timer.update();
      const t = timer.getElapsed();
      const isConn = connRef.current;

      usbGroup.rotation.y = t * 0.75;
      usbGroup.rotation.x = Math.sin(t * 0.9) * 0.22;
      usbGroup.position.y = Math.sin(t * 1.4) * 0.08;

      const targetHex = isConn ? 0xf3d99b : 0x334462;
      ledMat.emissive.lerp(new THREE.Color(targetHex), 0.1);
      ledMat.emissiveIntensity = isConn ? 2.4 + Math.sin(t * 4) * 0.4 : 0.4;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={ref} className="w-full h-[170px] select-none pointer-events-none" />;
};

/**
 * #4 — 3D Gyroscopic Health Core:
 * Stable brushed-brass alignment at high score; amber/rose wobble when weak/reused passwords exist.
 */
export const HealthGyro3D: React.FC<{ score: number }> = ({ score }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const scoreRef = useRef(score);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    const { scene, camera, renderer, resizeObserver } = createBaseScene(container, 5.2);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xf2c46d,
      emissive: 0x5c3e0f,
      emissiveIntensity: 0.6,
      metalness: 0.88,
      roughness: 0.24,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x5b6c87,
      metalness: 0.9,
      roughness: 0.26,
    });

    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 0), coreMat);
    scene.add(core);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.038, 16, 64), coreMat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.028, 16, 64), ringMat);
    const ring3 = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.02, 16, 64), ringMat);
    scene.add(ring1, ring2, ring3);

    let animId = 0;
    const timer = new THREE.Timer();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      timer.update();
      const t = timer.getElapsed();
      const s = scoreRef.current;

      const targetColor = s >= 85 ? 0x4fe0b5 : s >= 55 ? 0xf2c46d : 0xff7084;
      coreMat.color.lerp(new THREE.Color(targetColor), 0.08);
      coreMat.emissive.lerp(new THREE.Color(targetColor), 0.08);
      coreMat.emissiveIntensity = s >= 85 ? 0.35 : 0.7;

      const speed = s >= 85 ? 0.65 : 1.35;
      core.rotation.y = t * speed;
      core.rotation.x = t * 0.4;

      ring1.rotation.x = t * speed;
      ring1.rotation.y = t * 0.45;
      ring2.rotation.y = -t * speed * 0.8;
      ring2.rotation.z = t * 0.35;
      ring3.rotation.x = -t * 0.45;
      ring3.rotation.z = t * 0.25;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={ref} className="w-full h-[180px] select-none pointer-events-none" />;
};
