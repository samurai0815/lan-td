// Many copies of one shape in one go, each with its own place and colour.
import * as THREE from 'three';

export class Copies {
  private readonly at: THREE.Matrix4[] = [];
  private readonly colors: THREE.Color[] = [];
  constructor(private readonly g: THREE.BufferGeometry, private readonly m: THREE.Material, private readonly shadow = true) {}
  add(x: number, y: number, z: number, size: [number, number, number], turn: number, color: THREE.Color, tilt = 0): void {
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, turn, tilt * 0.6));
    this.put(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), rotation, new THREE.Vector3(...size)), color);
  }
  put(at: THREE.Matrix4, color: THREE.Color): void {
    this.at.push(at);
    this.colors.push(color);
  }
  get size(): number { return this.at.length; }
  mesh(): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.g, this.m, this.at.length);
    this.at.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, this.colors[i]); });
    mesh.castShadow = mesh.receiveShadow = this.shadow;
    mesh.frustumCulled = false;
    return mesh;
  }
}
export const vary = (color: number, by: number, r: () => number): THREE.Color => new THREE.Color(color).offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * by, (r() - 0.5) * by);
export const flat = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
