import * as THREE from "three";

export interface LanternRig {
  group: THREE.Group;
  setLit: (lit: boolean) => void;
}

export function createLantern(initialLit = false): LanternRig {
  const group = new THREE.Group();

  const postMat = new THREE.MeshStandardMaterial({
    color: 0x2f3846,
    roughness: 0.9,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.25, 6), postMat);
  base.position.y = 0.125;
  group.add(base);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.05, 6), postMat);
  pillar.position.y = 0.75;
  group.add(pillar);

  const lampMat = new THREE.MeshStandardMaterial({
    color: initialLit ? 0xffe8a3 : 0x475569,
    emissive: 0xffb703,
    emissiveIntensity: initialLit ? 1.9 : 0,
    roughness: 0.4,
  });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.36), lampMat);
  lamp.position.y = 1.44;
  group.add(lamp);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.32, 4), postMat);
  roof.position.y = 1.78;
  roof.rotation.y = Math.PI / 4;
  group.add(roof);

  const setLit = (lit: boolean) => {
    lampMat.color.setHex(lit ? 0xffe8a3 : 0x475569);
    lampMat.emissiveIntensity = lit ? 1.9 : 0;
  };

  return { group, setLit };
}