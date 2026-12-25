// Inference CPU untuk ekspor model MachSense, satu sampel per panggilan.
const f = Math.fround,
  sigmoid = (x) => 1 / (1 + Math.exp(-x));
function dot(a, b) {
  let y = 0;
  for (let i = 0; i < a.length; i++) y += a[i] * b[i];
  return y;
}
function linear(w, k, x) {
  const b = w[k + ".bias"];
  return w[k + ".weight"].map((a, i) => f(dot(a, x) + (b ? b[i] : 0)));
}
const sum = (x) => x.reduce((a, b) => a + b, 0);
function norm(w, k, x, batch = false) {
  const mean = sum(x) / x.length,
    variance = sum(x.map((v) => (v - mean) ** 2)) / x.length;
  return x.map((v, i) =>
    f(
      ((v - (batch ? w[k + ".running_mean"][i] : mean)) /
        Math.sqrt((batch ? w[k + ".running_var"][i] : variance) + 1e-5)) *
        w[k + ".weight"][i] +
        w[k + ".bias"][i],
    ),
  );
}
function sparsemax(x) {
  let s = 0,
    t = 0;
  const sorted = x.slice().sort((a, b) => b - a);
  for (let i = 0; i < x.length; i++) {
    s += sorted[i];
    const tau = (s - 1) / (i + 1);
    if (sorted[i] <= tau) break;
    t = tau;
  }
  return x.map((a) => Math.max(0, a - t));
}
function tabnet(w, input) {
  const root = "tabnet.encoder.",
    bn = (k, x) => norm(w, root + k, x, true);
  function feat(name, x) {
    for (const [i, layer] of [
      "shared.glu_layers.0",
      "shared.glu_layers.1",
      "specifics.glu_layers.0",
      "specifics.glu_layers.1",
    ].entries()) {
      let k = name + "." + layer,
        y = bn(k + ".bn.bn", linear(w, root + k + ".fc", x));
      x = y.slice(0, 32).map((a, j) => {
        let z = a * sigmoid(y[32 + j]);
        return f(i ? (x[j] + z) * Math.SQRT1_2 : z);
      });
    }
    return x;
  }
  const x = bn("initial_bn", input);
  let att = feat("initial_splitter", x).slice(16),
    prior = x.map(() => 1),
    total = Array(16).fill(0);
  for (let i = 0; i < 3; i++) {
    const k = "att_transformers." + i;
    let mask = sparsemax(
      bn(k + ".bn.bn", linear(w, root + k + ".fc", att)).map(
        (v, j) => v * prior[j],
      ),
    );
    prior = prior.map((v, j) => v * (1.3 - mask[j]));
    let z = feat(
      "feat_transformers." + i,
      x.map((v, j) => v * mask[j]),
    );
    total = total.map((v, j) => v + Math.max(0, z[j]));
    att = z.slice(16);
  }
  let out = linear(w, "tabnet.final_mapping", total);
  return sigmoid(out[1] - out[0]);
}
function transformer(w, x) {
  let tokens = [
    w["cls_embedding.weight"],
    ...x.map((v, i) =>
      w["cont_embeddings.weight"][i].map((u, j) =>
        f(v * u + w["cont_embeddings.bias"][i][j]),
      ),
    ),
  ];
  for (let i = 0; i < 2; i++) {
    const b = "backbone.blocks." + i + ".",
      dense = (k, a) => linear(w, b + k, a);
    const t = i
      ? tokens.map((v) => norm(w, b + "attention_normalization", v))
      : tokens;
    const K = t.map((v) => dense("attention.W_k", v)),
      V = t.map((v) => dense("attention.W_v", v));
    tokens = (i ? t.slice(0, 1) : t).map((v, n) => {
      const q = dense("attention.W_q", v),
        context = [];
      for (let h = 0; h < 32; h += 8) {
        let scores = K.map((k) => {
          let s = 0;
          for (let j = h; j < h + 8; j++) s += q[j] * k[j];
          return s / Math.sqrt(8);
        });
        const peak = Math.max(...scores),
          weights = scores.map((a) => Math.exp(a - peak)),
          den = sum(weights);
        for (let j = h; j < h + 8; j++)
          context.push(
            dot(
              weights,
              V.map((a) => a[j]),
            ) / den,
          );
      }
      let z = dense("attention.W_out", context).map((a, j) =>
        f(a + tokens[n][j]),
      );
      let u = dense("ffn.linear1", norm(w, b + "ffn_normalization", z));
      return dense(
        "ffn.linear2",
        u.slice(0, 64).map((v, j) => v * Math.max(0, u[j + 64])),
      ).map((a, j) => f(a + z[j]));
    });
  }
  let y = norm(w, "backbone.output.normalization", tokens[0]).map((a) =>
    Math.max(0, a),
  );
  return sigmoid(linear(w, "backbone.output.linear", y)[0]);
}
function boost(w, x) {
  let y = f(Math.log(w.base / (1 - w.base)));
  for (const [l, r, idx, s] of w.trees) {
    let i = 0;
    while (l[i] >= 0) i = x[idx[i]] < f(s[i]) ? l[i] : r[i];
    y = f(y + f(s[i]));
  }
  return f(sigmoid(y));
}
export function features({
  kualitas: q,
  suhu_udara: a,
  suhu_proses: b,
  putaran: r,
  torsi: t,
  keausan: k,
}) {
  const v = (b - a) * 10,
    m = Math.floor(v),
    dt = (v - m === 0.5 ? m + (Math.abs(m) % 2) : Math.round(v)) / 10;
  return [
    a,
    b,
    r,
    t,
    k,
    dt,
    t * r * ((Math.PI * 2) / 60),
    t * k,
    r * k,
    ...[..."LMH"].map((c) => +(q === c)),
  ];
}
export function predict(w, report, data) {
  const x = features(data);
  if (
    !["L", "M", "H"].includes(data.kualitas) ||
    x.some((v) => !Number.isFinite(v)) ||
    x.slice(0, 5).some((v) => v < 0 || v > 1e6) ||
    Math.min(x[0], x[1]) <= 0
  )
    throw Error("Periksa kembali parameter mesin.");
  let nn = x.map((v, i) => f(i < 9 ? (v - w.mean[i]) / w.scale[i] : v));
  const scores = {
    "FT-Transformer": transformer(w.ft, nn),
    TabNet: tabnet(w.tab, nn),
    XGBoost: boost(w, x.map(f)),
  };
  const hasil = {},
    model_utama = report.model_utama;
  for (const [name, skor_gagal] of Object.entries(scores)) {
    if (!Number.isFinite(skor_gagal)) throw Error("Skor tidak valid.");
    const threshold = report.hasil_model[name].threshold,
      kelas = +(skor_gagal >= threshold);
    hasil[name] = {
      skor_gagal,
      threshold,
      kelas,
      label: kelas ? "Gagal" : "Normal",
    };
  }
  return { model_utama, hasil, keputusan: hasil[model_utama] };
}
