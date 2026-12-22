import { BufferGeometry, Mesh, Vector3, type Material } from 'three';
import type { Corner } from '../car/state.ts';

/** Along the car in metres, front is positive. Behind the back doors is a small fixed window. */
const FRONT_DOOR = [-0.25, 0.72] as const;
const BACK_DOOR = [-1.06, -0.25] as const;

/** Which door a piece of glass belongs to, or null for the windscreen, the roof and the rest. */
function door(middle: Vector3, normal: Vector3): Corner | null {
  // Side glass faces sideways. The windscreen reaches as far out, but faces forward.
  if (Math.abs(normal.x) < 0.7 || Math.abs(middle.x) < 0.6 || middle.y < 1.15) return null;
  const left = middle.x > 0;
  // The mirrors stand further out than the windows.
  if (Math.abs(middle.x) > 0.95) return null;
  if (middle.z > FRONT_DOOR[0] && middle.z < FRONT_DOOR[1]) return left ? 'frontLeft' : 'frontRight';
  if (middle.z > BACK_DOOR[0] && middle.z < BACK_DOOR[1]) return left ? 'rearLeft' : 'rearRight';
  return null;
}

/**
 * All the car's glass is one part. This picks out each door's window as a part of its own that
 * shares the same points, and hides it until that window is open. Hidden parts cost nothing.
 */
export function litWindows(glass: Mesh, material: Material): Record<Corner, Mesh> {
  const { attributes, index } = glass.geometry as BufferGeometry;
  const points = attributes.position!;
  const picked: Record<Corner, number[]> = { frontLeft: [], frontRight: [], rearLeft: [], rearRight: [] };
  const [a, b, c, middle, normal] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < index!.count; i += 3) {
    const at = [index!.getX(i), index!.getX(i + 1), index!.getX(i + 2)] as const;
    [a, b, c].forEach((p, k) => p.fromBufferAttribute(points, at[k]!).applyMatrix4(glass.matrixWorld));
    middle.copy(a).add(b).add(c).divideScalar(3);
    normal.copy(b).sub(a).cross(c.sub(a)).normalize();
    const corner = door(middle, normal);
    if (corner) picked[corner].push(...at);
  }
  const part = (corner: Corner) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', points);
    geometry.setIndex(picked[corner]);
    const mesh = new Mesh(geometry, material);
    mesh.visible = false;
    glass.add(mesh);
    return mesh;
  };
  return {
    frontLeft: part('frontLeft'),
    frontRight: part('frontRight'),
    rearLeft: part('rearLeft'),
    rearRight: part('rearRight'),
  };
}
