import { mountExplanation } from "./xai.mjs";
import { icons } from "./icons.mjs";
import { predict, features } from "./inference.mjs";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const icon = (n) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
  icons[n] +
  "</svg>";
all("[data-icon]").forEach((e) => (e.outerHTML = icon(e.dataset.icon)));
const web = $("meta[name=runtime]").content === "web",
  motion = matchMedia("(prefers-reduced-motion: reduce)"),
  mobile = matchMedia("(max-width:1000px)");
let stats,
  report,
  weights,
  names,
  main,
  metrics,
  dispose,
  ready = false,
  busy = false,
  last,
  storeOK = true,
  toastTimer,
  revision = 0;
const keys = [
  "suhu_udara",
  "suhu_proses",
  "putaran",
  "torsi",
  "keausan",
  "selisih_suhu",
  "daya",
  "beban_keausan",
  "interaksi_putaran",
];
const labels = [
    "Suhu udara",
    "Suhu proses",
    "Putaran",
    "Torsi",
    "Keausan",
    "Selisih suhu",
    "Daya",
    "Beban keausan",
    "Interaksi putaran",
  ],
  units = [
    "K",
    "K",
    "rpm",
    "N·m",
    "menit",
    "K",
    "W",
    "N·m × menit",
    "rpm × menit",
  ];
const fmt = (n, p = 0) =>
    n.toLocaleString("id-ID", {
      maximumFractionDigits: p,
      minimumFractionDigits: p,
    }),
  pct = (x) => fmt(x * 100, 2) + "%",
  score = (x) => fmt(x, 6);
const fields = ["accuracy", "precision", "recall", "f1_score"],
  titles = ["Akurasi", "Precision", "Recall", "F1-Score"];
