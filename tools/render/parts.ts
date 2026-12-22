// Small helpers to build figures from simple shapes.
import * as THREE from 'three';

export const TURN = Math.PI * 2;
export const matte = (color: number, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
/** A colour that shines by itself. */
export const glow = (color: number, opacity = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });
/** Smooth and shiny, for water, glass and ice. */
export const shiny = (color: number, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.15, emissive: color, emissiveIntensity: 0.35, ...extra });

export function part(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = !(m instanceof THREE.MeshBasicMaterial);
  parent.add(mesh);
  return mesh;
}
export const drum = (top: number, bottom: number, h: number, sides = 8): THREE.BufferGeometry => new THREE.CylinderGeometry(top, bottom, h, sides).rotateY(Math.PI / sides);
export const ball = (r: number, detail = 12): THREE.BufferGeometry => new THREE.SphereGeometry(r, detail * 2, detail);
/** Lies flat unless rotated. */
export const ring = (r: number, thick: number): THREE.BufferGeometry => new THREE.TorusGeometry(r, thick, 8, 32).rotateX(Math.PI / 2);
/** How far parts are moved towards the game's camera; other cameras would see the gap. */
export const towards = { camera: 1 };
/** Moves something towards the camera without moving it on screen, so that it is not hidden. */
export function forward<T extends THREE.Object3D>(o: T, by: number): T {
  by *= towards.camera;
  o.position.add(new THREE.Vector3(by, by * 0.8165, by));
  return o;
}
