// Tampilan 360° dari geometri yang sama saat WebGL 2 tidak tersedia.
export function turn(stage, spin, reset, help, reduce) {
  const img = stage.querySelector("img");
  let yaw = 0,
    zoom = 1,
    drag,
    auto = !reduce,
    last = 0,
    raf;
  const frames = Array.from({ length: 48 }, (_, i) => {
    const frame = new Image();
    frame.src = "images/turn/" + String(i).padStart(2, "0") + ".webp";
    return frame;
  });
  const show = () => {
    const frame = frames[((Math.round(yaw) % 48) + 48) % 48];
    if (frame.naturalWidth && img.src !== frame.src) img.src = frame.src;
    img.style.transform = "scale(" + zoom + ")";
  };
  frames[0].onload = show;
  const button = () => {
    spin.textContent = auto ? "Jeda rotasi" : "Putar otomatis";
  };
  spin.hidden = reset.hidden = false;
  spin.onclick = () => {
    auto = !auto;
    button();
  };
  button();
  reset.onclick = () => {
    auto = false;
    zoom = 1;
    yaw = 0;
    button();
    show();
  };
  help.textContent =
    "Tampilan 360° tanpa WebGL. Seret ke kiri atau kanan untuk memutar. Gulir untuk memperbesar atau memperkecil.";
  stage.tabIndex = 0;
  stage.setAttribute(
    "aria-label",
    "Putar motor dengan tombol panah kiri dan kanan",
  );
  stage.onpointerdown = (e) => {
    stage.setPointerCapture(e.pointerId);
    drag = e.clientX;
    auto = false;
    button();
  };
  stage.onpointermove = (e) => {
    if (drag == null) return;
    yaw += ((drag - e.clientX) * 48) / stage.clientWidth;
    drag = e.clientX;
    show();
  };
  stage.onpointerup =
    stage.onlostpointercapture =
    stage.onpointercancel =
      () => (drag = null);
  stage.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    auto = false;
    button();
    yaw += e.key === "ArrowRight" ? 1 : -1;
    show();
  };
  stage.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom = Math.min(2, Math.max(0.7, zoom - e.deltaY * 0.001));
      show();
    },
    { passive: false },
  );
  function animate(t) {
    if (auto && t - last > 105) {
      if (frames[((Math.round(yaw + 1) % 48) + 48) % 48].complete) yaw++;
      last = t;
      show();
    }
    raf = requestAnimationFrame(animate);
  }
  raf = requestAnimationFrame(animate);
  return () => {
    cancelAnimationFrame(raf);
    frames[0].onload = null;
  };
}