const tips = [
  "Proporsi semua prediksi yang benar. Karena sebagian besar sampel normal, lihat juga recall dan precision.",
  "Dari semua alarm kegagalan, berapa banyak yang benar-benar gagal?",
  "Dari semua kegagalan aktual, berapa banyak yang berhasil dideteksi?",
  "Rata-rata harmonik precision dan recall. Nilai tinggi memerlukan keduanya yang baik.",
];
const table = (heads, rows) =>
  "<table><thead><tr>" +
  heads.map((t) => '<th scope="col">' + t + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map((r) => "<tr>" + r.map((x) => "<td>" + x + "</td>").join("") + "</tr>")
    .join("") +
  "</tbody></table>";
const tag = (y) =>
  '<span class="tag ' +
  (y ? "fail" : "") +
  '">' +
  icon(y ? "TriangleAlert" : "CircleCheck") +
  (y ? "Gagal" : "Normal") +
  "</span>";
function toast(s) {
  clearTimeout(toastTimer);
  $("#toast").textContent = s;
  $("#toast").className = "on";
  toastTimer = setTimeout(() => ($("#toast").className = ""), 3000);
}
function dialog(title, html, large = false) {
  $("#title").textContent = title;
  $("#content").innerHTML = html;
  $("#modal").classList.toggle("large", large);
  $("#modal").showModal();
}
$("#modal").onclose = () => {
  dispose?.();
  dispose = null;
  $("#content").replaceChildren();
};
$("#close").onclick = () => $("#modal").close();
$("#modal").onclick = (e) => {
  const r = $("#modal").getBoundingClientRect();
  if (
    e.target === $("#modal") &&
    (e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom)
  )
    $("#modal").close();
};
function get(k) {
  try {
    return localStorage.getItem("ms2." + k);
  } catch {
    storeOK = false;
  }
}
function save(k, v) {
  try {
    localStorage.setItem("ms2." + k, v);
  } catch {
    storeOK = false;
  }
}
function theme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  $("#theme").innerHTML = icon(dark ? "Sun" : "Moon");
  $("#theme").ariaLabel = dark ? "Aktifkan mode terang" : "Aktifkan mode gelap";
}
theme(get("theme") === "dark");
$("#theme").onclick = () => {
  let d = !document.documentElement.classList.contains("dark");
  theme(d);
  save("theme", d ? "dark" : "light");
};
function menu(open) {
  document.body.classList.toggle("open", open && mobile.matches);
  $("#sidebar").inert = mobile.matches
    ? !open
    : document.body.classList.contains("fold");
  $("#menu").setAttribute("aria-expanded", String(!$("#sidebar").inert));
  $("#shell").inert = open && mobile.matches;
  if (open && mobile.matches) $(".brand").focus();
}
$("#menu").onclick = () => {
  if (!mobile.matches) document.body.classList.toggle("fold");
  menu(mobile.matches);
};
$("#veil").onclick = () => menu(false);
mobile.onchange = () => menu(false);
menu(false);
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Escape" &&
    document.body.classList.contains("open") &&
    !$("#modal").open
  ) {
    menu(false);
    $("#menu").focus();
  }
});
function route() {
  const page =
    all("section").find((s) => s.id === location.hash.slice(1)) ||
    $("#Ringkasan");
  if (!ready) return;
  menu(false);
  all("section").forEach((s) => (s.hidden = s !== page));
  all("nav a").forEach((a) => {
    if (a.hash === "#" + page.id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("h1").textContent = page.id;
  document.title = page.id + " · MachSense AI";
  window.scrollTo(0, 0);
  if (page.id === "Riwayat") historyPage();
  if (page.id === "Ringkasan") dashboard();
}
window.onhashchange = route;
all("aside a").forEach((a) =>
  a.addEventListener("click", () => {
    menu(false);
    if (location.hash === a.hash) route();
  }),
);
$(".skip").onclick = (e) => {
  e.preventDefault();
  $("#konten").focus();
};
function progress() {
  let full = document.documentElement.scrollHeight - innerHeight;
  $("#progress").style.transform =
    "scaleX(" + (full > 0 ? Math.min(1, scrollY / full) : 0) + ")";
  $("#top").hidden = scrollY < 320;
  document.body.classList.toggle("scrolled", scrollY > 12);
}
window.addEventListener("scroll", progress, { passive: true });
new ResizeObserver(progress).observe(document.body);
$("#top").onclick = () =>
  window.scrollTo({ top: 0, behavior: motion.matches ? "instant" : "smooth" });
document.addEventListener(
  "pointerdown",
  (e) => {
    if (
      motion.matches ||
      e.button ||
      e.target.closest("dialog,input,select,#machine")
    )
      return;
    let el = document.createElement("span");
    el.className = "ripple";
    el.style.left = e.clientX + "px";
    el.style.top = e.clientY + "px";
    document.body.append(el);
    setTimeout(() => el.remove(), 520);
  },
  { passive: true },
);
$(".orbit").innerHTML = "<b></b><b></b>";
const hero = $(".hero");
hero.onpointermove = (e) => {
  if (motion.matches || e.pointerType === "touch") return;
  let r = hero.getBoundingClientRect(),
    x = (e.clientX - r.x) / r.width,
    y = (e.clientY - r.y) / r.height;
  for (let [name, val] of Object.entries({
    x: x * 100 + "%",
    y: y * 100 + "%",
    dx: (x - 0.5) * 20 + "px",
    dy: (y - 0.5) * 12 + "px",
    tilt: (x - 0.5) * 4 + "deg",
  }))
    hero.style.setProperty("--" + name, val);
};
hero.onpointerleave = () => hero.removeAttribute("style");
all("[data-help]").forEach(
  (b) =>
    (b.onclick = () => {
      menu(false);
      dialog(
        "Panduan MachSense AI",
        "<p>Buka <b>Prediksi</b>, pilih contoh atau isi semua parameter, lalu tekan <b>Jalankan prediksi</b>. Gunakan Kelvin untuk suhu dan menit untuk keausan.</p><p>Keputusan utama mengikuti FT-Transformer. Skor ≥ ambang berarti Gagal. Skor belum dikalibrasi sebagai peluang kegagalan aktual.</p><p><b>Evaluasi</b> membandingkan model pada data uji. <b>Dataset</b> memuat rentang data latih. Simulasi ini menggunakan data sintetis untuk pembelajaran.</p><p>" +
          (web
            ? "Prediksi diproses di browser dengan bobot model yang diunduh."
            : "Prediksi diproses oleh server Flask.") +
          " Riwayat disimpan di browser ini.</p>",
      );
    }),
);
async function json(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error("Gagal memuat " + path);
  return res.json();
}
function status(ok) {
  const b = $("#health");
  b.className = ok ? "ready" : "bad";
  b.querySelector("span").textContent = ok
    ? web
      ? "3 model aktif"
      : "API siap · 3 model"
    : "Coba lagi";
}
async function check(show = false) {
  try {
    if (!web) {
      let s = await json("api/status", { cache: "no-store" });
      if (s.status !== "siap" || s.model.length !== 3 || s.model_utama !== main)
        throw Error();
    } else if (!weights) throw Error();
    status(true);
    if (show)
      toast(
        web
          ? "Tiga model aktif di browser"
          : "Flask terhubung dengan tiga model",
      );
  } catch {
    status(false);
    if (show) toast("Koneksi gagal. Coba lagi.");
  }
}
$("#health").onclick = () => (ready ? check(true) : location.reload());
function dashboard() {
  let m = metrics[main],
    [[tn, fp], [fn, tp]] = m.confusion_matrix;
  $("#winner").textContent = main;
  $("#ap").textContent = pct(m.ap_validasi);
  $("#kpi").innerHTML = fields
    .map(
      (k, i) =>
        `<button class="kpi" data-metric="${i}" style="--color:${["#00ab95", "#5484ef", "#9263eb", "#ed9233"][i]}"><span>${icon(["Target", "Crosshair", "ScanLine", "ChartNoAxesCombined"][i])}${titles[i]}</span>${icon("ArrowUpRight")}<strong>${pct(m[k])}</strong><svg viewBox="0 0 68 40" aria-hidden="true" class="gauge"><path d="M5 35a29 29 0 0 1 58 0"/><path d="M5 35a29 29 0 0 1 58 0" pathLength="100" stroke-dasharray="${m[k] * 100} 100"/></svg></button>`,
    )
    .join("");
  all("[data-metric]").forEach(
    (b) =>
      (b.onclick = () => {
        let i = +b.dataset.metric;
        dialog(
          titles[i] + " · " + pct(m[fields[i]]),
          "<p>" +
            tips[i] +
            "</p><p>" +
            [
              tn +
                tp +
                " dari " +
                fmt(report.jumlah_testing) +
                " klasifikasi benar.",
              tp + " kegagalan dari " + (tp + fp) + " alarm.",
              tp + " dari " + (tp + fn) + " kegagalan terdeteksi.",
              "Precision " +
                pct(m.precision) +
                " dan recall " +
                pct(m.recall) +
                ".",
            ][i] +
            "</p>",
        );
      }),
  );
  const val = (tp / (tp + fn)) * 100;
  $("#detection").innerHTML =
    `<button class="donut" data-tip="detection" aria-label="Recall ${pct(m.recall)}"><svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="46" pathLength="100" stroke="#ffb56a" stroke-dasharray="${97 - val} 100" stroke-dashoffset="${-val - 1.5}"/><circle cx="55" cy="55" r="46" pathLength="100" stroke="#00ad97" stroke-dasharray="${val - 1.5} 100" stroke-dashoffset="-.75"/></svg><strong>${tp} / ${tp + fn}</strong><span>terdeteksi</span></button><div class="legend">${["Terdeteksi", "Terlewat", "Alarm palsu"].map((n, i) => '<div><span class="dot" style="background:' + ["#00ad97", "#ffb56a", "#9eabc0"][i] + '"></span>' + n + "<strong>" + [tp, fn, fp][i] + "</strong></div>").join("")}</div>`;
  bars($("#split [aria-pressed=true]").dataset.split);
}
function bars(split) {
  all("[data-split]").forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.split === split);
    b.onclick = () => bars(b.dataset.split);
  });
  $("#bars").innerHTML = names
    .map((n, i) => {
      let v = metrics[n]["ap_" + split];
      return `<button class="bar" style="--value:${v * 100}%;--color:${["#00ad97", "#638af0", "#a084e6"][i]}"><span class="row">${n}<b>${pct(v)}</b></span><i></i></button>`;
    })
    .join("");
  all(".bar").forEach(
    (b, i) =>
      (b.onclick = () => {
        model(names[i]);
        location.hash = "Evaluasi";
      }),
  );
}
document.addEventListener("click", (e) => {
  let t = e.target.closest("[data-tip]")?.dataset.tip;
  if (t === "detection")
    dialog(
      "Deteksi kegagalan",
      "<p>Lingkaran membagi 39 kegagalan aktual menjadi 28 terdeteksi dan 11 terlewat. Enam alarm palsu berasal dari mesin normal dan dihitung terpisah.</p>",
    );
  if (t === "score")
    dialog(
      "Membaca skor",
      "<p>Titik menandai skor dan belah ketupat menandai ambang masing-masing model. Untuk skor kecil, gunakan Perbesar skala agar ketiga skor lebih mudah dibandingkan. Jika skor mencapai atau melampaui ambang, model memprediksi Gagal. Keputusan utama menggunakan FT-Transformer.</p>",
    );
});
function model(n) {
  const panel = $("#confusion");
  const previous = panel.dataset.model;
  if (n === previous) return;
  const direction = names.indexOf(n) < names.indexOf(previous) ? -1 : 1;
  panel.dataset.model = n;
  panel.style.setProperty("--entry-x", (direction * 14) + "px");
  let r = metrics[n],
    [[tn, fp], [fn, tp]] = r.confusion_matrix;
  all("#modelTabs button").forEach((b) =>
    b.setAttribute("aria-pressed", n === b.textContent),
  );
  all("#table tbody tr").forEach((r) =>
    r.classList.toggle("selected", r.cells[0].textContent === n),
  );
  panel.innerHTML =
    '<div class="matrix">' +
    ["Normal benar", "Alarm palsu", "Gagal terlewat", "Gagal terdeteksi"]
      .map(
        (t, i) =>
          '<div style="--order:' + i + '"><strong>' +
          fmt([tn, fp, fn, tp][i]) +
          "</strong>" +
          t +
          "</div>",
      )
      .join("") +
    '</div><div class="matrix-description"><h3>' +
    n +
    "</h3><p>Ambang keputusan <b>" +
    score(r.threshold) +
    "</b></p><p>Model mendeteksi " +
    tp +
    " dari " +
    (tp + fn) +
    " kegagalan. Dari " +
    (tp + fp) +
    " alarm yang muncul, " +
    fp +
    " merupakan alarm palsu.</p><p>Baris menunjukkan kondisi aktual dan kolom menunjukkan prediksi. Urutannya Normal, lalu Gagal.</p></div>";
}
function evaluation() {
  const keys = ["ap_validasi", "ap_testing", ...fields],
    heads = ["Model", "AP validasi", "AP uji", ...titles];
  $("#selection").textContent =
    main +
    " dipilih berdasarkan Average Precision (AP) validasi tertinggi. Akurasi, precision, recall, dan F1 dihitung pada data uji dengan Gagal sebagai kelas positif.";
  $("#table").innerHTML = table(
    heads,
    names.map((n) => [n, ...keys.map((k) => pct(metrics[n][k]))]),
  );
  $("#metricsCsv").onclick = () =>
    csv("evaluasi", [
      [...heads, "Ambang", "TN", "FP", "FN", "TP"],
      ...names.map((n) => [
        n,
        ...keys.map((k) => metrics[n][k]),
        metrics[n].threshold,
        ...metrics[n].confusion_matrix.flat(),
      ]),
    ]);
  $("#modelTabs").innerHTML = names
    .map((n) => '<button type="button" aria-controls="confusion">' + n + "</button>")
    .join("");
  all("#modelTabs button").forEach(
    (b) => (b.onclick = () => model(b.textContent)),
  );
  model(main);
  $("#gaps").innerHTML = names
    .map(
      (n) =>
        '<div class="stat">' +
        n +
        "<b>" +
        fmt((metrics[n].ap_validasi - metrics[n].ap_testing) * 100, 2) +
        " poin</b></div>",
    )
    .join("");
}
function dataset() {
  $("#partition").innerHTML = Object.entries(stats.splits)
    .map(
      ([n, r]) =>
        '<div style="width:' + r[2] / 200 + '%">' + r[2] / 200 + "%</div>",
    )
    .join("");
  $("#splits").innerHTML = table(
    ["Bagian", "Asli", "Tambahan", "Total", "Gagal", "Proporsi gagal"],
    Object.values(stats.splits).map((r, i) => [
      ["Latih", "Validasi", "Uji"][i],
      ...r.map((v) => fmt(v)),
      pct(r[3] / r[2]),
    ]),
  );
  $("#ranges").innerHTML = table(
    ["Fitur", "Satuan", "Minimum latih", "Maksimum latih", "Sumber"],
    keys
      .map((n, i) => [
        labels[i],
        units[i],
        ...stats.ranges[n].map((v) => fmt(v, Number.isInteger(v) ? 0 : 2)),
        i < 5
          ? "Masukan"
          : [
              "Proses − udara",
              "Torsi × rpm × 2π / 60",
              "Torsi × keausan",
              "Putaran × keausan",
            ][i - 5],
      ])
      .concat(
        ["L", "M", "H"].map((t) => [
          "Kualitas " + t,
          "Biner",
          0,
          1,
          "Kualitas produk",
        ]),
      ),
  );
}
const form = $("#form"),
  nums = keys.slice(0, 5);
