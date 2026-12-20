import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { MemorialDog } from "../types/memorial";
import { createMemorialStone } from "./MemorialStone";
import { createLantern, type LanternRig } from "./LanternRow";
import { createChrysanthemum } from "./Chrysanthemum";
import { createPavilionAndPond, type PavilionPondRig } from "./PavilionAndPond";

interface Props {
  dog: MemorialDog;
  offeringCount: number;
  onNearStoneChange: (isNear: boolean) => void;
  onOffer: () => void;
}

interface PlacedFlower {
  mesh: THREE.Group;
  targetPos: THREE.Vector3;
  startPos: THREE.Vector3;
  age: number;
  duration: number;
  settled: boolean;
}

interface LitSequenceState {
  active: boolean;
  elapsed: number;
  stoneLit: boolean;
  lanternLitStates: boolean[];
  altarTargetIntensity: number;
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

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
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

  const centerYRef = useRef<number>(0);
  const flowerGroupRef = useRef<THREE.Group | null>(null);
  const placedFlowersRef = useRef<PlacedFlower[]>([]);
  const handFlowerRef = useRef<THREE.Group | null>(null);
  const offeringAnimRef = useRef<{
    active: boolean;
    age: number;
    duration: number;
    targetPos: THREE.Vector3;
    flowerIndex: number;
  }>({
    active: false,
    age: 0,
    duration: 0.95,
    targetPos: new THREE.Vector3(),
    flowerIndex: -1,
  });

  const stoneRigRef = useRef<{ setLit: (lit: boolean) => void } | null>(null);
  const lanternRigsRef = useRef<Array<{ rig: LanternRig; distToStone: number }>>([]);
  const altarLightRef = useRef<THREE.PointLight | null>(null);
  const pavilionRigRef = useRef<PavilionPondRig | null>(null);

  const litSeqRef = useRef<LitSequenceState>({
    active: false,
    elapsed: 0,
    stoneLit: false,
    lanternLitStates: [],
    altarTargetIntensity: 0,
  });

  const prevOfferingCountRef = useRef(offeringCount);
  const playerPosRef = useRef(new THREE.Vector3(0, 0, 13.5));

  offeringRef.current = offeringCount;
  onOfferRef.current = onOffer;
  onNearRef.current = onNearStoneChange;

  const photoUrls =
    dog.photoUrls && dog.photoUrls.length > 0
      ? dog.photoUrls
      : dog.photoUrl
        ? [dog.photoUrl]
        : [];
  const tier = dog.planTier ?? "free";
  const canUseAlbum = tier === "plus" || tier === "pro";
  const canUseVideo = tier === "pro";

