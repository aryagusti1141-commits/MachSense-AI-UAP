import * as T from "../vendor/three.module.min.js";
export function motor() {
  const g = new T.Group(),
    shaft = new T.Group();
  g.add(shaft);
  const mats = {
    steel: [0xb9cee0, 0.78, 0.28],
    blue: [0x1b4260, 0.6, 0.35],
    black: [0x081c2c, 0.5, 0.46],
    chrome: [0xe0ecf7, 0.95, 0.18],
    cyan: [0x35ffef, 0.3, 0.19],
    teal: [0x138e99, 0.62, 0.32],
    alloy: [0x55778c, 0.7, 0.28],
  };
  for (const [name, [color, metalness, roughness]] of Object.entries(mats)) {
    mats[name] = new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      name,
      emissive: name === "cyan" ? 0x00cab6 : 0,
    });
  }
  function add(geo, m, x, y = 0, z = 0, group = g) {
    const o = new T.Mesh(geo, mats[m]);
    o.position.set(x, y, z);
    group.add(o);
    return o;
  }
  function box(m, x, y, z, a, b, c, t = 0, group = g) {
    const o = add(new T.BoxGeometry(a, b, c), m, x, y, z, group);
    o.rotation.x = t;
    return o;
  }
  function tube(m, x, r, len, y = 0, z = 0, n = 80, group = g) {
    const o = add(new T.CylinderGeometry(r, r, len, n), m, x, y, z, group);
    o.rotation.z = Math.PI / 2;
    return o;
  }
  function ring(m, x, r, th) {
    const o = add(new T.TorusGeometry(r, th, 10, 100), m, x);
    o.rotation.y = Math.PI / 2;
  }
  tube("blue", 0, 1, 2.55);
  for (let j = 0; j < 40; j++) {
    let a = (j * Math.PI) / 20,
      y = Math.cos(a),
      z = Math.sin(a);
    if (y < 0.88 || Math.abs(z) > 0.35)
      box("alloy", 0, 1.05 * y, 1.05 * z, 2.38, 0.21, 0.056, a);
  }
  for (const s of [-1, 1]) {
    tube("black", 1.22 * s, 1.13, 0.14);
    tube("steel", 1.32 * s, 1.17, 0.115);
    tube("blue", 1.42 * s, 1.115, 0.12);
    ring("cyan", 1.468 * s, 1.099, 0.026);
    tube("alloy", 1.515 * s, 1.078, 0.085);
    tube("blue", 1.61 * s, 0.975, 0.15);
  }
  tube("black", 1.74, 0.95, 0.17);
  for (let i = 0; i < 5; i++)
    tube("alloy", 1.73 + i * 0.084, 0.975 - i * i * 0.011, 0.056);
  tube("black", 1.94, 0.76, 0.46);
  tube("blue", 2.155, 0.8, 0.1);
  tube("black", -1.7, 0.82, 0.11);
  ring("steel", -1.77, 0.797, 0.029);
  ring("cyan", -1.768, 0.735, 0.018);
  tube("alloy", -1.78, 0.64, 0.12);
  tube("blue", -1.86, 0.522, 0.12);
  tube("steel", -1.945, 0.43, 0.07);
  tube("black", -2.0, 0.343, 0.065);
  tube("chrome", -2.49, 0.235, 1.02, 0, 0, 80, shaft);
  box("alloy", -2.61, 0.235, 0, 0.62, 0.055, 0.092, 0, shaft);
  tube("steel", -3, 0.224, 0.025, 0, 0, 80, shaft);
  tube("black", -3.018, 0.074, 0.012);
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6,
      y = Math.cos(a),
      z = Math.sin(a);
    tube("black", -1.696, 0.081, 0.03, y * 0.9, z * 0.9, 20);
    tube("chrome", -1.737, 0.061, 0.07, y * 0.9, z * 0.9, 6);
    box("steel", -1.704, 0.576 * y, 0.576 * z, 0.21, 0.178, 0.047, a);
    if (j % 2 === 0)
      tube("chrome", -1.939, 0.042, 0.051, 0.473 * y, 0.473 * z, 6);
  }
  for (let i of [-1, 1]) {
    box("blue", 0, -1.12, 0.695 * i, 2.6, 0.154, 0.56);
    box("alloy", 0, -1.215, 0.695 * i, 2.68, 0.05, 0.61);
    for (let s of [-1, 1]) {
      box("blue", s * 0.849, -0.86, 0.525 * i, 0.32, 0.55, 0.26, -i * 0.48);
      const o = tube("chrome", s * 1.1, 0.086, 0.065, -1.02, 0.848 * i, 6);
      o.rotation.z = 0;
    }
  }
  box("blue", 0.13, 1.09, 0, 1.03, 0.43, 0.81);
  box("black", 0.13, 1.335, 0, 1.1, 0.065, 0.88);
  box("alloy", 0.13, 1.4, 0, 1.13, 0.086, 0.92);
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      tube(
        "chrome",
        0.13 + s * 0.464,
        0.04,
        0.042,
        1.46,
        t * 0.36,
        6,
      ).rotation.z = 0;
  for (const s of [-1, 1]) {
    let o = tube("steel", 0.13 + 0.284 * s, 0.127, 0.16, 1.143, 0.453, 8);
    o.rotation.set(Math.PI / 2, 0, 0);
    o = tube("black", 0.13 + 0.284 * s, 0.095, 0.075, 1.143, 0.549, 24);
    o.rotation.set(Math.PI / 2, 0, 0);
  }
  box("black", 0.21, 0.045, 1.15, 0.97, 0.435, 0.058);
  box("steel", 0.21, 0.045, 1.187, 0.88, 0.365, 0.02);
  for (let j = 0; j < 5; j++)
    box(
      "black",
      0.19,
      0.16 - j * 0.053,
      1.2,
      j % 2 ? 0.56 : 0.68,
      0.022,
      0.006,
    );
  return { g, shaft };
}
