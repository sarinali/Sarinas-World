// Adapted from the Felt Friends viewer for the Fresno chili.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const V = T.Vector3;
// All face samples are parallel rays through the untransformed mesh. Index the
// projected triangle bounds once, then test only the cell under each stitch.
export function faceSurface(geometry) {
  const positions = geometry.getAttribute("position");
  const indices = geometry.getIndex();
  if (!indices) throw Error("Face placement requires an indexed mesh");
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const side = 32;
  const cells = Array.from({ length: side * side }, () => []);
  const sx = side / (max.x - min.x || 1),
    sy = side / (max.y - min.y || 1);
  const col = (x) =>
    Math.min(side - 1, Math.max(0, Math.floor((x - min.x) * sx)));
  const row = (y) =>
    Math.min(side - 1, Math.max(0, Math.floor((y - min.y) * sy)));
  const a = new V(),
    b = new V(),
    c = new V();
  function triangle(i) {
    a.fromBufferAttribute(positions, indices.getX(i));
    b.fromBufferAttribute(positions, indices.getX(i + 1));
    c.fromBufferAttribute(positions, indices.getX(i + 2));
  }
  for (let i = 0; i < indices.count; i += 3) {
    triangle(i);
    const right = col(Math.max(a.x, b.x, c.x)),
      top = row(Math.max(a.y, b.y, c.y));
    const left = col(Math.min(a.x, b.x, c.x));
    for (let y = row(Math.min(a.y, b.y, c.y)); y <= top; y++) {
      for (let x = left; x <= right; x++) cells[y * side + x].push(i);
    }
  }
  const ray = new T.Ray(new V(), new V(0, 0, -1)),
    hit = new V();
  function intersect(origin) {
    ray.origin.copy(origin);
    let nearest = null;
    for (const i of cells[row(origin.y) * side + col(origin.x)]) {
      triangle(i);
      if (
        ray.intersectTriangle(a, b, c, true, hit) &&
        (!nearest || hit.z > nearest.z)
      )
        nearest = hit.clone();
    }
    return nearest;
  }
  return {
    intersect,
    clear: () => {
      cells.length = 0;
    },
  };
}
export function face(mesh, i, placement) {
  const group = new T.Group();
  const shape = mesh.geometry;
  const black = new T.MeshStandardMaterial({
    color: 0x100b10,
    roughness: 0.34,
  });
  const stitch = new T.MeshStandardMaterial({
    color: 0x140b11,
    roughness: 0.88,
  });
  const sphere = new T.SphereGeometry(1, 32, 20);
  const [unit, y0, x0] = placement;
  const surface = faceSurface(shape);
  function sample(x, y, h) {
    const origin = new V(x0 + x * unit, y0 + y * unit, 0.1);
    const p = surface.intersect(origin);
    if (!p) return null;
    // Keep both eyes at the same depth over the uneven grape clusters.
    if (i === 10) {
      const r = 0.02;
      p.z = r - (p.x * p.x + (p.y - y0) ** 2) / (2 * r);
      p.z += 0.001;
    }
    p.z +=
      h * unit +
      (i === 4 ? 0.0012 : i >= 13 && i <= 16 ? 0.00065 : i >= 17 ? 0.00035 : 0);
    return p;
  }
  function point(x, y, h) {
    const hit = sample(x, y, h);
    if (!hit) throw Error("Face misses mesh " + i);
    return hit;
  }
  function bead(parent, mat, pos, size) {
    const m = new T.Mesh(sphere, mat);
    m.position.copy(pos);
    m.scale.setScalar(size);
    parent.add(m);
    return m;
  }
  function surfaceTrack(x0, y0, h) {
    // Sample the wool once so a glance follows the surface without per-frame raycasts.
    const grid = Array.from({ length: 5 }, (_, row) =>
      Array.from({ length: 5 }, (_, col) =>
        point(x0 + (col - 2) * 1.45, y0 + (row - 2) * 1.05, h),
      ),
    );
    const temp = new V();
    return (gaze, pos) => {
      const x = 2 + 2 * gaze.x,
        y = 2 + 2 * gaze.y;
      const j = Math.min(3, Math.floor(x)),
        k = Math.min(3, Math.floor(y));
      pos.lerpVectors(grid[k][j], grid[k][j + 1], x - j);
      temp.lerpVectors(grid[k + 1][j], grid[k + 1][j + 1], x - j);
      pos.lerp(temp, y - k);
    };
  }
  function line(parent, a, b) {
    const segment = new T.Mesh(
      new T.CapsuleGeometry(1.08 * unit, a.distanceTo(b), 8, 16),
      stitch,
    );
    segment.position.lerpVectors(a, b, 0.5);
    segment.quaternion.setFromUnitVectors(
      new V(0, 1, 0),
      b.clone().sub(a).normalize(),
    );
    parent.add(segment);
  }
  // Stitch three parallel marks into each cheek. Keep them fixed to the
  // wool while the eyes glance around. Combine both cheeks in one draw.
  const marks = [];
  for (const side of [-1, 1]) {
    for (const width of [1, 0.88, 0.76, 0.65]) {
      const strokes = [];
      for (const j of [-1, 0, 1]) {
        const x = side * (12.4 + (3.2 + 3.2 * j) * width);
        const y = -7.65 + 0.32 * j;
        const half = j === 0 ? 1.95 : 1.55;
        const lift = Math.max(1.85, 0.00155 / unit);
        const a = sample(x - 0.68, y - half, lift),
          b = sample(x + 0.68, y + half, lift);
        if (!a || !b) break;
        strokes.push([a, b]);
      }
      if (strokes.length !== 3) continue;
      for (const [a, b] of strokes) {
        const stroke = new T.CapsuleGeometry(
          0.92 * unit,
          a.distanceTo(b),
          4,
          8,
        );
        const rotation = new T.Quaternion().setFromUnitVectors(
          new V(0, 1, 0),
          b.clone().sub(a).normalize(),
        );
        stroke.applyQuaternion(rotation).translate(...a.lerp(b, 0.5).toArray());
        marks.push(stroke);
      }
      break;
    }
  }
  let blush;
  if (marks.length) {
    const pink = new T.MeshStandardMaterial({
      color: 0xff759c,
      emissive: 0xf84979,
      emissiveIntensity: 0.32,
      roughness: 0.94,
    });
    pink.transparent = true;
    pink.depthWrite = false;
    blush = new T.Mesh(mergeGeometries(marks), pink);
    blush.visible = false;
    blush.name = "blush";
    group.add(blush);
  }
  // A rounded inverted U replaces each bead during a stroke.
  const lidPath = new T.QuadraticBezierCurve3(
    new V(-3.7, -1, 0),
    new V(0, 5, 0),
    new V(3.7, -1, 0),
  );
  const lidShape = mergeGeometries([
    new T.TubeGeometry(lidPath, 16, 1.06, 8, false),
    ...[-3.7, 3.7].map((x) =>
      new T.SphereGeometry(1.06, 8, 6).translate(x, -1, 0),
    ),
  ]);
  const eyes = [-1, 1].map((sign) => {
    const track = surfaceTrack(sign * 12, 0, 0.45);
    const eye = bead(group, black, new V(), 3.85 * unit);
    eye.castShadow = true;
    const lid = new T.Mesh(lidShape, stitch);
    lid.name = "happy lid";
    lid.visible = false;
    group.add(lid);
    const brow = new T.Group();
    group.add(brow);
    line(brow, new V(-2.15 * unit, 0, 0), new V(2.15 * unit, 0, 0));
    const browTrack = surfaceTrack(sign * 11, 6.8, 1.4);
    brow.rotation.z = -sign * 0.42;
    const pinch = new T.Group();
    group.add(pinch);
    for (const y of [-1, 1])
      line(
        pinch,
        new V(sign * 2.6, y * 2.6, 0).multiplyScalar(unit),
        new V(-sign * 2.3, 0, 0).multiplyScalar(unit),
      );
    return (gaze, closed, alarm, hurt, pet) => {
      pinch.visible = hurt;
      lid.visible = pet > 0.32;
      eye.visible = !hurt && !lid.visible;
      track(gaze, pinch.position);
      pinch.position.z += 1.3 * unit;
      browTrack(gaze, brow.position);
      brow.visible = alarm > 0.01;
      brow.scale.setScalar(alarm);
      eye.scale.x = 3.85 * unit * (1 + 0.1 * alarm);
      track(gaze, eye.position);
      if (lid.visible) {
        lid.position.copy(eye.position);
        lid.position.z += 1.9 * unit;
        lid.scale.set(unit, unit * pet, unit);
      }
      eye.scale.y =
        3.85 *
        unit *
        (1 - 0.92 * Math.max(closed, Math.min(1, pet / 0.32))) *
        (1 + 0.23 * alarm);
      eye.scale.z = unit * (0.87 - 0.56 * closed) * 3.85;
    };
  });
  const radius = 1.12 * unit;
  function smile(spread, lift) {
    // Fit one smooth arc through the wool instead of tracing individual bumps.
    const end = -6.1 + 1.45 * lift,
      mid = -7.25 + 0.12 * lift,
      w = 4.35 + 2.35 * spread;
    const left = point(-w, end, 1.48),
      right = point(w, end, 1.48);
    const control = point(0, mid, 1.48)
      .multiplyScalar(2)
      .addScaledVector(left, -0.5)
      .addScaledVector(right, -0.5);
    const curve = new T.QuadraticBezierCurve3(left, control, right);
    return {
      tube: new T.TubeGeometry(curve, 40, radius, 18, false),
      ends: [left, right],
    };
  }
  const base = smile(0, 0),
    spread = smile(1, 0),
    wide = smile(1, 1);
  for (const key of ["position", "normal"])
    base.tube.morphAttributes[key] = [
      spread.tube.attributes[key],
      wide.tube.attributes[key],
    ];
  const lips = new T.Group();
  group.add(lips);
  const trackMouth = surfaceTrack(0, -7.25, 1.48);
  const origin = point(0, -7.25, 1.48);
  // Animation uses the sampled tracks, so the triangle grid can be released.
  surface.clear();
  const caps = base.ends.map((pos) => bead(lips, stitch, pos, radius));
  const mouth = new T.Mesh(base.tube, stitch);
  mouth.castShadow = true;
  lips.add(mouth);
  mesh.add(group);
  const smileGroup = new T.Group();
  smileGroup.position.copy(origin);
  for (const part of [mouth, ...caps]) lips.remove(part);
  lips.add(smileGroup);
  const localSmile = new T.Group();
  localSmile.position.copy(origin).negate();
  localSmile.add(mouth, ...caps);
  smileGroup.add(localSmile);
  const loop = new T.EllipseCurve(0, 0, 2.1, 2.65, 0, 2 * Math.PI);
  const ring = new T.CatmullRomCurve3(
    loop
      .getPoints(48)
      .slice(0, -1)
      .map((p) => new V(p.x, p.y, 0)),
    true,
  );
  const gasp = new T.Mesh(new T.TubeGeometry(ring, 64, 1.04, 16, true), stitch);
  gasp.position.copy(origin);
  gasp.castShadow = true;
  lips.add(gasp);
  const flat = new T.Group();
  lips.add(flat);
  flat.position.copy(origin);
  line(flat, new V(-3.6 * unit, 0, 0), new V(3.6 * unit, 0, 0));
  const happy = new T.Group();
  happy.position.copy(origin);
  lips.add(happy);
  const outline = new T.Shape();
  outline.moveTo(-5, 2.4);
  outline.quadraticCurveTo(0, 1.7, 5, 2.4);
  outline.bezierCurveTo(6, 2.6, 5, -4.2, 0, -4.2);
  outline.bezierCurveTo(-5, -4.2, -6, 2.6, -5, 2.4);
  const grinPath = new T.CatmullRomCurve3(
    outline
      .getSpacedPoints(56)
      .slice(0, -1)
      .map((p) => new V(p.x, p.y, 0)),
    true,
  );
  const grinLoop = new T.Mesh(
    new T.TubeGeometry(grinPath, 80, 1.04, 16, true),
    stitch,
  );
  grinLoop.castShadow = true;
  happy.add(grinLoop);
  let alarm = 0,
    last = 0;
  const gaze = new T.Vector2(),
    from = new T.Vector2(),
    to = new T.Vector2();
  let start = 0,
    travel = 400,
    next = performance.now() + 2000 + Math.random() * 4800;
  function glance(now) {
    if (now >= next) {
      from.copy(gaze);
      const choice = Math.random();
      if (choice < 0.42) to.set(i ? -0.94 : 0.94, i ? 0.36 : -0.36);
      else if (choice < 0.57) to.set(0, 0);
      else to.set(Math.random() * 1.8 - 0.9, Math.random() * 1.4 - 0.68);
      start = now;
      travel = 260 + Math.random() * 240;
      next = start + travel + 4400 + Math.random() * 6000;
    }
    gaze.lerpVectors(
      from,
      to,
      T.MathUtils.smootherstep(now, start, start + travel),
    );
  }
  let blink = performance.now() + 3200 + Math.random() * 5200,
    grin = performance.now() + 4000 + Math.random() * 8700;
  let duration = 1900;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let pet = 0;
  return (now, held = false, hurt = false, joyUntil = 0, petUntil = 0) => {
    const left = joyUntil - now;
    const joy =
      held || hurt
        ? 0
        : T.MathUtils.smootherstep(left, 0, 170) *
          T.MathUtils.smootherstep(1350 - left, 0, 145);
    happy.visible = joy > 0;
    happy.scale.set(unit, unit * joy, unit);
    flat.visible = hurt;
    if (hurt) alarm = 0;
    const elapsed = Math.min(60, now - last);
    last = now;
    const stroked = now < petUntil && !held && !hurt;
    pet =
      held || hurt
        ? 0
        : reduced.matches
          ? Number(stroked)
          : T.MathUtils.clamp(
              pet + elapsed * (stroked ? 1 / 125 : -1 / 270),
              0,
              1,
            );
    if (blush) {
      blush.visible = pet > 0;
      blush.material.opacity = pet;
    }
    alarm = T.MathUtils.clamp(
      alarm + elapsed * (held ? 1 / 160 : -1 / 390),
      0,
      1,
    );
    const worry = reduced.matches
      ? Number(held)
      : T.MathUtils.smootherstep(alarm, 0, 1);
    smileGroup.scale.setScalar(1 - worry);
    smileGroup.visible = !happy.visible && !hurt && worry < 0.99;
    gasp.visible = worry > 0.01;
    gasp.scale.setScalar(unit * worry);
    gasp.position.y = origin.y + unit * 0.5;
    group.visible = mesh.geometry === shape;
    const b = (now - blink) / 210,
      s = (now - grin) / duration;
    if (b > 1)
      blink = now + (Math.random() < 0.12 ? 125 : 4300 + Math.random() * 6400);
    if (s > 1) {
      grin = now + 7300 + Math.random() * 9900;
      duration = 1600 + Math.random() * 1900;
    }
    const moving =
      pet > 0 ||
      stroked ||
      held ||
      hurt ||
      left > 0 ||
      alarm > 0 ||
      (!reduced.matches &&
        (b >= 0 || s >= 0 || now >= next || now <= start + travel));
    const closed = reduced.matches
      ? 0
      : Math.sin(Math.PI * T.MathUtils.clamp(b, 0, 1)) ** 2;
    if (reduced.matches) gaze.set(0, 0);
    else glance(now);
    for (const moveEye of eyes)
      moveEye(gaze, closed * (1 - worry) * (1 - joy), worry, hurt, pet);
    trackMouth(gaze, lips.position);
    lips.position.sub(origin);
    // The corners spread first, then lift. They relax more slowly.
    const ease = T.MathUtils.smootherstep;
    const width = Math.max(
      pet,
      reduced.matches ? 0.35 : ease(s, 0, 0.26) * (1 - ease(s, 0.56, 1)),
    );
    const lift = Math.max(
      pet,
      reduced.matches ? 0.35 : ease(s, 0.065, 0.34) * (1 - ease(s, 0.5, 0.94)),
    );
    mouth.morphTargetInfluences[0] = width - lift;
    mouth.morphTargetInfluences[1] = lift;
    caps.forEach((cap, j) =>
      cap.position
        .copy(base.ends[j])
        .multiplyScalar(1 - width)
        .addScaledVector(spread.ends[j], width - lift)
        .addScaledVector(wide.ends[j], lift),
    );
    return moving;
  };
}
