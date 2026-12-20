import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { MemorialDog } from "../types/memorial";
import { createMemorialStone } from "./MemorialStone";
import { createLantern, type LanternRig } from "./LanternRow";
import { createChrysanthemum } from "./Chrysanthemum";

interface Props {
  dog: MemorialDog;
  offeringCount: number;
  onNearStoneChange: (isNear: boolean) => void;
  onOffer: () => void;
}

interface AnimatedFlower {
  mesh: THREE.Group;
  targetY: number;
  delay: number;
  age: number;
}

function hillHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const dome = Math.max(0, 1 - dist / 26) * 4.2;
  const wave = Math.sin(x * 0.22) * Math.cos(z * 0.22) * 0.7;
  return dome * dome * 0.28 + wave;
}

function createSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0.0, "#050814");
  grad.addColorStop(0.45, "#111b3a");
  grad.addColorStop(0.75, "#282856");
  grad.addColorStop(1.0, "#121a2d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function StarlightHillScene({
  dog,
  offeringCount,
  onNearStoneChange,
  onOffer,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const offeringRef = useRef(offeringCount);
  const onOfferRef = useRef(onOffer);
  const onNearRef = useRef(onNearStoneChange);

  const stoneLitSetterRef = useRef<((lit: boolean) => void) | null>(null);
  const lanternLitSettersRef = useRef<Array<(lit: boolean) => void>>([]);
  const altarLightRef = useRef<THREE.PointLight | null>(null);
  const flowerGroupRef = useRef<THREE.Group | null>(null);
  const animatedFlowersRef = useRef<AnimatedFlower[]>([]);
  const centerYRef = useRef<number>(0);

  offeringRef.current = offeringCount;
  onOfferRef.current = onOffer;
  onNearRef.current = onNearStoneChange;

  useEffect(() => {
    const isLit = offeringCount > 0;
    stoneLitSetterRef.current?.(isLit);
    for (const setLanternLit of lanternLitSettersRef.current) {
      setLanternLit(isLit);
    }
    if (altarLightRef.current) {
      altarLightRef.current.intensity = isLit
        ? 1.5 + Math.min((offeringCount - 1) * 0.25, 2.0)
        : 0;
    }

    const flowerGroup = flowerGroupRef.current;
    if (!flowerGroup) return;

    while (flowerGroup.children.length > 0) {
      flowerGroup.remove(flowerGroup.children[0]);
    }
    animatedFlowersRef.current = [];

    const countToShow = Math.min(offeringCount, 12);
    const baseY = centerYRef.current;
    for (let i = 0; i < countToShow; i++) {
      const flower = createChrysanthemum();
      const angle =
        ((i - (countToShow - 1) / 2) / Math.max(countToShow, 1)) * 1.4;
      const radius = 1.15 + (i % 2) * 0.35;
      const fx = Math.sin(angle) * radius;
      const fz = 0.75 + Math.cos(angle) * radius * 0.55;
      const targetY = hillHeight(fx, fz) - baseY + 0.02;

      const isNewest = i === countToShow - 1;
      flower.position.set(fx, isNewest ? targetY + 1.8 : targetY, fz);
      flower.rotation.y = i * 0.7;
      flowerGroup.add(flower);

      if (isNewest) {
        animatedFlowersRef.current.push({
          mesh: flower,
          targetY,
          delay: 0,
          age: 0,
        });
      }
    }
  }, [offeringCount]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d1a);
    scene.fog = new THREE.FogExp2(0x141b33, 0.022);

    const camera = new THREE.PerspectiveCamera(
      65,
      container.clientWidth / container.clientHeight,
      0.1,
      240
    );
    camera.rotation.order = "YXZ";

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const skyGeo = new THREE.SphereGeometry(120, 32, 24);
    const skyMat = new THREE.MeshBasicMaterial({
      map: createSkyTexture(),
      side: THREE.BackSide,
      depthWrite: false,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    const ambient = new THREE.AmbientLight(0x9bb0e0, 0.85);
    scene.add(ambient);

    const moonLight = new THREE.DirectionalLight(0xe0e7ff, 1.5);
    moonLight.position.set(10, 18, 12);
    moonLight.castShadow = true;
    scene.add(moonLight);

    const planeGeo = new THREE.PlaneGeometry(80, 80, 96, 96);
    planeGeo.rotateX(-Math.PI / 2);
    const pos = planeGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const grassColor = new THREE.Color(0x162b38);
    const pathColor = new THREE.Color(0x3a475c);
    const tempColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, hillHeight(x, z));

      const isPath = Math.abs(x) < 1.35 && z > -1 && z < 16;
      const edgeFactor = isPath ? Math.max(0, 1 - Math.abs(x) / 1.35) : 0;
      tempColor.copy(grassColor).lerp(pathColor, edgeFactor * 0.85);
      colors[i * 3] = tempColor.r;
      colors[i * 3 + 1] = tempColor.g;
      colors[i * 3 + 2] = tempColor.b;
    }
    planeGeo.computeVertexNormals();
    planeGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const hillMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
    });
    const hill = new THREE.Mesh(planeGeo, hillMat);
    hill.receiveShadow = true;
    scene.add(hill);

    const initialLit = offeringRef.current > 0;
    const stoneRig = createMemorialStone(
      dog.name,
      dog.breed,
      dog.epitaph,
      dog.photoUrl,
      initialLit
    );
    const centerY = hillHeight(0, 0);
    centerYRef.current = centerY;
    stoneRig.group.position.set(0, centerY - 0.1, 0);
    scene.add(stoneRig.group);
    stoneLitSetterRef.current = stoneRig.setLit;

    const flowerGroup = new THREE.Group();
    flowerGroup.position.set(0, centerY, 0);
    scene.add(flowerGroup);
    flowerGroupRef.current = flowerGroup;

    const lanternCoords = [
      [-1.8, 11.5],
      [1.8, 11.5],
      [-1.8, 7.5],
      [1.8, 7.5],
      [-1.8, 3.8],
      [1.8, 3.8],
    ];
    const lanternSetters: Array<(lit: boolean) => void> = [];
    for (const [lx, lz] of lanternCoords) {
      const lanternRig: LanternRig = createLantern(initialLit);
      lanternRig.group.position.set(lx, hillHeight(lx, lz) - 0.05, lz);
      scene.add(lanternRig.group);
      lanternSetters.push(lanternRig.setLit);
    }
    lanternLitSettersRef.current = lanternSetters;

    const altarLight = new THREE.PointLight(0xffcf70, initialLit ? 1.5 : 0, 9);
    altarLight.position.set(0, centerY + 1.4, 1.3);
    scene.add(altarLight);
    altarLightRef.current = altarLight;

    const starCount = 1400;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 140;
      starPositions[i * 3 + 1] = Math.random() * 55 + 5;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.38,
      transparent: true,
      opacity: 0.92,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    const fireflyCount = 240;
    const fireflyBase = new Float32Array(fireflyCount * 3);
    const fireflyPositions = new Float32Array(fireflyCount * 3);
    for (let i = 0; i < fireflyCount; i++) {
      const fx = (Math.random() - 0.5) * 34;
      const fz = (Math.random() - 0.5) * 34;
      const fy = hillHeight(fx, fz) + 0.7 + Math.random() * 2.4;
      fireflyBase[i * 3] = fx;
      fireflyBase[i * 3 + 1] = fy;
      fireflyBase[i * 3 + 2] = fz;
      fireflyPositions[i * 3] = fx;
      fireflyPositions[i * 3 + 1] = fy;
      fireflyPositions[i * 3 + 2] = fz;
    }
    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(fireflyPositions, 3)
    );
    const fireflyMat = new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.22,
      transparent: true,
      opacity: 0.85,
    });
    const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
    scene.add(fireflies);

    const eyeHeight = 1.75;
    const startX = 0;
    const startZ = 13.5;
    const playerPos = new THREE.Vector3(
      startX,
      hillHeight(startX, startZ) + eyeHeight,
      startZ
    );
    let verticalVel = 0;
    let isGrounded = true;
    let yaw = 0;
    let pitch = -0.04;

    const applyCameraRotation = () => {
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
    };
    applyCameraRotation();

    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    const sensitivity = 0.0022;

    const onCanvasClick = () => {
      if (document.pointerLockElement !== renderer.domElement) {
        renderer.domElement.requestPointerLock?.();
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (document.pointerLockElement === renderer.domElement) return;
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === renderer.domElement) {
        yaw -= e.movementX * sensitivity;
        pitch -= e.movementY * sensitivity;
      } else if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        yaw -= dx * sensitivity * 1.4;
        pitch -= dy * sensitivity * 1.4;
      } else {
        return;
      }
      const maxPitch = Math.PI / 2 - 0.08;
      pitch = Math.max(-maxPitch, Math.min(maxPitch, pitch));
      applyCameraRotation();
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    renderer.domElement.addEventListener("click", onCanvasClick);
    renderer.domElement.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);

    const keys = new Set<string>();
    let lastNearState = false;

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if (e.code === "Space" && isGrounded) {
        verticalVel = 6.2;
        isGrounded = false;
      }
      if (k === "e" && lastNearState) {
        onOfferRef.current();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();
    const moveDir = new THREE.Vector3();

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", onResize);

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const speed = keys.has("shift") ? 10.5 : 5.6;

      forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      moveDir.set(0, 0, 0);

      if (keys.has("w")) moveDir.add(forward);
      if (keys.has("s")) moveDir.sub(forward);
      if (keys.has("d")) moveDir.add(right);
      if (keys.has("a")) moveDir.sub(right);

      if (moveDir.lengthSq() > 0) {
        moveDir.normalize().multiplyScalar(speed * dt);
        playerPos.x += moveDir.x;
        playerPos.z += moveDir.z;
      }

      const maxRadius = 31;
      const dist = Math.hypot(playerPos.x, playerPos.z);
      if (dist > maxRadius) {
        const ratio = maxRadius / dist;
        playerPos.x *= ratio;
        playerPos.z *= ratio;
      }

      const stoneDist = Math.hypot(playerPos.x, playerPos.z);
      const minStoneDist = 1.45;
      if (stoneDist < minStoneDist) {
        const safeDist = stoneDist || 0.001;
        playerPos.x = (playerPos.x / safeDist) * minStoneDist;
        playerPos.z = (playerPos.z / safeDist) * minStoneDist;
      }

      const isNear = stoneDist <= 4.3;
      if (isNear !== lastNearState) {
        lastNearState = isNear;
        onNearRef.current(isNear);
      }

      const groundEyeY = hillHeight(playerPos.x, playerPos.z) + eyeHeight;
      verticalVel -= 16 * dt;
      playerPos.y += verticalVel * dt;

      if (playerPos.y <= groundEyeY) {
        playerPos.y = groundEyeY;
        verticalVel = 0;
        isGrounded = true;
      }

      camera.position.copy(playerPos);

      const activeFlowers = animatedFlowersRef.current;
      for (let i = activeFlowers.length - 1; i >= 0; i--) {
        const item = activeFlowers[i];
        item.age += dt;
        const t = Math.min(item.age / 0.85, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        const startOffset = 1.8;
        item.mesh.position.y = item.targetY + startOffset * (1 - eased);
        item.mesh.rotation.z = (1 - eased) * 0.25;
        if (t >= 1) {
          item.mesh.position.y = item.targetY;
          item.mesh.rotation.z = 0;
          activeFlowers.splice(i, 1);
        }
      }

      const fAttr = fireflyGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fireflyCount; i++) {
        const bx = fireflyBase[i * 3];
        const by = fireflyBase[i * 3 + 1];
        const bz = fireflyBase[i * 3 + 2];
        fAttr.setXYZ(
          i,
          bx + Math.sin(elapsed * 0.8 + i) * 0.45,
          by + Math.cos(elapsed * 1.1 + i * 0.7) * 0.35,
          bz + Math.sin(elapsed * 0.7 + i * 1.3) * 0.45
        );
      }
      fAttr.needsUpdate = true;

      if (altarLightRef.current && offeringRef.current > 0) {
        const baseIntensity =
          1.5 + Math.min((offeringRef.current - 1) * 0.25, 2.0);
        altarLightRef.current.intensity =
          baseIntensity + Math.sin(elapsed * 7.5) * 0.14;
      }

      stars.rotation.y += 0.00035;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      renderer.domElement.removeEventListener("click", onCanvasClick);
      renderer.domElement.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", onResize);
      stoneRig.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [dog.id, dog.name, dog.breed, dog.epitaph, dog.photoUrl]);

  return (
    <div
      ref={containerRef}
      style={{ width: "100vw", height: "100vh", cursor: "crosshair" }}
    />
  );
}