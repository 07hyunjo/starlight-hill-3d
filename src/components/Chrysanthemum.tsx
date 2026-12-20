import * as THREE from "three";

export function createChrysanthemum(): THREE.Group {
  const group = new THREE.Group();

  // 줄기
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.02, 0.24, 6),
    new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.8 })
  );
  stem.position.y = 0.12;
  group.add(stem);

  // 꽃잎(흰색/연노랑 국화 2단)
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.12,
    roughness: 0.6,
  });
  const petalGeo = new THREE.ConeGeometry(0.055, 0.14, 6);

  const petalCount = 12;
  for (let i = 0; i < petalCount; i++) {
    const angle = (i / petalCount) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.position.set(Math.cos(angle) * 0.07, 0.24, Math.sin(angle) * 0.07);
    petal.rotation.z = -Math.cos(angle) * 1.15;
    petal.rotation.x = Math.sin(angle) * 1.15;
    group.add(petal);
  }

  // 꽃술
  const center = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.7 })
  );
  center.position.y = 0.25;
  group.add(center);

  return group;
}