import * as THREE from "three";

function createInscriptionTexture(
  name: string,
  breed?: string,
  epitaph?: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, "#1e293b");
  grad.addColorStop(1, "#0f172a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(253, 224, 71, 0.45)";
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, canvas.width - 52, canvas.height - 52);

  ctx.fillStyle = "#fde68a";
  ctx.font = "600 24px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("STARLIGHT MEMORIAL", canvas.width / 2, 108);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 68px sans-serif";
  ctx.fillText(name, canvas.width / 2, 225);

  if (breed) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 26px sans-serif";
    ctx.fillText(breed, canvas.width / 2, 274);
  }

  ctx.strokeStyle = "rgba(248, 250, 252, 0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(110, 314);
  ctx.lineTo(canvas.width - 110, 314);
  ctx.stroke();

  if (epitaph) {
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "400 30px sans-serif";
    const chars = [...epitaph];
    const lines: string[] = [];
    let current = "";
    for (const ch of chars) {
      if ((current + ch).length > 12) {
        lines.push(current);
        current = ch;
      } else {
        current += ch;
      }
    }
    if (current) lines.push(current);

    lines.slice(0, 5).forEach((line, i) => {
      ctx.fillText(line, canvas.width / 2, 395 + i * 54);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface MemorialStoneRig {
  group: THREE.Group;
  setLit: (lit: boolean) => void;
  dispose: () => void;
}

export function createMemorialStone(
  name: string,
  breed?: string,
  epitaph?: string,
  photoUrl?: string,
  initialLit = false
): MemorialStoneRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x253041,
    roughness: 0.78,
    metalness: 0.12,
  });
  disposables.push(darkStoneMat);

  // 2단 계단식 기단
  const step1Geo = new THREE.BoxGeometry(2.4, 0.22, 1.8);
  const step1 = new THREE.Mesh(step1Geo, darkStoneMat);
  step1.position.y = 0.11;
  step1.receiveShadow = true;
  group.add(step1);
  disposables.push(step1Geo);

  const step2Geo = new THREE.BoxGeometry(1.85, 0.22, 1.3);
  const step2 = new THREE.Mesh(step2Geo, darkStoneMat);
  step2.position.y = 0.33;
  step2.castShadow = true;
  step2.receiveShadow = true;
  group.add(step2);
  disposables.push(step2Geo);

  // 비석 몸체 + 앞면 각인 판넬
  const bodyGeo = new THREE.BoxGeometry(1.22, 1.72, 0.34);
  const body = new THREE.Mesh(bodyGeo, darkStoneMat);
  body.position.y = 1.28;
  body.castShadow = true;
  group.add(body);
  disposables.push(bodyGeo);

  const plaqueTex = createInscriptionTexture(name, breed, epitaph);
  const plaqueGeo = new THREE.PlaneGeometry(1.02, 1.5);
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.45,
    metalness: 0.05,
  });
  const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaque.position.set(0, 1.28, 0.176);
  group.add(plaque);
  disposables.push(plaqueTex, plaqueGeo, plaqueMat);

  // 비석 앞 소형 사진 액자(photoUrl이 있을 때만 로드, 실패 시 숨김 유지)
  let photoFrame: THREE.Group | null = null;
  let photoTex: THREE.Texture | null = null;
  if (photoUrl) {
    const frameGeo = new THREE.BoxGeometry(0.76, 0.76, 0.06);
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.4,
      metalness: 0.5,
    });
    const picGeo = new THREE.PlaneGeometry(0.66, 0.66);
    const picMat = new THREE.MeshStandardMaterial({ roughness: 0.5 });

    photoFrame = new THREE.Group();
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    const picMesh = new THREE.Mesh(picGeo, picMat);
    picMesh.position.z = 0.035;
    photoFrame.add(frameMesh, picMesh);
    photoFrame.position.set(0, 0.84, 0.92);
    photoFrame.rotation.x = -0.35;
    photoFrame.visible = false;
    group.add(photoFrame);
    disposables.push(frameGeo, frameMat, picGeo, picMat);

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      photoUrl,
      (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        photoTex = loaded;
        picMat.map = loaded;
        picMat.needsUpdate = true;
        if (photoFrame) photoFrame.visible = true;
      },
      undefined,
      () => {
        if (photoFrame) photoFrame.visible = false;
      }
    );
  }

  // 상단 별빛 링 + 코어
  const ringGeo = new THREE.TorusGeometry(0.28, 0.04, 14, 36);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0xf59e0b,
    emissiveIntensity: initialLit ? 1.2 : 0.05,
    metalness: 0.6,
    roughness: 0.3,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.set(0, 2.45, 0);
  group.add(ring);
  disposables.push(ringGeo, ringMat);

  const coreGeo = new THREE.SphereGeometry(0.12, 18, 18);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    emissive: 0xffd166,
    emissiveIntensity: initialLit ? 2.2 : 0,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.set(0, 2.45, 0);
  group.add(core);
  disposables.push(coreGeo, coreMat);

  // 양옆 초 2개 + 불꽃
  const candleGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.42, 12);
  const candleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const flameGeo = new THREE.ConeGeometry(0.06, 0.16, 10);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: initialLit ? 1 : 0,
  });
  disposables.push(candleGeo, candleMat, flameGeo, flameMat);

  const flames: THREE.Mesh[] = [];
  for (const sx of [-0.95, 0.95]) {
    const candle = new THREE.Mesh(candleGeo, candleMat);
    candle.position.set(sx, 0.65, 0.48);
    group.add(candle);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(sx, 0.94, 0.48);
    flame.visible = initialLit;
    group.add(flame);
    flames.push(flame);
  }

  const setLit = (lit: boolean) => {
    ringMat.color.setHex(lit ? 0xfde68a : 0x64748b);
    ringMat.emissiveIntensity = lit ? 1.2 : 0.05;
    coreMat.color.setHex(lit ? 0xfffbeb : 0x94a3b8);
    coreMat.emissiveIntensity = lit ? 2.2 : 0;
    flameMat.opacity = lit ? 1 : 0;
    for (const flame of flames) {
      flame.visible = lit;
    }
  };

  const dispose = () => {
    if (photoTex) photoTex.dispose();
    for (const d of disposables) d.dispose();
  };

  return { group, setLit, dispose };
}