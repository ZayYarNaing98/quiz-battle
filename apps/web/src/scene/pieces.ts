import {
  type BufferGeometry,
  ExtrudeGeometry,
  Mesh,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  Shape,
  SphereGeometry,
  Vector2,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** The four answer colours, in the order used everywhere else: triangle, diamond, circle, square. */
export const ANSWER_COLORS = ['#e11d48', '#0284c7', '#fbbf24', '#059669'];

export const plastic = (color: string) =>
  new MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });

export function shadowed<T extends BufferGeometry>(geometry: T, material: MeshStandardMaterial): Mesh<T> {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function extruded(points: [number, number][]): ExtrudeGeometry {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  const geometry = new ExtrudeGeometry(shape, { depth: 0.5, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 8, curveSegments: 1 });
  geometry.center();
  return geometry;
}

/** The answer shapes as solid toy blocks, each about two units across. */
export const solidGeometries = (): BufferGeometry[] => [
  extruded([[-0.85, -0.65], [0.85, -0.65], [0, 0.85]]),
  extruded([[0, -0.95], [0.85, 0], [0, 0.95], [-0.85, 0]]),
  new SphereGeometry(0.98, 48, 32),
  new RoundedBoxGeometry(1.65, 1.65, 1.65, 6, 0.2),
];
