// Adapted from the Felt Friends viewer for the Fresno chili.
import { insetJoint } from "./joints";
import * as T from "three";
const V = T.Vector3,
  tau = 2 * Math.PI;
const makeThread = () =>
  new T.MeshStandardMaterial({ color: 0x191216, roughness: 0.86 });
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const circle = Array.from({ length: 12 }, (_, i) => [
  Math.cos((i * tau) / 12),
  Math.sin((i * tau) / 12),
]);
// Sweep one continuous tube along the curve, with a hemispherical tip.
function cord(parent, r, isLeg = false) {
  const geometry = new T.BufferGeometry(),
    indices = [];
  const steps = 8,
    rings = steps + 1 + (isLeg ? 2 : 0) + 4;
  for (const name of ["position", "normal"]) {
    geometry.setAttribute(
      name,
      new T.BufferAttribute(new Float32Array(rings * 12 * 3), 3).setUsage(
        T.DynamicDrawUsage,
      ),
    );
  }
  for (let i = 0; i < rings - 1; i++)
    for (let j = 0; j < 12; j++) {
      const a = i * 12 + j,
        b = i * 12 + ((j + 1) % 12);
      indices.push(a, b, a + 12, b, b + 12, a + 12);
    }
  geometry.setIndex(indices);
  const mesh = new T.Mesh(geometry, makeThread());
  mesh.castShadow = true;
  parent.add(mesh);
  const { position, normal } = geometry.attributes;
  const curve = new T.QuadraticBezierCurve3();
  const tangent = new V(),
    u = new V(),
    v = new V(),
    point = new V(),
    endDir = new V();
  let index = 0;
  function ring(center, angle = 0) {
    v.crossVectors(tangent, u).normalize();
    u.crossVectors(v, tangent);
    const radial = Math.cos(angle),
      axial = Math.sin(angle);
    for (const [c, s] of circle) {
      const x = radial * (c * u.x + s * v.x) + axial * tangent.x;
      const y = radial * (c * u.y + s * v.y) + axial * tangent.y;
      const z = radial * (c * u.z + s * v.z) + axial * tangent.z;
      normal.setXYZ(index, x, y, z);
      position.setXYZ(
        index++,
        center.x + r * x,
        center.y + r * y,
        center.z + r * z,
      );
    }
  }
  return (start, bend, end) => {
    index = 0;
    tangent.subVectors(bend, start).normalize();
    endDir.subVectors(end, bend).normalize();
    if (Math.abs(tangent.x) < 0.9) u.set(1, 0, 0);
    else u.set(0, 1, 0);
    curve.v0.copy(start);
    curve.v1.copy(bend);
    curve.v2.copy(end);
    if (isLeg) {
      ring(start);
      // Round just the ankle, leaving the shin and sole straight.
      curve.v0.copy(bend).addScaledVector(tangent, -3.6);
      curve.v2.copy(bend).addScaledVector(endDir, 3.6);
    }
    for (let j = 0; j <= steps; j++) {
      curve.getTangent(j / steps, tangent);
      ring(curve.getPoint(j / steps, point));
    }
    if (isLeg) ring(end);
    for (let j = 1; j <= 4; j++) ring(end, (j * tau) / 16);
    position.needsUpdate = normal.needsUpdate = true;
    geometry.computeBoundingSphere();
  };
}
const armRadius = 1.25,
  legRadius = 1.45; // millimetres in the scene
