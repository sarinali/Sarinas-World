import * as T from "three";
import { unpack } from "./wool";
import { face } from "./faces";
import { walker } from "./walk";

// Keep the original studio lighting in world space while the chili turns.
export function createChili(canvas, data) {
  const scene = new T.Scene();
  const key = new T.DirectionalLight(0xffe8d1, 3.5);
  const rim = new T.DirectionalLight(0xffbe7b, 4.35);
  const fill = new T.HemisphereLight(0xfffbf6, 0xe5d5cd, 1.45);
  key.position.set(-0.42, 0.31, 0.22);
  rim.position.set(0.22, 0.15, -0.43);
  const { geometry, felt, fibers } = unpack(data, key, rim, fill);
  const mesh = new T.Mesh(geometry, felt);
  mesh.add(fibers);
  const express = face(mesh, 43, [0.00059, 0.002, 0]);
  mesh.scale.setScalar(1.05);
  mesh.matrixAutoUpdate = false;
  mesh.position.y = -geometry.boundingBox.min.y * 1.05;
  const step = walker(mesh, 43, [29, -6, 5, 9]);
  const pivot = new T.Group();
  pivot.add(mesh);
  scene.add(pivot, key, rim, fill);
  const span =
    1.85 * (geometry.boundingBox.max.y * 1.05 + mesh.position.y + 0.015);
  const camera = new T.OrthographicCamera(
    -span * 0.7,
    span * 0.7,
    span * 0.94,
    -span * 0.06,
    0.01,
    2,
  );
  camera.position.z = 1;
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.setSize(280, 200, false);
  let yaw = 0.6,
    last = 0;
  return {
    draw(
      now,
      direction,
      walking,
      held,
      grounded,
      joy,
      pet,
      hurt,
      look,
      tilt,
      stretch,
    ) {
      if (now - last < 30) return;
      const dt = Math.min(0.065, (now - last) / 1000);
      last = now;
      yaw = T.MathUtils.damp(
        yaw,
        look ?? direction * (walking ? 0.85 : 0.52),
        9,
        dt,
      );
      pivot.rotation.y = yaw;
      pivot.scale.set(1 / Math.sqrt(stretch), stretch, 1);
      mesh.rotation.x = T.MathUtils.damp(mesh.rotation.x, tilt, 9, dt);
      mesh.rotation.z = T.MathUtils.damp(
        mesh.rotation.z,
        held ? 0.1 * Math.sin(now * 0.01) : grounded ? 0 : -0.13 * direction,
        10,
        dt,
      );
      mesh.updateMatrix();
      mesh.matrixWorldNeedsUpdate = true;
      step(dt, walking, held, grounded);
      express(now, held, now < hurt, joy, pet);
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((obj) => {
        obj.geometry?.dispose();
        obj.material?.map?.dispose();
        obj.material?.dispose();
      });
      renderer.dispose();
    },
  };
}