  useEffect(() => {
    const flowerGroup = flowerGroupRef.current;
    if (!flowerGroup) return;

    const prevCount = prevOfferingCountRef.current;
    const isNewOffering = offeringCount > prevCount;
    prevOfferingCountRef.current = offeringCount;

    while (flowerGroup.children.length > 0) {
      flowerGroup.remove(flowerGroup.children[0]);
    }
    placedFlowersRef.current = [];

    const countToShow = Math.min(offeringCount, 12);
    const baseY = centerYRef.current;

    for (let i = 0; i < countToShow; i++) {
      const flower = createChrysanthemum();
      const angle =
        ((i - (countToShow - 1) / 2) / Math.max(countToShow, 1)) * 1.35;
      const radius = 1.1 + (i % 2) * 0.32;
      const fx = Math.sin(angle) * radius;
      const fz = 0.72 + Math.cos(angle) * radius * 0.52;
      const targetY = hillHeight(fx, fz) - baseY + 0.02;
      const targetPos = new THREE.Vector3(fx, targetY, fz);

      const isNewest = i === countToShow - 1 && isNewOffering;
      const startPos = isNewest
        ? new THREE.Vector3(
            playerPosRef.current.x * 0.35,
            targetY + 0.65,
            Math.max(fz + 1.15, 1.4)
          )
        : targetPos.clone();

      flower.position.copy(isNewest ? startPos : targetPos);
      flower.rotation.y = i * 0.65;
      flowerGroup.add(flower);

      placedFlowersRef.current.push({
        mesh: flower,
        targetPos,
        startPos,
        age: 0,
        duration: 0.9,
        settled: !isNewest,
      });
    }

    if (isNewOffering && countToShow > 0) {
      const newest = placedFlowersRef.current[countToShow - 1];
      offeringAnimRef.current = {
        active: true,
        age: 0,
        duration: 0.95,
        targetPos: newest.targetPos.clone(),
        flowerIndex: countToShow - 1,
      };
      if (handFlowerRef.current) {
        handFlowerRef.current.visible = true;
      }
    }

    const shouldLight = offeringCount > 0;
    const lanternCount = lanternRigsRef.current.length;
    litSeqRef.current = {
      active: shouldLight && isNewOffering,
      elapsed: 0,
      stoneLit: shouldLight && !isNewOffering,
      lanternLitStates: Array.from({ length: lanternCount }, () =>
        shouldLight && !isNewOffering
      ),
      altarTargetIntensity: shouldLight
        ? 1.6 + Math.min((offeringCount - 1) * 0.22, 2.0)
        : 0,
    };

    if (!shouldLight) {
      stoneRigRef.current?.setLit(false);
      for (const entry of lanternRigsRef.current) {
        entry.rig.setLit(false);
      }
      if (altarLightRef.current) altarLightRef.current.intensity = 0;
      pavilionRigRef.current?.setVideoActive(false);
    } else if (!isNewOffering) {
      stoneRigRef.current?.setLit(true);
      for (const entry of lanternRigsRef.current) {
        entry.rig.setLit(true);
      }
      if (altarLightRef.current) {
        altarLightRef.current.intensity =
          1.6 + Math.min((offeringCount - 1) * 0.22, 2.0);
      }
      pavilionRigRef.current?.setVideoActive(true);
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
    stoneRigRef.current = stoneRig;

    // 좌측 정자(책상·책) + 우측 연못(데크·영상)
    const pavilionRig = createPavilionAndPond(hillHeight, {
      photoUrls,
      videoUrl: dog.videoUrl,
      canUseAlbum,
      canUseVideo,
    });
    scene.add(pavilionRig.group);
    pavilionRigRef.current = pavilionRig;
    if (initialLit) pavilionRig.setVideoActive(true);

    const flowerGroup = new THREE.Group();
    flowerGroup.position.set(0, centerY, 0);
    scene.add(flowerGroup);
    flowerGroupRef.current = flowerGroup;

    const handRig = new THREE.Group();
    const handFlower = createChrysanthemum();
    handFlower.scale.setScalar(0.85);
    handRig.add(handFlower);
    handRig.position.set(0.28, -0.32, -0.78);
    handRig.visible = false;
    camera.add(handRig);
    scene.add(camera);
    handFlowerRef.current = handRig;

    const lanternCoords = [
      [-1.8, 11.5],
      [1.8, 11.5],
      [-1.8, 7.5],
      [1.8, 7.5],
      [-1.8, 3.8],
      [1.8, 3.8],
    ];
    const lanternsWithDist = lanternCoords
      .map(([lx, lz]) => ({
        lx,
        lz,
        distToStone: Math.hypot(lx, lz),
      }))
      .sort((a, b) => a.distToStone - b.distToStone);

    const lanternEntries: Array<{ rig: LanternRig; distToStone: number }> = [];
    for (const item of lanternsWithDist) {
      const rig = createLantern(initialLit);
      rig.group.position.set(item.lx, hillHeight(item.lx, item.lz) - 0.05, item.lz);
      scene.add(rig.group);
      lanternEntries.push({ rig, distToStone: item.distToStone });
    }
    lanternRigsRef.current = lanternEntries;

    const altarLight = new THREE.PointLight(0xffcf70, initialLit ? 1.6 : 0, 9);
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
    playerPosRef.current.copy(playerPos);

    let verticalVel = 0;
    let isGrounded = true;
    let walkCycle = 0;
    let yaw = 0;
    let pitch = -0.04;

    let albumMode = false;
    let albumPage = 0;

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
      if (albumMode) return;
      if (document.pointerLockElement !== renderer.domElement) {
        renderer.domElement.requestPointerLock?.();
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (albumMode || document.pointerLockElement === renderer.domElement) return;
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (albumMode) return;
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

      const deskDist = Math.hypot(
        playerPos.x - pavilionRig.deskWorldPos.x,
        playerPos.z - pavilionRig.deskWorldPos.z
      );

      if (k === "f") {
        if (!albumMode && deskDist <= 4.4) {
          albumMode = true;
          albumPage = 0;
          pavilionRig.setBookPage(albumPage, photoUrls.length, photoUrls[0]);
          if (document.pointerLockElement === renderer.domElement) {
            document.exitPointerLock?.();
          }
        } else if (albumMode) {
          albumMode = false;
        }
        return;
      }

      if (e.code === "Space") {
        if (albumMode) {
          e.preventDefault();
          if (canUseAlbum && photoUrls.length > 0) {
            albumPage = (albumPage + 1) % photoUrls.length;
            pavilionRig.setBookPage(albumPage, photoUrls.length, photoUrls[albumPage]);
          }
          return;
        }
        if (isGrounded) {
          verticalVel = 6.2;
          isGrounded = false;
        }
      }

      if (k === "e" && !albumMode && lastNearState && !offeringAnimRef.current.active) {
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
      const isRunning = keys.has("shift");
      const speed = isRunning ? 10.5 : 5.6;

      forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      moveDir.set(0, 0, 0);

      if (!albumMode) {
        if (keys.has("w")) moveDir.add(forward);
        if (keys.has("s")) moveDir.sub(forward);
        if (keys.has("d")) moveDir.add(right);
        if (keys.has("a")) moveDir.sub(right);
      }

      const isMoving = moveDir.lengthSq() > 0;
      if (isMoving) {
        moveDir.normalize().multiplyScalar(speed * dt);
        playerPos.x += moveDir.x;
        playerPos.z += moveDir.z;
        walkCycle += dt * (isRunning ? 13 : 8.2);
      } else {
        walkCycle = THREE.MathUtils.lerp(walkCycle, 0, dt * 6);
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

      const bobY =
        isGrounded && isMoving
          ? Math.abs(Math.sin(walkCycle)) * (isRunning ? 0.11 : 0.065)
          : 0;
      const bobRoll =
        isGrounded && isMoving
          ? Math.cos(walkCycle * 0.5) * (isRunning ? 0.014 : 0.008)
          : 0;

      if (albumMode) {
        camera.position.lerp(
          new THREE.Vector3(
            pavilionRig.deskWorldPos.x,
            pavilionRig.deskWorldPos.y + 1.05,
            pavilionRig.deskWorldPos.z + 1.25
          ),
          dt * 6
        );
        camera.lookAt(
          pavilionRig.deskWorldPos.x,
          pavilionRig.deskWorldPos.y + 0.15,
          pavilionRig.deskWorldPos.z
        );
      } else {
        camera.position.set(playerPos.x, playerPos.y + bobY, playerPos.z);
        camera.rotation.z = bobRoll;
        applyCameraRotation();
      }
      playerPosRef.current.copy(playerPos);

      const offerAnim = offeringAnimRef.current;
      if (offerAnim.active && handFlowerRef.current) {
        offerAnim.age += dt;
        const p = Math.min(offerAnim.age / offerAnim.duration, 1);

        if (p < 0.65) {
          const downT = easeInOutQuad(p / 0.65);
          handFlowerRef.current.visible = true;
          handFlowerRef.current.position.set(
            THREE.MathUtils.lerp(0.28, 0.04, downT),
            THREE.MathUtils.lerp(-0.32, -0.78, downT),
            THREE.MathUtils.lerp(-0.78, -1.25, downT)
          );
          handFlowerRef.current.rotation.x = -downT * 0.55;
        } else {
          const backT = easeOutCubic((p - 0.65) / 0.35);
          handFlowerRef.current.position.set(
            THREE.MathUtils.lerp(0.04, 0.28, backT),
            THREE.MathUtils.lerp(-0.78, -0.32, backT),
            THREE.MathUtils.lerp(-1.25, -0.78, backT)
          );
          handFlowerRef.current.rotation.x = -0.55 * (1 - backT);
          if (p >= 1) {
            handFlowerRef.current.visible = false;
            offerAnim.active = false;
          }
        }
      }

      for (const f of placedFlowersRef.current) {
        if (f.settled) continue;
        f.age += dt;
        const t = Math.min(f.age / f.duration, 1);
        const eased = easeOutCubic(t);
        const arcLift = Math.sin(t * Math.PI) * 0.35;

        f.mesh.position.x = THREE.MathUtils.lerp(
          f.startPos.x,
          f.targetPos.x,
          eased
        );
        f.mesh.position.z = THREE.MathUtils.lerp(
          f.startPos.z,
          f.targetPos.z,
          eased
        );
        f.mesh.position.y =
          THREE.MathUtils.lerp(f.startPos.y, f.targetPos.y, eased) + arcLift;

        f.mesh.rotation.x = (1 - eased) * 0.45;
        f.mesh.rotation.z = (1 - eased) * -0.25;

        if (t >= 1) {
          f.mesh.position.copy(f.targetPos);
          f.mesh.rotation.x = 0;
          f.mesh.rotation.z = 0;
          f.settled = true;
        }
      }

      const seq = litSeqRef.current;
      if (seq.active) {
        seq.elapsed += dt;

        if (!seq.stoneLit && seq.elapsed >= 0.25) {
          seq.stoneLit = true;
          stoneRig.setLit(true);
        }

        let allLit = seq.stoneLit;
        lanternEntries.forEach((entry, idx) => {
          const startAt = 0.55 + idx * 0.28;
          if (!seq.lanternLitStates[idx] && seq.elapsed >= startAt) {
            seq.lanternLitStates[idx] = true;
            entry.rig.setLit(true);
          }
          if (!seq.lanternLitStates[idx]) allLit = false;
        });

        if (altarLightRef.current) {
          const fadeT = Math.min(Math.max((seq.elapsed - 0.2) / 1.4, 0), 1);
          const flicker = Math.sin(elapsed * 7.5) * 0.14;
          altarLightRef.current.intensity =
            seq.altarTargetIntensity * easeInOutQuad(fadeT) + flicker;
        }

        if (seq.elapsed >= 0.65) {
          pavilionRig.setVideoActive(true);
        }

        if (allLit && seq.elapsed >= 0.55 + lanternEntries.length * 0.28 + 1.2) {
          seq.active = false;
        }
      } else if (altarLightRef.current && offeringRef.current > 0) {
        const baseIntensity =
          1.6 + Math.min((offeringRef.current - 1) * 0.22, 2.0);
        altarLightRef.current.intensity =
          baseIntensity + Math.sin(elapsed * 7.5) * 0.14;
      }

      pavilionRig.update(elapsed, dt);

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
      pavilionRig.dispose();
      stoneRig.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [dog.id, dog.name, dog.breed, dog.epitaph, dog.photoUrl, photoUrls.join(","), dog.videoUrl, canUseAlbum, canUseVideo]);

  return (
    <div
      ref={containerRef}
      style={{ width: "100vw", height: "100vh", cursor: "crosshair" }}
    />
  );
}