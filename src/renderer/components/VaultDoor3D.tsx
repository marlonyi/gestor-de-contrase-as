import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createCombinationDial, createDepositWall } from './vaultRoom';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface VaultDoor3DProps {
  passwordLength: number;
  usbConnected: boolean;
  isUnlocking: boolean;
  isOpening?: boolean;
  /** 'portrait' encuadra la puerta arriba, para pantallas de celular. */
  layout?: 'side' | 'portrait';
}

export const VaultDoor3D: React.FC<VaultDoor3DProps> = ({
  passwordLength,
  usbConnected,
  isUnlocking,
  isOpening = false,
  layout = 'side',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ passwordLength, usbConnected, isUnlocking, isOpening });

  useEffect(() => {
    stateRef.current = { passwordLength, usbConnected, isUnlocking, isOpening };
  }, [passwordLength, usbConnected, isUnlocking, isOpening]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07080f, 0.065);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);

    // En escritorio la puerta va a la izquierda del panel; en el celular, arriba del formulario
    const portrait = layout === 'portrait';
    const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(18));
    let idleCamX = 0;
    let idleCamY = 0;
    let idleCamZ = 12.6;
    let halfHeight = 0;
    const frameCamera = (w: number, h: number) => {
      const aspect = w / h;
      // En vertical la cámara se aleja hasta que la puerta quepa a lo ancho
      idleCamZ = portrait ? THREE.MathUtils.clamp(3.15 / (TAN_HALF_FOV * aspect), 17, 30) : 12.6;
      halfHeight = TAN_HALF_FOV * idleCamZ;
      // Escritorio: el panel ocupa ~46% de la derecha. Celular: puerta centrada al 30% de alto
      idleCamX = portrait ? 0 : 0.46 * halfHeight * aspect;
      idleCamY = portrait ? -0.4 * halfHeight : -0.05;
      (scene.fog as THREE.FogExp2).density = (0.065 * 12.6) / idleCamZ;
    };
    frameCamera(width, height);
    camera.position.set(idleCamX, idleCamY, idleCamZ);
    camera.lookAt(idleCamX, idleCamY, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    // Mapa de entorno generado localmente: sin él, el metal se ve negro
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.65;

    // --- Studio & Vault Interior Lighting ---
    scene.add(new THREE.AmbientLight(0xcfdaf0, 0.5));

    const keyLight = new THREE.DirectionalLight(0xffe7bf, 2.8);
    keyLight.position.set(4.5, 5.5, 7.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4f7fe8, 2.0);
    rimLight.position.set(-6.0, -3.0, 5.0);
    scene.add(rimLight);

    const frontFill = new THREE.PointLight(0xd9a84e, 2.0, 14);
    frontFill.position.set(0.5, 1.2, 5.0);
    scene.add(frontFill);

    // Lights inside the 3D vault corridor (intensify as door swings open)
    const tunnelLightNear = new THREE.PointLight(0xf3d99b, 0.0, 12);
    tunnelLightNear.position.set(0, 0.4, -2.0);
    scene.add(tunnelLightNear);

    const tunnelLightFar = new THREE.PointLight(0x6b9bff, 0.0, 16);
    tunnelLightFar.position.set(0, 0, -6.5);
    scene.add(tunnelLightFar);

    // --- PBR Metallic Materials ---
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x17202f,
      metalness: 0.88,
      roughness: 0.32,
    });

    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x0d131d,
      metalness: 0.9,
      roughness: 0.4,
    });

    const brushedSteelMat = new THREE.MeshStandardMaterial({
      color: 0x62738c,
      metalness: 0.92,
      roughness: 0.24,
    });

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xdca94e,
      metalness: 0.93,
      roughness: 0.2,
    });

    const statusHaloMat = new THREE.MeshStandardMaterial({
      color: 0x334462,
      emissive: 0x26354d,
      emissiveIntensity: 0.8,
      metalness: 0.4,
      roughness: 0.3,
    });

    const tunnelGlowRingMat = new THREE.MeshStandardMaterial({
      color: 0xf3d99b,
      emissive: 0xe3ba66,
      emissiveIntensity: 0.0,
      metalness: 0.5,
      roughness: 0.25,
    });

    // --- Root Assembly ---
    const assemblyGroup = new THREE.Group();
    scene.add(assemblyGroup);

    // --- 3D ARMORED INTERIOR CORRIDOR (revealed when the door opens) ---
    const tunnelGroup = new THREE.Group();
    assemblyGroup.add(tunnelGroup);

    // Cylindrical steel chamber wall extending deep into -Z
    const tunnelWallMat = new THREE.MeshStandardMaterial({
      color: 0x101724,
      metalness: 0.82,
      roughness: 0.45,
      side: THREE.BackSide,
    });
    const tunnelShell = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.15, 11.5, 48, 1, true),
      tunnelWallMat
    );
    tunnelShell.rotation.x = Math.PI / 2;
    tunnelShell.position.z = -5.8;
    tunnelGroup.add(tunnelShell);

    // 7 Structural titanium ribs + warm recessed light rings along the corridor
    const ribGeo = new THREE.TorusGeometry(2.12, 0.09, 16, 48);
    const lightStripGeo = new THREE.TorusGeometry(2.04, 0.022, 12, 48);
    for (let i = 0; i < 7; i++) {
      const zPos = -0.8 - i * 1.45;
      const rib = new THREE.Mesh(ribGeo, darkSteelMat);
      rib.position.z = zPos;
      tunnelGroup.add(rib);

      const lightStrip = new THREE.Mesh(lightStripGeo, tunnelGlowRingMat);
      lightStrip.position.z = zPos - 0.12;
      tunnelGroup.add(lightStrip);
    }

    // 6 Longitudinal interior steel beams for strong 3D perspective lines
    const beamGeo = new THREE.BoxGeometry(0.12, 0.12, 11.2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const beam = new THREE.Mesh(beamGeo, brushedSteelMat);
      beam.position.set(Math.cos(a) * 2.02, Math.sin(a) * 2.02, -5.8);
      beam.rotation.z = a;
      tunnelGroup.add(beam);
    }

    // Fixed Outer Armored Frame (stays anchored to the tunnel entrance)
    const fixedFrame = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.19, 24, 64), darkSteelMat);
    fixedFrame.position.z = 0.0;
    assemblyGroup.add(fixedFrame);

    const frameBrassTrim = new THREE.Mesh(new THREE.TorusGeometry(2.16, 0.024, 16, 64), brassMat);
    frameBrassTrim.position.z = 0.16;
    assemblyGroup.add(frameBrassTrim);

    // Heavy left-side machined hinge barrels
    const hingeGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.58, 20);
    for (const yPos of [-0.95, 0.95]) {
      const hingeBarrel = new THREE.Mesh(hingeGeo, brushedSteelMat);
      hingeBarrel.position.set(-2.26, yPos, 0.14);
      assemblyGroup.add(hingeBarrel);
    }

    // --- HINGED ARMORED DOOR (pivots cleanly outward on left hinge x = -2.22) ---
    const doorHingeGroup = new THREE.Group();
    doorHingeGroup.position.set(-2.22, 0, 0.12);
    assemblyGroup.add(doorHingeGroup);

    const doorBodyGroup = new THREE.Group();
    doorBodyGroup.position.set(2.22, 0, 0);
    doorHingeGroup.add(doorBodyGroup);

    // Main circular armored door plate
    const doorBase = new THREE.Mesh(new THREE.CylinderGeometry(2.06, 2.12, 0.44, 64), titaniumMat);
    doorBase.rotation.x = Math.PI / 2;
    doorBodyGroup.add(doorBase);

    // Rear locking plate detail (visible as door swings open)
    const rearPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.08, 48), darkSteelMat);
    rearPlate.rotation.x = Math.PI / 2;
    rearPlate.position.z = -0.24;
    doorBodyGroup.add(rearPlate);

    // Outer recessed bezel
    const outerBezel = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.12, 24, 64), darkSteelMat);
    outerBezel.position.z = 0.18;
    doorBodyGroup.add(outerBezel);

    // Fine brass hairline ring
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.025, 16, 64), brassMat);
    brassRing.position.z = 0.23;
    doorBodyGroup.add(brassRing);

    // 24 perimeter machined hex rivets
    const studGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.08, 6);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const stud = new THREE.Mesh(studGeo, i % 6 === 0 ? brassMat : brushedSteelMat);
      stud.rotation.x = Math.PI / 2;
      stud.position.set(Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0.24);
      doorBodyGroup.add(stud);
    }

    // Recessed inner chamber
    const innerChamber = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.42, 0.12, 48),
      darkSteelMat
    );
    innerChamber.rotation.x = Math.PI / 2;
    innerChamber.position.z = 0.2;
    doorBodyGroup.add(innerChamber);

    // Emissive status halo
    const statusHalo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.032, 16, 48), statusHaloMat);
    statusHalo.position.z = 0.28;
    doorBodyGroup.add(statusHalo);

    // 8 Radial titanium locking bolts
    const bolts: Array<{ mesh: THREE.Mesh; angle: number }> = [];
    const boltGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.68, 20);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const bolt = new THREE.Mesh(boltGeo, i % 2 === 0 ? brushedSteelMat : brassMat);
      bolt.rotation.z = angle - Math.PI / 2;
      bolt.position.set(Math.cos(angle) * 2.15, Math.sin(angle) * 2.15, -0.02);
      doorBodyGroup.add(bolt);
      bolts.push({ mesh: bolt, angle });
    }

    // --- 5-Spoke Machined Brass Handwheel ---
    const wheelGroup = new THREE.Group();
    wheelGroup.position.z = 0.45;
    doorBodyGroup.add(wheelGroup);

    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.085, 24, 64), brassMat);
    wheelGroup.add(wheelRim);

    const spokeGeo = new THREE.CylinderGeometry(0.048, 0.068, 1.05, 16);
    const knobGeo = new THREE.CylinderGeometry(0.075, 0.062, 0.22, 16);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, brassMat);
      spoke.rotation.z = angle - Math.PI / 2;
      spoke.position.set(Math.cos(angle) * 0.6, Math.sin(angle) * 0.6, 0);
      wheelGroup.add(spoke);

      const knob = new THREE.Mesh(knobGeo, titaniumMat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(Math.cos(angle) * 1.16, Math.sin(angle) * 1.16, 0.12);
      wheelGroup.add(knob);
    }

    const hubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.28, 32), titaniumMat);
    hubBase.rotation.x = Math.PI / 2;
    hubBase.position.z = 0.04;
    wheelGroup.add(hubBase);

    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 32), brassMat);
    hubCap.rotation.x = Math.PI / 2;
    hubCap.position.z = 0.19;
    wheelGroup.add(hubCap);

    // --- Cuarto de la bóveda: pared de cajillas, dial numerado y linterna ---
    scene.add(createDepositWall());

    const { dial, marker } = createCombinationDial();
    assemblyGroup.add(dial, marker);

    const flashlight = new THREE.PointLight(0xffd9a0, 14, 7, 1.6);
    flashlight.position.set(0, 0, 1.2);
    scene.add(flashlight);

    // --- Polvo en suspensión ---
    const dustCount = 420;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2.4 + Math.random() * 3.2;
      dustPositions[i * 3] = Math.cos(a) * r;
      dustPositions[i * 3 + 1] = Math.sin(a) * r;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 3;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0xffe3a8,
        size: 0.032,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    assemblyGroup.add(dust);

    // --- Pointer Parallax & Smooth 3-Phase Opening ---
    let pointerX = -0.75;
    let pointerY = -0.35;
    const onPointerMove = (e: MouseEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', onPointerMove);

    let currentWheelAngle = 0;
    let currentBoltRadius = 2.15;
    let openElapsed = 0;
    let animId = 0;
    const timer = new THREE.Timer();

    const easeInOutCubic = (x: number) =>
      x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);

    const animate = () => {
      animId = requestAnimationFrame(animate);
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);
      const t = timer.getElapsed();
      const {
        passwordLength: pLen,
        usbConnected: usb,
        isUnlocking: unlocking,
        isOpening: opening,
      } = stateRef.current;

      dust.rotation.z = t * (unlocking ? 0.5 : 0.035);
      const dialTarget = unlocking ? dial.rotation.z + 0.09 : pLen * ((Math.PI * 2) / 96) * 5;
      dial.rotation.z += (dialTarget - dial.rotation.z) * 0.12;
      dial.visible = marker.visible = !opening;

      // La linterna sigue al cursor sobre la pared; sin cursor (celular) se pasea sola
      if (portrait) {
        pointerX = Math.sin(t * 0.7) * 0.7;
        pointerY = -0.45 + Math.cos(t * 0.45) * 0.2;
      }
      const lightX = idleCamX + pointerX * halfHeight * camera.aspect;
      const lightY = idleCamY - pointerY * halfHeight;
      flashlight.position.x += (lightX - flashlight.position.x) * 0.08;
      flashlight.position.y += (lightY - flashlight.position.y) * 0.08;
      flashlight.intensity = opening ? 0 : 14;

      if (opening) {
        openElapsed += dt;

        // 1) Pan camera smoothly from left-framed to dead-center (0.0s -> 0.55s)
        const centerT = easeInOutCubic(Math.min(openElapsed / 0.55, 1));
        const camX = idleCamX * (1 - centerT);
        const camY = idleCamY * (1 - centerT);

        // 2) Wheel spins decisively & 8 bolts retract completely (0.0s -> 0.50s)
        const spinT = Math.min(openElapsed / 0.5, 1);
        if (spinT < 1) {
          currentWheelAngle -= dt * (11.0 * (1 - spinT * 0.65));
          wheelGroup.rotation.z = currentWheelAngle;
        }
        currentBoltRadius += (1.52 - currentBoltRadius) * 0.22;
        for (const b of bolts) {
          b.mesh.position.x = Math.cos(b.angle) * currentBoltRadius;
          b.mesh.position.y = Math.sin(b.angle) * currentBoltRadius;
        }

        // 3) Heavy door swings outward to the left (0.42s -> 1.32s)
        const swingRaw = Math.max(0, Math.min((openElapsed - 0.42) / 0.9, 1));
        const swingEased = easeInOutCubic(swingRaw);
        doorHingeGroup.rotation.y = -swingEased * 1.82; // ~104 deg outward swing

        // 4) Interior 3D corridor lights power on sequentially
        tunnelGlowRingMat.emissiveIntensity = swingEased * 1.9;
        tunnelLightNear.intensity = swingEased * 4.5;
        tunnelLightFar.intensity = swingEased * 5.0;

        // 5) Camera flies forward THROUGH the open doorway into the 3D tunnel (0.95s -> 1.75s)
        const dollyRaw = Math.max(0, Math.min((openElapsed - 0.92) / 0.82, 1));
        const dollyEased = easeInOutCubic(dollyRaw);
        const camZ = idleCamZ - dollyEased * (idleCamZ + 3); // termina dentro del túnel

        camera.position.set(camX, camY, camZ);
        camera.lookAt(camX * 0.6, camY, camZ - 6.0);

        // Straighten any idle parallax
        assemblyGroup.rotation.x += (0 - assemblyGroup.rotation.x) * 0.14;
        assemblyGroup.rotation.y += (0 - assemblyGroup.rotation.y) * 0.14;

        statusHaloMat.emissive.lerp(new THREE.Color(0xf3d99b), 0.2);
        statusHaloMat.emissiveIntensity = 2.4;
      } else {
        openElapsed = 0;
        doorHingeGroup.rotation.y += (0 - doorHingeGroup.rotation.y) * 0.12;
        tunnelGlowRingMat.emissiveIntensity = 0;
        tunnelLightNear.intensity = 0;
        tunnelLightFar.intensity = 0;

        camera.position.set(idleCamX, idleCamY, idleCamZ);
        camera.lookAt(idleCamX, idleCamY, 0);

        const targetAngle = unlocking
          ? currentWheelAngle - 0.14
          : -pLen * 0.48 + Math.sin(t * 0.6) * 0.03;
        currentWheelAngle += (targetAngle - currentWheelAngle) * 0.1;
        wheelGroup.rotation.z = currentWheelAngle;

        const targetBoltRadius = unlocking ? 1.75 : pLen >= 8 ? 2.04 : 2.15;
        currentBoltRadius += (targetBoltRadius - currentBoltRadius) * 0.1;
        for (const b of bolts) {
          b.mesh.position.x = Math.cos(b.angle) * currentBoltRadius;
          b.mesh.position.y = Math.sin(b.angle) * currentBoltRadius;
        }

        const targetColor = unlocking
          ? 0x74a1ff
          : usb
            ? 0xf3d99b
            : pLen >= 8
              ? 0xd9a84e
              : 0x2c3c57;
        statusHaloMat.emissive.lerp(new THREE.Color(targetColor), 0.08);
        statusHaloMat.emissiveIntensity = unlocking ? 2.2 : pLen >= 8 || usb ? 1.45 : 0.55;

        const targetRotY = easeOutCubic(Math.min(1, Math.abs(pointerX))) * Math.sign(pointerX) * 0.16 + Math.sin(t * 0.45) * 0.04;
        const targetRotX = pointerY * 0.12 + Math.cos(t * 0.38) * 0.03;
        assemblyGroup.rotation.y += (targetRotY - assemblyGroup.rotation.y) * 0.05;
        assemblyGroup.rotation.x += (targetRotX - assemblyGroup.rotation.x) * 0.05;
      }

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      frameCamera(w, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onPointerMove);
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [layout]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full pointer-events-none select-none"
      aria-label="Puerta de bóveda blindada 3D interactiva"
    />
  );
};