let records = [];
function read() {
  const o = { kualitas: form.elements.kualitas.value };
  for (let k of nums) {
    const v = form.elements[k].value.trim();
    o[k] = /^\d+(?:[.,]\d+)?$/.test(v) ? Number(v.replace(",", ".")) : NaN;
  }
  return o;
}
function valid(k, v) {
  return (
    Number.isFinite(v) && v <= 1e6 && (k.startsWith("suhu") ? v > 0 : v >= 0)
  );
}
function fill(data) {
  for (const k of [...nums, "kualitas"])
    form.elements[k].value = data?.[k] ?? (k === "kualitas" ? "M" : "");
  update();
}
function update() {
  const panel = $("#xai");
  if (panel) {
    panel.hidden = true;
    panel.replaceChildren();
  }
  scoreObserver?.disconnect();
  revision++;
  const d = read(),
    x = features(d),
    ok = nums.every((k) => valid(k, d[k])),
    outside = [];
  $("#test-case").value = String(matchCase(d)?.id ?? "");
  keys.forEach((k, i) => {
    let [a, b] = stats.ranges[k],
      out = Number.isFinite(x[i]) && (x[i] < a || x[i] > b);
    if (i < 5) {
      const el = form.elements[k];
      el.setCustomValidity(
        valid(k, d[k])
          ? ""
          : (i < 2 ? "Masukkan suhu positif" : "Masukkan angka nonnegatif") +
              " hingga 1.000.000.",
      );
      el.classList.toggle("unusual", out);
      if (out)
        outside.push(
          labels[i] +
            " (" +
            a.toLocaleString("id-ID") +
            "–" +
            b.toLocaleString("id-ID") +
            " " +
            units[i] +
            ")",
        );
    } else if (ok && out) outside.push(labels[i]);
  });
  $("#warning").hidden = !outside.length;
  $("#warning").textContent =
    "Di luar rentang latih untuk " +
    outside.join(", ") +
    ". Prediksi bisa kurang andal.";
  $("#derived").innerHTML = x
    .slice(5, 9)
    .map(
      (v, i) =>
        '<div class="stat">' +
        labels[5 + i] +
        "<b>" +
        (ok ? fmt(v, i < 3 ? 2 : 0) : "—") +
        "</b>" +
        units[5 + i] +
        "</div>",
    )
    .join("");
  $("#result").innerHTML =
    '<div class="empty">' +
    icon("ScanSearch") +
    "<h3>" +
    (last ? "Parameter berubah" : "Menunggu prediksi") +
    "</h3><p>" +
    (last
      ? "Jalankan ulang untuk melihat hasil terbaru."
      : "Hasil ketiga model akan muncul di sini setelah prediksi dijalankan.") +
    "</p></div>";
}
// Label hanya untuk memeriksa hasil. Model tetap menerima enam parameter saja.
// Sumber data: AI4I 2020, kolom Machine failure, OSF, PWF dan HDF.
const testCases = [
  {"id": 8001, "title": "Normal", "input": {"suhu_udara": 300.8, "suhu_proses": 312.0, "putaran": 1443.0, "torsi": 53.3, "keausan": 151.0, "kualitas": "M"}, "actual": 0, "failures": []},
  {"id": 8027, "title": "Gagal", "input": {"suhu_udara": 300.7, "suhu_proses": 311.9, "putaran": 1399.0, "torsi": 50.2, "keausan": 222.0, "kualitas": "L"}, "actual": 1, "failures": ["OSF"]},
  {"id": 9394, "title": "Mesin normal", "input": {"suhu_udara": 297.7, "suhu_proses": 308.2, "putaran": 1489.0, "torsi": 43.0, "keausan": 151.0, "kualitas": "H"}, "actual": 0, "failures": []},
  {"id": 9665, "title": "Beban berlebih", "input": {"suhu_udara": 299.1, "suhu_proses": 310.2, "putaran": 1317.0, "torsi": 54.8, "keausan": 231.0, "kualitas": "L"}, "actual": 1, "failures": ["OSF"]},
  {"id": 8927, "title": "Dua gangguan", "input": {"suhu_udara": 297.3, "suhu_proses": 308.3, "putaran": 1459.0, "torsi": 59.6, "keausan": 207.0, "kualitas": "M"}, "actual": 1, "failures": ["OSF", "PWF"]},
  {"id": 8605, "title": "Hampir melewati batas", "input": {"suhu_udara": 297.4, "suhu_proses": 308.2, "putaran": 1297.0, "torsi": 52.1, "keausan": 211.0, "kualitas": "L"}, "actual": 0, "failures": []},
  {"id": 8115, "title": "Alarm palsu", "input": {"suhu_udara": 300.4, "suhu_proses": 311.8, "putaran": 2496.0, "torsi": 13.5, "keausan": 5.0, "kualitas": "H"}, "actual": 0, "failures": []}
];
const matchCase = (d) => testCases.find(c =>
  c.input.kualitas === d.kualitas && nums.every(key => d[key] === c.input[key])
);
const numberID = n => n.toLocaleString("id-ID", {maximumFractionDigits: 3});

