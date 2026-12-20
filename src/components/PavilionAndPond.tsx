import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface PavilionPondRig {
  group: THREE.Group;
  deskWorldPos: THREE.Vector3;
  pondWorldPos: THREE.Vector3;
  setBookPage: (pageIndex: number, totalPages: number, imageUrl?: string) => void;
  setVideoActive: (active: boolean) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

function createBookPageTexture(
  pageIndex: number,
  totalPages: number,
  imageUrl?: string
): { texture: THREE.CanvasTexture; applyImage: () => void } {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const drawFallback = (note?: string) => {
    ctx.fillStyle = "#f4efe6";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#8c7a5b";
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

    ctx.fillStyle = "#2c241b";
    ctx.font = "700 32px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      totalPages > 0 ? `추억 앨범 (${pageIndex + 1} / ${totalPages})` : "등록된 사진 없음",
      canvas.width / 2,
      220
    );
    ctx.font = "400 22px sans-serif";
    ctx.fillStyle = "#6b5d47";
    ctx.fillText(
      note || "Space 키로 다음 장을 넘겨보세요",
      canvas.width / 2,
      280
    );
  };

  drawFallback();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const applyImage = () => {
    if (!imageUrl) {
      drawFallback("구독 플랜에서 사진을 추가해 보세요");
      texture.needsUpdate = true;
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      ctx.fillStyle = "#1b1917";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      texture.needsUpdate = true;
    };
    img.onerror = () => {
      drawFallback("사진을 불러오지 못했어요");
      texture.needsUpdate = true;
    };
    img.src = imageUrl;
  };

  return { texture, applyImage };
}

export function createPavilionAndPond(
  getHeight: (x: number, z: number) => number,
  options: {
    photoUrls: string[];
    videoUrl?: string;
    canUseAlbum: boolean;
    canUseVideo: boolean;
  }
): PavilionPondRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. 좌측 정자(실내/반개방) + 책상 + 책
  const pavX = -9.5;
  const pavZ = 1.5;
  const pavY = getHeight(pavX, pavZ);
  const deskWorldPos = new THREE.Vector3(pavX, pavY + 0.9, pavZ);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1b263b, roughness: 0.65 });
  disposables.push(woodMat, roofMat);

  const floorGeo = new THREE.BoxGeometry(5.6, 0.28, 5.6);
  const floor = new THREE.Mesh(floorGeo, woodMat);
  floor.position.set(pavX, pavY + 0.14, pavZ);
  floor.receiveShadow = true;
  group.add(floor);
  disposables.push(floorGeo);

  const pillarGeo = new THREE.CylinderGeometry(0.14, 0.16, 3.2, 10);
  const pillarOffsets = [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ];
  for (const [ox, oz] of pillarOffsets) {
    const p = new THREE.Mesh(pillarGeo, woodMat);
    p.position.set(pavX + ox, pavY + 1.7, pavZ + oz);
    p.castShadow = true;
    group.add(p);
  }
  disposables.push(pillarGeo);

  const roofGeo = new THREE.ConeGeometry(4.5, 1.9, 4);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(pavX, pavY + 4.15, pavZ);
  roof.rotation.y = Math.PI / 4;
  group.add(roof);
  disposables.push(roofGeo);

  const deskGeo = new THREE.BoxGeometry(1.7, 0.1, 1.0);
  const desk = new THREE.Mesh(deskGeo, woodMat);
  desk.position.set(pavX, pavY + 0.95, pavZ);
  group.add(desk);
  disposables.push(deskGeo);

  const pageRig = createBookPageTexture(0, options.photoUrls.length, options.photoUrls[0]);
  const bookGeo = new THREE.BoxGeometry(0.95, 0.06, 0.65);
  const bookMat = new THREE.MeshStandardMaterial({ map: pageRig.texture, roughness: 0.6 });
  const book = new THREE.Mesh(bookGeo, bookMat);
  book.position.set(pavX, pavY + 1.03, pavZ);
  group.add(book);
  disposables.push(pageRig.texture, bookGeo, bookMat);

  // 선택적 외부 GLB 정자 슬롯(없으면 위 기본 정자 유지)
  const loader = new GLTFLoader();
  loader.load(
    "/models/pavilion.glb",
    (gltf) => {
      gltf.scene.position.set(pavX, pavY, pavZ);
      group.add(gltf.scene);
    },
    undefined,
    () => {}
  );

  // 2. 우측 연못 + 전망 데크 + 영상 화면
  const pondX = 10.5;
  const pondZ = 1.0;
  const pondY = getHeight(pondX, pondZ) - 0.35;
  const pondWorldPos = new THREE.Vector3(pondX, pondY + 1.4, pondZ);

  const waterGeo = new THREE.CircleGeometry(4.8, 36);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0f3b4c,
    roughness: 0.18,
    metalness: 0.55,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(pondX, pondY, pondZ);
  group.add(water);
  disposables.push(waterGeo, waterMat);

  const deckGeo = new THREE.BoxGeometry(2.2, 0.16, 5.2);
  const deck = new THREE.Mesh(deckGeo, woodMat);
  deck.position.set(pondX - 2.6, pondY + 0.16, pondZ);
  group.add(deck);
  disposables.push(deckGeo);

  // 연못 수면 위 영상 프레임
  const screenGeo = new THREE.PlaneGeometry(3.4, 1.95);
  let videoEl: HTMLVideoElement | null = null;
  let videoTex: THREE.VideoTexture | null = null;
  let screenMat: THREE.MeshBasicMaterial;

  if (options.videoUrl && options.canUseVideo) {
    videoEl = document.createElement("video");
    videoEl.src = options.videoUrl;
    videoEl.crossOrigin = "anonymous";
    videoEl.loop = true;
    videoEl.muted = true;
    videoEl.playsInline = true;
    videoTex = new THREE.VideoTexture(videoEl);
    videoTex.colorSpace = THREE.SRGBColorSpace;
    screenMat = new THREE.MeshBasicMaterial({ map: videoTex, side: THREE.DoubleSide });
    disposables.push(videoTex);
  } else {
    screenMat = new THREE.MeshBasicMaterial({
      color: 0x16293d,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
  }
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.set(pondX + 0.8, pondY + 1.35, pondZ);
  screen.rotation.y = -0.45;
  group.add(screen);
  disposables.push(screenGeo, screenMat);

  const setBookPage = (pageIndex: number, totalPages: number, imageUrl?: string) => {
    if (!options.canUseAlbum) return;
    const nextRig = createBookPageTexture(pageIndex, totalPages, imageUrl);
    bookMat.map?.dispose();
    bookMat.map = nextRig.texture;
    bookMat.needsUpdate = true;
    nextRig.applyImage();
  };

  const setVideoActive = (active: boolean) => {
    if (!videoEl || !options.canUseVideo) return;
    if (active) {
      videoEl.play().catch(() => {});
    } else {
      videoEl.pause();
    }
  };

  const update = (elapsed: number, _dt: number) => {
    water.position.y = pondY + Math.sin(elapsed * 1.8) * 0.03;
  };

  const dispose = () => {
    if (videoEl) {
      videoEl.pause();
      videoEl.src = "";
    }
    for (const d of disposables) d.dispose();
  };

  return {
    group,
    deskWorldPos,
    pondWorldPos,
    setBookPage,
    setVideoActive,
    update,
    dispose,
  };
}