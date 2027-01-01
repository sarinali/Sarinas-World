// Adapted from the Felt Friends viewer for the Fresno chili.
import { Vector3, Triangle } from "three";
// Work in local millimetres. Keep the entire first ring under the skin,
// even when a gesture changes the direction of the arm.
export function insetJoint(geometry, point, radius) {
  const positions = geometry.attributes.position,
    indices = geometry.index;
  if (!indices) throw Error("Expected indexed geometry");
  const triangle = new Triangle(),
    closest = new Vector3(),
    normal = new Vector3();
  const joint = point.clone();
  for (let pass = 0; pass < 6; pass++) {
    let distance = Infinity,
      inside = false;
    for (let i = 0; i < indices.count; i += 3) {
      const a = indices.getX(i);
      triangle.a.fromBufferAttribute(positions, a).multiplyScalar(1000);
      triangle.b
        .fromBufferAttribute(positions, indices.getX(i + 1))
        .multiplyScalar(1000);
      triangle.c
        .fromBufferAttribute(positions, indices.getX(i + 2))
        .multiplyScalar(1000);
      triangle.closestPointToPoint(joint, closest);
      const d = closest.distanceToSquared(joint);
      if (d < distance) {
        distance = d;
        triangle.getNormal(normal);
        inside = normal.dot(closest.sub(joint)) >= 0;
      }
    }
    const clearance = Math.sqrt(distance) * (inside ? 1 : -1);
    if (clearance >= radius) break;
    joint.addScaledVector(normal, clearance - radius - 0.4);
  }
  return joint;
}