function modelReason(r, example) {
  const relation = r.skor_gagal < r.threshold ? "di bawah" :
    r.skor_gagal > r.threshold ? "di atas" : "sama dengan";
  const reason = "Skor " + relation + " ambang.";
  if (!example) return reason;
  if (example.actual === r.kelas) return reason + " Prediksi tepat.";
  return reason + (r.kelas
    ? " Alarm palsu. Mesin tercatat normal."
    : " Kegagalan terlewat. Mesin tercatat gagal.");
}

function explainPrediction(o, data, example) {
  const [, , rpm, torque, wear, delta, power, load] = features(data);
  const limit = {L:11000, M:12000, H:13000}[data.kualitas];
  const findings = [];
  const label = o.keputusan.label;
  const votes = names.filter(n => o.hasil[n].kelas === o.keputusan.kelas).length;
  const consensus = votes === 3 ? "Ketiga model sepakat." :
    votes === 1 ? "Kedua model lain memberi hasil berbeda dari model utama. Keputusan mengikuti " + o.model_utama + "." :
    "Dua dari tiga model sepakat.";
  const mainScore = o.keputusan.skor_gagal;
  const threshold = o.keputusan.threshold;
  const relation = mainScore < threshold ? "lebih rendah dari" :
    mainScore > threshold ? "lebih tinggi dari" : "sama dengan";
  const decision = `Skor ${o.model_utama} <b>${score(mainScore)}</b> ${relation} ambang <b>${score(threshold)}</b>. ${consensus}`;
  const overload = load > limit;
  const lowPower = power < 3500;
  const highPower = power > 9000;
  const hot = delta < 8.6 && rpm < 1380;
  const loadText = `Beban alat ${numberID(load)} ${overload ? "melewati" : load === limit ? "tepat di" : "di bawah"} batas ${numberID(limit)} untuk tipe ${data.kualitas}.`;
  const powerText = `Daya ${numberID(power)} W ${lowPower ? "di bawah batas 3.500 W" : highPower ? "melewati batas 9.000 W" : "masih dalam rentang 3.500–9.000 W"}.`;
  const heatText = hot
    ? `Selisih suhu ${numberID(delta)} K dan putaran ${numberID(rpm)} rpm sama-sama rendah. Ini memenuhi kriteria gangguan pembuangan panas.`
    : "Kombinasi suhu dan putaran tidak memenuhi kriteria gangguan pembuangan panas.";
  if (overload) findings.push(loadText);
  if (lowPower || highPower) findings.push(powerText);
  if (hot) findings.push(heatText);
  let heading, context;
  if (example) {
    const actual = example.actual ? "Gagal" : "Normal";
    const correct = example.actual === o.keputusan.kelas;
    const verdict = correct ? "Prediksi tepat" : example.actual ? "Kegagalan terlewat" : "Alarm palsu";
    heading = `${verdict} · Data ${example.id} tercatat ${actual}`;
    if (example.failures.includes("OSF")) {
      context = `Alat sudah dipakai ${numberID(wear)} menit dengan torsi ${numberID(torque)} N·m. ${loadText}`;
      if (example.failures.includes("PWF")) context += " " + powerText;
    } else if (example.id === 8605) {
      context = `${loadText} Selisihnya hanya ${numberID(limit-load)}, tetapi batas beban belum terlewati.`;
    } else if (example.id === 8115) {
      context = `Meski putaran mencapai ${numberID(rpm)} rpm, alat baru dipakai ${wear} menit. Daya ${numberID(power)} W masih sedikit di atas batas bawah 3.500 W.`;
    } else {
      context = loadText + " " + powerText;
    }
  } else {
    heading = "Pembacaan parameter";
    context = (findings.length ? findings.join(" ") :
      "Beban, daya, dan pendinginan masih dalam batas acuan dataset.") +
      (Boolean(findings.length) !== Boolean(o.keputusan.kelas)
        ? " Hasil model berbeda dari pemeriksaan ini karena model mempelajari pola beberapa fitur."
        : "") + " Kondisi aktual belum diketahui.";
  }
  const different = example && example.actual !== o.keputusan.kelas;
  return `<div class="why">
      <h3>${icon("Lightbulb")}Mengapa diprediksi ${label}?</h3>
      <p>${decision}</p>
      <div class="case-check${different ? " mismatch" : ""}">
        <strong>${heading}</strong>
        <p>${context}</p>
      </div>
      <p id="x-summary"></p>
      <button type="button" class="link" id="x-jump" aria-controls="xai">Lihat pengaruh & simulasi ↓</button>
      <details class="case-details">
        <summary>Bagaimana cara membaca angkanya?</summary>
        <p><b>Beban alat.</b> Torsi × lama pemakaian = ${numberID(torque)} × ${numberID(wear)} = ${numberID(load)}. Batas tipe ${data.kualitas} adalah ${numberID(limit)}.</p>
        <p><b>Daya.</b> Torsi dan kecepatan putaran menentukan daya. ${powerText}</p>
        <p><b>Pendinginan.</b> Aturan ini berlaku jika selisih suhu di bawah 8,6 K dan putaran di bawah 1.380 rpm. Nilai saat ini ${numberID(delta)} K dan ${numberID(rpm)} rpm.</p>
        <p>Aturan <a href="https://archive.ics.uci.edu/dataset/601/ai4i+2020+predictive+maintenance+dataset" target="_blank" rel="noopener noreferrer">AI4I 2020</a> membantu membaca data sintetis. Ketiga pemeriksaan ini tidak mencakup semua jenis kegagalan dan tidak menjelaskan bobot tiap fitur dalam keputusan model.</p>
      </details>
    </div>`;
}

