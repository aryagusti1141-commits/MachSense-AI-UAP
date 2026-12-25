import * as T from "../vendor/three.module.min.js";
import { RoomEnvironment } from "../vendor/RoomEnvironment.js";
import { motor } from "./motor.mjs";
export function mount(stage, spin, reset, help, reduce, canvas, context) {
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;

  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "Putar motor dengan tombol panah");
  stage.append(canvas);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(29, 1, 0.05, 100);
  const { g, shaft } = motor();
  scene.add(g);
  let room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer),
    texture = pmrem.fromScene(room, 0.04);
  scene.environment = texture.texture;
  room.dispose();
  pmrem.dispose();
  scene.add(new T.HemisphereLight(0xc9faff, 0x6aafcc, 1));
  for (let [x, y, z, color, power] of [
    [-3, 4, 4, 0xffffff, 2.5],
    [3, 3, -4, 0x40ffff, 4],
    [-4, -3, -1, 0x55caff, 2],
  ]) {
    let l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
  }
  let yaw = -0.62,
    pitch = 0.33,
    zoom = 1,
    auto = !reduce,
    drag,
    frame,
    last = performance.now();
  function button() {
    spin.textContent = auto ? "Jeda rotasi" : "Putar otomatis";
  }
  function update() {
    pitch = Math.min(1.4, Math.max(-1.4, pitch));
    const r = (11.8 * Math.max(1, 1.12 / cam.aspect)) / zoom;
    cam.position.set(
      r * Math.sin(yaw) * Math.cos(pitch),
      r * Math.sin(pitch),
      r * Math.cos(yaw) * Math.cos(pitch),
    );
    cam.lookAt(-0.23, 0, 0);
    renderer.render(scene, cam);
  }
  function animate(now) {
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (auto && !drag) {
      yaw += dt * 0.29;
      shaft.rotation.x += dt * 1.8;
      update();
    }
    frame = requestAnimationFrame(animate);
  }
  const resize = new ResizeObserver(() => {
    if (!stage.clientWidth || !stage.clientHeight) return;
    cam.aspect = stage.clientWidth / stage.clientHeight;
    cam.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight);
    update();
  });
  resize.observe(stage);
  spin.onclick = () => {
    auto = !auto;
    button();
  };
  button();
  reset.onclick = () => {
    yaw = -0.62;
    pitch = 0.33;
    zoom = 1;
    auto = false;
    button();
    update();
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = e;
    auto = false;
    button();
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    yaw -= (e.clientX - drag.clientX) * 0.011;
    pitch += (e.clientY - drag.clientY) * 0.011;
    drag = e;
    update();
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      () => (drag = null);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom = T.MathUtils.clamp(zoom - e.deltaY * 0.001, 0.7, 1.8);
      update();
    },
    { passive: false },
  );
  canvas.onkeydown = (e) => {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    auto = false;
    button();
    yaw += 0.15 * ((e.key === "ArrowLeft") - (e.key === "ArrowRight"));
    pitch += 0.12 * ((e.key === "ArrowUp") - (e.key === "ArrowDown"));
    update();
  };
  help.textContent =
    "Seret atau gunakan tombol panah untuk memutar. Gulir di atas motor untuk mengatur zoom.";
  frame = requestAnimationFrame(animate);
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    texture.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