export function joints(mesh, i, placement) {
  const base = -mesh.geometry.boundingBox.min.y * 1000;
  const [edge, shoulderY, depth, stance, legCenter = 0] = placement;
  const spacing = Math.min(
    7,
    (stance ?? (i === 24 || i === 18 ? 6 : i === 20 ? 3.5 : 11)) * 0.64,
  );
  return [-1, 1].map((sign) => {
    const x = legCenter + sign * spacing;
    const shoulder = insetJoint(
      mesh.geometry,
      new V(sign * edge * 0.78, shoulderY, depth),
      armRadius / mesh.scale.x,
    );
    const hip = insetJoint(
      mesh.geometry,
      new V(
        x,
        i === 24
          ? -40
          : i === 17 || i === 20 || i === 56 || i === 45
            ? -14
            : -base + (i === 42 ? 18 : 10),
        -1,
      ),
      legRadius / mesh.scale.x,
    );
    return { sign, x, shoulder, hip };
  });
}
export function walker(mesh, i, placement) {
  const previous = mesh.getObjectByName("limbs");
  if (previous) {
    previous.children.forEach((m) => {
      if (m instanceof T.Mesh) m.geometry.dispose();
    });
    mesh.remove(previous);
  }
  const limbs = new T.Group();
  limbs.name = "limbs";
  const base = -mesh.geometry.boundingBox.min.y * 1000;
  mesh.add(limbs);
  limbs.scale.setScalar(0.001);
  // Limb lengths inherit body scale. Cancel it only for the tube radii.
  const scale = mesh.scale.x;
  const standingHeight = 10.5 * scale + legRadius;
  const anchors = (mesh.userData.anchors ??= joints(mesh, i, placement));
  // Bring the arms forward so the corn husk does not hide them.
  const reachForward = i === 24 ? 0.58 : 0;
  const sides = anchors.map((anchor) => ({
    ...anchor,
    angle: 0.42,
    bend: 0.28,
    swing: 0,
    trail: 0,
    next: 4 + Math.random() * 9,
    gesture: 0,
    duration: 0,
    reach: 0,
    arm: cord(limbs, armRadius / scale),
    leg: cord(limbs, legRadius / scale, true),
  }));
  let panic = 0,
    clock = 0,
    rest = 0,
    phase = 0;
  const foot = new V(),
    toe = new V(),
    elbow = new V(),
    hand = new V();
  function segment(out, sign, length, a, z) {
    const plane = length * Math.cos(z);
    return out.set(
      sign * plane * Math.sin(a),
      -plane * Math.cos(a),
      length * Math.sin(z),
    );
  }
  return (dt, steps, held, grounded) => {
    clock += dt;
    phase += (dt * tau) / 0.6;
    const walk = steps ? Math.sin(phase) : 0;
    const lifted = held;
    panic = T.MathUtils.damp(panic, lifted ? 1 : 0, lifted ? 16 : 24, dt);
    const wriggle = reduced.matches ? 0 : panic;
    const beat = clock * (i ? 15 : 13) + 0.68 * Math.sin(clock * 4.1);
    const lift = standingHeight;
    rest = T.MathUtils.damp(rest, grounded && !steps ? 1 : 0, 6, dt);
    const shift = rest * Math.sin(clock * 2.1);
    const bob = 1.65 * walk * walk - 0.85 * shift * shift;
    const m = mesh.matrix.elements;
    m[13] += (lift + bob) * 0.001;
    const bottom =
      grounded && !held
        ? Math.max(
            base - 2,
            (m[13] * 1000 - legRadius) / Math.hypot(m[4], m[5], m[6]),
          )
        : base + 10.5;
    for (const joint of sides) {
      const { sign: s, arm, leg, x, hip, shoulder } = joint;
      const step = s * walk;
      // Keep the planted foot still while the body travels half a stride.
      const t = (phase / tau + (s < 0 ? 0.5 : 0) + 0.25) % 1;
      const swing = steps
        ? t < 0.5
          ? 5.25 - 21 * t
          : 10.5 * T.MathUtils.smootherstep(t, 0.5, 1) - 5.25
        : 0;
      const rise = steps && t > 0.5 ? Math.sin((t - 0.5) * tau) ** 2 * 4 : 0;
      const kick = wriggle * (0.5 + 0.5 * s * Math.sin(beat * 1.17));
      foot.set(
        x + s * (kick * 4 + wriggle * 2),
        -bottom + rise + kick * 7,
        -1 + swing + kick * 12 - wriggle * 4,
      );
      toe.set(foot.x, foot.y + kick * 2, foot.z + 7);
      leg(hip, foot, toe);
      // Each wrist follows its shoulder with a short delay.
      if (clock > joint.next) {
        joint.gesture = clock;
        joint.duration = 0.85 + Math.random() * 1.2;
        joint.reach = 0.38 + Math.random() * 1.6;
        joint.next = clock + joint.duration + 8 + Math.random() * 12;
      }
      const tArm = (clock - joint.gesture) / (joint.duration || 1);
      const wave =
        rest * joint.reach * Math.sin(Math.PI * Math.min(1, tArm)) ** 2;
      const sway = shift * 0.17 * Math.sin(clock * 2.45 + s * 1.6);
      const flap = s * wriggle * Math.sin(beat);
      const angle =
        0.44 + sway + wave + step * 0.21 + panic * 1.6 + flap * 0.93;
      joint.angle = T.MathUtils.damp(
        joint.angle,
        angle,
        panic > 0.1 ? 35 : 14,
        dt,
      );
      joint.bend = T.MathUtils.damp(
        joint.bend,
        joint.angle - 0.24 + wave * 0.43 + flap * 0.82,
        panic > 0.1 ? 25 : 8,
        dt,
      );
      joint.swing = T.MathUtils.damp(
        joint.swing,
        0.73 * step + 0.18 * sway + flap * 0.3,
        18,
        dt,
      );
      joint.trail = T.MathUtils.damp(
        joint.trail,
        joint.swing + wave * 0.25,
        10,
        dt,
      );
      segment(elbow, s, 9, joint.angle, 0.4 + reachForward + joint.swing).add(
        shoulder,
      );
      segment(hand, s, 7, joint.bend, 0.24 + reachForward + joint.trail).add(
        elbow,
      );
      arm(shoulder, elbow, hand);
    }
    return true;
  };
}