function addTestPicker() {
  const examples = $(".examples");
  const picker = document.createElement("label");
  picker.className = "test-picker";
  picker.innerHTML = `Contoh pengujian
    <select id="test-case">
      <option value="">Masukan manual</option>
      <optgroup label="Lima skenario uji">
        ${testCases.slice(2).map((c,i) => `<option value="${c.id}">Tes ${i + 1} · ${c.title} (${c.id})</option>`).join("")}
      </optgroup>
      <optgroup label="Contoh awal">
        <option value="8001">Normal · 8001</option>
        <option value="8027">Gagal · 8027</option>
      </optgroup>
    </select>`;
  examples.after(picker);
  $("#test-case").onchange = e => {
    const example = testCases.find(c => String(c.id) === e.target.value);
    if (!example) { last = null; fill(); return; }
    fill(example.input);
    toast("Contoh dimuat. Klik Jalankan prediksi.");
  };
}

// Tunda animasi awal sampai grafik terlihat, terutama setelah scroll di ponsel.
let scoreObserver;
function showResult(o, data) {
  const example = matchCase(data);
  scoreObserver?.disconnect();
  last = o;
  const result = $("#result");
  const maximum = Math.max(...names.map((n) => o.hasil[n].skor_gagal));
  const limit = [0.001, 0.005, 0.01, 0.025, 0.05, 0.1].find((v) => v >= maximum);
  const canZoom = maximum > 0 && limit !== undefined;
  const rows = names.map((name) => {
    const r = o.hasil[name];
    return `<div class="resultLine${r.kelas ? " alert-score" : ""}">
      <div class="row"><strong>${name}</strong>${tag(r.kelas)}</div>
      <div class="score-rail" aria-hidden="true">
        <div class="score-fill"><span class="score-point"></span></div>
        <span class="score-cut"></span>
      </div>
      <div class="row score-labels">
        <small><i class="score-point" aria-hidden="true"></i>Skor <b>${score(r.skor_gagal)}</b></small>
        <small><i class="score-cut" aria-hidden="true"></i>Ambang ${score(r.threshold)}</small>
      </div>
      <p class="model-reason${example && example.actual !== r.kelas ? " mismatch" : ""}">${modelReason(r, example)}</p>
    </div>`;
  });
  result.innerHTML = tag(o.keputusan.kelas) +
    explainPrediction(o, data, example) +
    `<div class="row score-toolbar">
      <strong id="score-scale"></strong>
      <div class="score-actions">
        ${canZoom ? '<button type="button" id="score-zoom" aria-controls="score-plot" aria-pressed="false">Perbesar skala</button>' : ""}
        <button type="button" id="score-replay" aria-controls="score-plot" title="Putar ulang animasi skor">${icon("RotateCcw")}Putar ulang</button>
      </div>
    </div>
    <div id="score-plot">${rows.join("")}</div>
    <p id="score-note"></p>`;

  const toggle = $("#score-zoom"), replay = $("#score-replay");
  const plot = $("#score-plot");
  const lines = all("#score-plot .resultLine").map((row, i) => ({
    row, r: o.hasil[names[i]],
    rail: row.querySelector(".score-rail"),
    fill: row.querySelector(".score-fill"),
    point: row.querySelector(".score-point"),
    cut: row.querySelector(".score-cut")
  }));
  let zoomed = false;
  const supported = typeof plot.animate === "function";
  replay.hidden = !supported;
  const ease = "cubic-bezier(.22,.7,.26,1)";
  function render(action) {
    const end = zoomed ? limit : 1;
    const rescale = action === "zoom";
    const animate = supported && action !== "init" && (!motion.matches || action === "replay");
    // Ambil posisi aktual sebelum membatalkan animasi saat klik beruntun.
    const previous = lines.map(({rail,fill,cut}) => {
      const bounds = rail.getBoundingClientRect();
      if (!bounds.width || !rescale) return null;
      const marker = cut.getBoundingClientRect();
      return {
        width: 100 * fill.getBoundingClientRect().width / bounds.width + "%",
        left: 100 * (marker.left + marker.width / 2 - bounds.left) / bounds.width + "%",
        opacity: Number(getComputedStyle(cut).opacity)
      };
    });
    if (supported) plot.getAnimations({subtree:true}).forEach(a => a.cancel());
    $("#score-scale").textContent = "Skala skor 0 – " + end.toLocaleString("id-ID", {maximumFractionDigits: 3});
    if (toggle) {
      toggle.textContent = zoomed ? "Skala penuh" : "Perbesar skala";
      toggle.setAttribute("aria-pressed", String(zoomed));
    }
    $("#score-note").textContent = (zoomed
      ? "Skala diperbesar. Ambang di luar skala tetap tertulis di bawah batang."
      : "Titik menunjukkan skor dan belah ketupat menunjukkan ambang.") +
      " Skor ≥ ambang berarti Gagal. Skor belum dikalibrasi sebagai probabilitas kegagalan aktual.";

    lines.forEach(({row, r, fill, point, cut}, i) => {
      const width = (r.skor_gagal / end) * 100 + "%";
      const left = Math.min(1, r.threshold / end) * 100 + "%";
      const opacity = Number(r.threshold <= end);
      // CSS dasar selalu menyimpan nilai akhir jika animasi tidak dijalankan.
      fill.style.width = width;
      cut.style.left = left;
      cut.style.opacity = opacity;
      if (!animate) return;
      const delay = rescale ? 0 : 80 + i * 145;
      const duration = rescale ? 620 : 950;
      const opts = {duration, delay, easing:ease, fill:"backwards"};
      fill.animate([{width:previous[i]?.width || "0%"},{width}],opts);
      if (rescale && previous[i]) {
        cut.animate([
          {left:previous[i].left,opacity:previous[i].opacity},
          {left,opacity}
        ],opts);
      } else {
        row.animate([
          {opacity:0,transform:"translateY(12px)"},
          {opacity:1,transform:"translateY(0)"}
        ],{...opts, duration:380});
        cut.animate([{opacity:0,scale:"0.4"},{opacity,scale:"1"}],
          {...opts,delay:delay+180,duration:430});
      }
      // Denyut tetap terlihat untuk skor yang panjang isiannya di bawah 1 piksel.
      point.animate([
        {scale:"1", outline:"0px solid var(--marker)", outlineOffset:"0px"},
        {scale:"1.28", outline:"3px solid var(--marker)", outlineOffset:"2px",offset:0.28},
        {scale:"1", outline:"1px solid transparent", outlineOffset:"10px"}
      ],{delay:delay+duration*0.52, duration:640,easing:"ease-out"});
    });
  }
  render("init");
  if (supported && !motion.matches) {
    if ("IntersectionObserver" in window) {
      scoreObserver = new IntersectionObserver(([entry], observer) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        if (plot.isConnected) render("start");
      },{threshold:0.25});
      scoreObserver.observe(plot);
    } else render("start");
  }
  replay.onclick = () => {
    scoreObserver?.disconnect();
    render("replay");
  };
  if (toggle) toggle.onclick = () => {
    scoreObserver?.disconnect();
    zoomed = !zoomed;
    render("zoom");
  };
}
const postData = (url,data) => json(url, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data)
});
const runModel = data => web ? predict(weights,report,data) : postData("api/prediksi",data);

function showExplanation(o,data,ticket) {
  const panel = $("#xai");
  const active = () => ticket === revision && last === o;
  $("#x-jump").onclick = () => {
    panel.focus({preventScroll:true});
    panel.scrollIntoView({behavior:motion.matches?"instant":"smooth",block:"start"});
  };
  async function batch(inputs) {
    if (!web) return postData("api/skor-batch",inputs);
    const scores = [];
    for (const d of inputs) {
      // Relakan thread utama secara berkala agar kontrol dan animasi tetap responsif.
      if (scores.length % 4 === 0) await new Promise(resolve=>setTimeout(resolve,0));
      if (!active()) throw Error("Input berubah");
      const out = runModel(d);
      scores.push(Object.fromEntries(names.map(n=>[n,out.hasil[n].skor_gagal])));
    }
    return scores;
  }
  void mountExplanation({panel,summary:$("#x-summary"), data, result:o, batch, run:runModel,
    ranges:stats.ranges,names,active,valid});
}

function prediction() {
  $(".prediction").insertAdjacentHTML("afterend",
    '<article id="xai" tabindex="-1" aria-label="Penjelasan model dan simulasi" hidden></article>');
  addTestPicker();
  $("#inputs").insertAdjacentHTML(
    "beforeend",
    nums
      .map(
        (k, i) =>
          "<label>" +
          labels[i] +
          " (" +
          units[i] +
          ')<input name="' +
          k +
          '" inputmode="decimal" required autocomplete="off"></label>',
      )
      .join(""),
  );
  all("[data-example]").forEach(
    (b) =>
      (b.onclick = () => {
        fill(stats.examples[+b.dataset.example]);
        toast("Contoh dimuat. Jalankan prediksi untuk melihat hasil.");
      }),
  );
  $("#clear").onclick = () => {
    last = null;
    fill();
    form.elements.suhu_udara.focus();
  };
  form.oninput = update;
  fill(stats.examples[0]);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy || !form.reportValidity()) return;
    busy = true;
    const current = ++revision;
    $("#xai").hidden = true;
    $("#xai").replaceChildren();
    scoreObserver?.disconnect();
    $("#result").innerHTML = '<p role="status">Menjalankan tiga model…</p>';
    const btn = $("#submit"),
      data = read();
    btn.disabled = true;
    btn.textContent = "Menghitung…";
    try {
      await new Promise((r) => setTimeout(r, 60));
      const o = await runModel(data);
      if (!names.every((n) => Number.isFinite(o.hasil[n].skor_gagal)))
        throw Error();
      status(true);
      if (current !== revision) return;
      showResult(o, data);
      showExplanation(o, data, current);
      records.unshift({
        time: Date.now(),
        data,
        scores: names.map((n) => o.hasil[n].skor_gagal),
      });
      records = records.slice(0, 50);
      persist();
      if (!$("#Riwayat").hidden) historyPage();
      if (!$("#Prediksi").hidden && innerWidth <= 900)
        $("#result").parentElement.scrollIntoView({
          behavior: motion.matches ? "instant" : "smooth",
          block: "start",
        });
    } catch {
      status(false);
      if (current === revision)
        $("#result").innerHTML =
          '<p class="warning">Prediksi belum berhasil. Periksa ' +
          (web
            ? "model di browser dan muat ulang halaman"
            : "server Flask dan jalankan ulang prediksi") +
          ".</p>";
    } finally {
      busy = false;
      btn.disabled = false;
      btn.innerHTML = icon("Activity") + "Jalankan prediksi";
    }
  };
}
function csv(name, rows) {
  const data = rows
    .map((row) =>
      row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + data], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "machsense-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("CSV disiapkan");
}
function persist() {
  save("history", JSON.stringify(records));
  count();
}
function count() {
  $("#count").textContent = records.length || "";
}
function restore() {
  try {
    records = JSON.parse(get("history") || "[]")
      .filter(
        (r) =>
          Number.isSafeInteger(r.time) &&
          r.time > 0 &&
          r.time < 8e15 &&
          ["L", "M", "H"].includes(r.data.kualitas) &&
          nums.every((k) => valid(k, r.data[k])) &&
          Array.isArray(r.scores) &&
          r.scores.length === 3 &&
          r.scores.every((v) => Number.isFinite(v) && v >= 0 && v <= 1),
      )
      .slice(0, 50);
  } catch {
    records = [];
  }
  count();
}
function historyPage() {
  $("#privacy").textContent =
    "Maksimal 50 prediksi terakhir tersimpan " +
    (storeOK ? "di browser ini." : "sementara sampai halaman dimuat ulang.") +
    " Pilih Gunakan untuk memuat kembali parameter.";
  $("#download").disabled = $("#erase").disabled = !records.length;
  $("#history").innerHTML = records.length
    ? '<div class="scroll">' +
      table(
        [
          "Waktu lokal",
          "Kualitas",
          "Putaran",
          "Torsi",
          "Skor utama",
          "Hasil",
          "Parameter",
        ],
        records.map((r, i) => [
          new Date(r.time).toLocaleString("id-ID"),
          r.data.kualitas,
          r.data.putaran + " rpm",
          r.data.torsi + " N·m",
          score(r.scores[0]),
          tag(r.scores[0] >= metrics[main].threshold),
          '<button class="btn" data-reuse="' + i + '">Gunakan</button>',
        ]),
      ) +
      "</div>"
    : '<div class="empty">' +
      icon("History") +
      '<h3>Belum ada riwayat</h3><p>Hasil prediksi akan tersimpan otomatis.</p><a href="#Prediksi" class="btn primary">Buat prediksi</a></div>';
  all("[data-reuse]").forEach(
    (b) =>
      (b.onclick = () => {
        fill(records[b.dataset.reuse].data);
        location.hash = "Prediksi";
      }),
  );
  $("#download").onclick = () =>
    csv("riwayat", [
      [
        "waktu_UTC",
        "kualitas",
        ...nums,
        ...names.map((n) => "skor_" + n),
        "prediksi_utama",
      ],
      ...records.map((r) => [
        new Date(r.time).toISOString(),
        r.data.kualitas,
        ...nums.map((k) => r.data[k]),
        ...r.scores,
        r.scores[0] >= metrics[main].threshold ? "Gagal" : "Normal",
      ]),
    ]);
  $("#erase").onclick = () => {
    dialog(
      "Hapus semua riwayat?",
      '<p>Semua prediksi yang tersimpan di browser ini akan dihapus secara permanen.</p><div class="tools"><button id="cancel" class="btn">Batal</button><button id="confirm" class="btn danger">Hapus semua</button></div>',
    );
    $("#cancel").onclick = () => $("#modal").close();
    $("#confirm").onclick = () => {
      records = [];
      persist();
      historyPage();
      $("#modal").close();
      toast("Riwayat dihapus");
    };
  };
}
async function start() {
  try {
    [stats, report, weights] = await Promise.all([
      json("stats.json"),
      json(web ? "evaluation.json" : "api/evaluasi"),
      web ? json("weights.json") : null,
    ]);
    main = report.model_utama;
    metrics = report.hasil_model;
    names = Object.keys(metrics).sort(
      (a, b) => metrics[b].ap_validasi - metrics[a].ap_validasi,
    );
    if (web)
      for (let i = 0; i < 2; i++) {
        let o = predict(weights, report, stats.examples[i]);
        if (!names.every((n) => o.hasil[n].kelas === i))
          throw Error("Pemeriksaan model gagal");
      }
    evaluation();
    dataset();
    prediction();
    restore();
    ready = true;
    $("#loading").hidden = true;
    route();
    check();
    if (!web)
      setInterval(() => {
        if (!document.hidden) check();
      }, 25000);
  } catch (e) {
    console.error(e);
    status(false);
    $("#loading").hidden = false;
    $("#loading").innerHTML =
      '<article><h2>Dashboard belum siap</h2><p>Data model gagal dimuat. Periksa koneksi lalu coba lagi.</p><button class="btn primary">Muat ulang</button></article>';
    $("#loading button").onclick = () => location.reload();
  }
}
start();
async function viewer() {
  dialog(
    "Motor listrik",
    '<div id="stage"><img alt="Motor listrik" src="images/motor.webp"></div><p id="instructions">Memuat geometri 3D…</p><div class="tools"><button id="spin" class="btn" hidden></button><button id="reset" class="btn" hidden>Atur ulang</button></div>',
    true,
  );
  const stage = $("#stage"),
    help = $("#instructions"),
    spin = $("#spin"),
    reset = $("#reset"),
    pic = stage.querySelector("img");
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
    });
    if (!context) throw Error("WebGL 2 tidak tersedia");
    const { mount } = await import("./viewer.mjs");
    if (!stage.isConnected || !$("#modal").open) return;
    dispose = mount(stage, spin, reset, help, motion.matches, canvas, context);
    pic.hidden = true;
    spin.hidden = reset.hidden = false;
  } catch {
    stage.querySelector("canvas")?.remove();
    pic.hidden = false;
    const { turn } = await import("./turn.mjs");
    if (stage.isConnected && $("#modal").open)
      dispose = turn(stage, spin, reset, help, motion.matches);
  }
}
$("#view").onclick = viewer;
$("#machine").onclick = viewer;
