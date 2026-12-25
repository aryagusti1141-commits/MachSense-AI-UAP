import {features} from "./inference.mjs";

// UDI 2634, latih asli, normal. Tipe terbanyak dan jarak terkecil
// ke median lima pengukuran setelah dibagi simpangan baku masing-masing.
export const reference = Object.freeze({
  kualitas: "L", suhu_udara: 300.1, suhu_proses: 309.8,
  putaran: 1532, torsi: 39.8, keausan: 115,
});
const fields = Object.keys(reference);
const labels = ["Kualitas produk","Suhu udara","Suhu proses","Putaran","Torsi","Keausan"];
const units = ["","K","K","rpm","N·m","menit"];
const keys = [...fields.slice(1), "selisih_suhu", "daya", "beban_keausan", "interaksi_putaran"];
const number = n => n.toLocaleString("id-ID", {maximumFractionDigits: 8});
const value = (i, v) => i ? number(v) + " " + units[i] : v;
const score = n => n.toFixed(6).replace(".", ",");
const sign = n => n === 0 ? "0" : (n < 0 ? "−" : "+") +
  (Math.abs(n) < 0.0000005 ? Math.abs(n).toExponential(2).replace(".", ",") : score(Math.abs(n)));
const outside = (d, ranges) => features(d).slice(0,9).some((v,i) => {
  const [min,max] = ranges[keys[i]];
  return v < min || v > max;
});

// Satu bit per masukan asli. Fitur turunan dihitung kembali oleh prediktor.
export function combinations(data) {
  return Array.from({length:64}, (_,mask) => Object.fromEntries(
    fields.map((k,i) => [k, mask & (1 << i) ? data[k] : reference[k]])
  ));
}

// Shapley dengan satu acuan tetap, tanpa sampling. Bobot untuk himpunan
// berukuran s adalah 1 / (6 * C(5,s)).
export function contributions(scores) {
  if (scores.length !== 64 || !scores.every(Number.isFinite)) throw Error("Skor tidak lengkap");
  return fields.map((_, i) => {
    const bit = 1 << i;
    let sum = 0;
    for (let m = 0; m < 64; m++) {
      if (m & bit) continue;
      let size = 0;
      for (let b=m; b; b &= b-1) size++;
      sum += (scores[m | bit] - scores[m]) / (6 * [1,5,10,10,5,1][size]);
    }
    return sum;
  });
}

export async function analyze(data, result, batch) {
  const rows = combinations(data);
  // Satukan duplikat ketika sebagian atau semua nilai sama dengan acuan.
  const unique = new Map(rows.map(d => [JSON.stringify(d), d]));
  const inputs = Array.from(unique.values());
  const raw = await batch(inputs);
  const table = new Map([...unique.keys()].map((k,j) => [k,raw[j]]));
  return Object.fromEntries(Object.entries(result.hasil).map(([name, model]) => {
    const all = rows.map(d => table.get(JSON.stringify(d))[name]);
    if (Math.abs(all[63] - model.skor_gagal) > 0.0001) throw Error("Skor berbeda");
    // Gunakan hasil inferensi tunggal untuk semua baris yang identik dengan input.
    const scores = rows.map((d,m) => fields.every(k => d[k] === data[k]) ? model.skor_gagal : all[m]);
    const phi = contributions(scores);
    const ranked = phi.map((effect,i) => ({i,effect})).sort((a,b) => Math.abs(b.effect)-Math.abs(a.effect));
    return [name,{base:scores[0],ranked}];
  }));
}

function insight({i,effect},data) {
  if (!effect) return "Semua kontribusi bernilai nol untuk perbandingan ini.";
  const k=fields[i];
  return `<b>${labels[i]}</b> paling berpengaruh dibanding acuan. Perbedaan dari ${value(i,reference[k])} ke ${value(i,data[k])} ikut ${effect>0?"menaikkan":"menurunkan"} skor gagal sebesar <b>${sign(effect).slice(1)}</b>.`;
}

function guidance(data, ranges) {
  if(outside(data,ranges)) return "Ada nilai di luar rentang latih. Periksa satuan dan angka masukan sebelum menafsirkan skor.";
  const [,,rpm,,,delta,power,load]=features(data);
  const cap = {L:11000,M:12000,H:13000}[data.kualitas];
  const hints = [];
  function check(label, current, limit, unit, above) {
    const gap = above ? limit-current : current-limit;
    if(gap > limit*0.05) return;
    const position = gap === 0 ? "tepat pada" : current > limit ? "di atas" : "di bawah";
    const distance = gap === 0 ? "" : " Selisihnya " + number(Math.abs(gap)) + unit + ".";
    hints.push(`${label} ${number(current)}${unit} berada ${position} batas ${number(limit)}${unit}.${distance}`);
  }
  check("Beban alat", load, cap, "", true);
  check("Daya", power, 3500, " W", false);
  check("Daya", power, 9000, " W", true);
  if(delta <= 8.6*1.05 && rpm <= 1380*1.05)
    hints.push(`Selisih suhu ${number(delta)} K dan putaran ${number(rpm)} rpm. Bandingkan keduanya dengan batas 8,6 K dan 1.380 rpm.`);
  return hints.length ? hints.join(" ") + " Coba ubah satu nilai untuk melihat respons model." :
    "Tidak ada indikator yang mendekati atau melewati batas ketiga pemeriksaan. Coba ubah parameter teratas untuk melihat respons model.";
}

function simulationReason(name, before, after) {
  const delta = after.skor_gagal - before.skor_gagal;
  const change = delta === 0 ? "tidak berubah" : Math.abs(delta) < 0.0000005 ? "hampir tidak berubah" :
    (delta > 0 ? "naik " : "turun ") + score(Math.abs(delta));
  const reason = before.kelas === after.kelas
    ? (after.kelas ? "skor masih mencapai atau melewati ambang" : "skor masih di bawah ambang")
    : (after.kelas ? "skor kini mencapai atau melewati ambang" : "skor kini di bawah ambang");
  const decision = before.kelas === after.kelas ? "tetap " : "berubah menjadi ";
  return `Skor ${name} ${change}. Hasil ${decision}<b>${after.label}</b> karena ${reason} ${score(after.threshold)}.`;
}

export async function mountExplanation({panel,summary,data,result,batch,run,ranges,names,active,valid}) {
  panel.hidden=false;
  panel.innerHTML='<p role="status">Membandingkan enam parameter dengan data acuan…</p>';
  try {
    const analysis=await analyze(data,result,batch);
    if (!active()) return;
    const main=result.model_utama;
    summary.innerHTML=insight(analysis[main].ranked[0],data);
    panel.innerHTML=`
      <div class="x-head"><h2 id="x-title">Pengaruh tiap parameter</h2>
        <div class="x-tabs" role="group" aria-label="Model yang dijelaskan">
          ${names.map(n=>`<button type="button" aria-pressed="${n===main}">${n}</button>`).join("")}
        </div>
      </div>
      <div class="x-columns">
        <div><div id="x-chart" aria-live="polite"></div>
        <details class="case-details"><summary>Dari mana angka pengaruh berasal?</summary>
          <p>Acuannya satu contoh normal dari data latih asli, UDI 2634. Tipe L paling sering muncul dan kelima angkanya dekat dengan nilai tengah data normal. Kolom kiri menunjukkan nilai acuan → masukanmu.</p>
          <p>Metode Shapley membandingkan semua 64 kombinasi nilai acuan dan masukanmu. Setiap kombinasi membentuk ulang 12 fitur. Pengaruh gabungan dibagi di antara parameter yang terlibat. Sebagian kombinasi mungkin jarang ditemui.</p>
          <p>Skor acuan ditambah enam kontribusi menghasilkan skor prediksi sebelum pembulatan. Acuan lain bisa memberi kontribusi berbeda. Hasil ini menjelaskan skor model. Penyebab kerusakan dan peluang gagal yang sebenarnya belum bisa dipastikan.</p>
        </details></div>
        <div class="x-what">
          <h3>Bagaimana jika satu nilai berubah?</h3>
          <p>Lima parameter lain tetap. Simulasi tidak mengubah prediksi atau riwayatmu.</p>
          <form id="x-form">
            <div class="x-controls"><label>Parameter<select id="x-key">${labels.map((l,i)=>`<option value="${i}">${l}</option>`).join("")}</select></label>
            <label id="x-value"></label></div>
            <div class="x-actions"><button class="btn primary">Coba simulasi</button><button type="button" class="link" id="x-reset">Atur ulang</button></div>
          </form>
          <div id="x-out" role="status"></div>
          <div class="x-hint"><b>Yang perlu diperhatikan pada input awal</b><p>${guidance(data,ranges)}</p>
          <small>Penanda “mendekati” memakai jarak hingga 5% dari batas aturan AI4I. Ini hanya panduan untuk membaca data sintetis.</small></div>
        </div>
      </div>`;
    const el = s=>panel.querySelector(s);
    const tabs = [...panel.querySelectorAll(".x-tabs button")];
    function render(name) {
      const {ranked,base}=analysis[name], model=result.hasil[name];
      const peak=Math.abs(ranked[0].effect);
      tabs.forEach(b=>b.setAttribute("aria-pressed",String(b.textContent===name)));
      el("#x-chart").innerHTML=`
        <p class="x-intro">${insight(ranked[0],data)}</p>
        <div class="x-stats"><span>Acuan<b>${score(base)}</b></span><span>Perubahan<b>${sign(model.skor_gagal-base)}</b></span><span>Skor ${model.label}<b>${score(model.skor_gagal)}</b></span></div>
        <div class="x-scale"><span>− Menurunkan skor</span><span>+ Menaikkan skor</span></div>
        ${ranked.map(({i,effect})=>{
          const k=fields[i],width=peak?Math.abs(effect)/peak*50:0;
          return `<div class="x-line ${effect>0?"up":effect<0?"down":""}">
            <div><b>${labels[i]}</b><small>${value(i,reference[k])} → ${value(i,data[k])}</small></div>
            <div class="x-track" aria-hidden="true"><i style="width:${width}%"></i></div>
            <strong>${sign(effect)}</strong>
          </div>`;
        }).join("")}
        <p class="x-caption">Panjang batang relatif terhadap pengaruh terbesar pada ${name}. Garis tengah berarti nol.</p>`;
    }
    tabs.forEach(b=>b.onclick=()=>render(b.textContent));
    render(main);
    const key=el("#x-key"),form=el("#x-form"),out=el("#x-out");
    let version=0;
    function invalidate(){ version++; out.replaceChildren(); }
    function edit() {
      invalidate();
      const i=Number(key.value), k=fields[i];
      el("#x-value").innerHTML=i ? `Nilai baru (${units[i]})<input id="x-new" required inputmode="decimal" autocomplete="off" value="${reference[k]}">` :
        'Kualitas baru<select id="x-new"><option>L</option><option>M</option><option>H</option></select>';
      if(!i && data.kualitas==="L") el("#x-new").value="M";
      el("#x-new").oninput=invalidate;
      out.textContent="Nilai awal " + value(i,data[k]) + ".";
    }
    key.onchange=edit;
    el("#x-reset").onclick=()=>{key.value=String(analysis[main].ranked[0].i);edit();};
    el("#x-reset").onclick();
    form.onsubmit=async e=>{
      e.preventDefault();
      const ticket=++version, i=Number(key.value), k=fields[i], raw=el("#x-new").value.trim();
      const v=i ? (/^\d+(?:[.,]\d+)?$/.test(raw)?Number(raw.replace(",", ".")):NaN) : raw;
      if(i ? !valid(k,v) : !["L","M","H"].includes(v)) {
        out.textContent="Periksa nilai baru. Suhu harus positif, nilai lain minimal nol. Maksimum 1.000.000.";return;
      }
      if(v===data[k]) {out.textContent="Nilainya sama dengan input awal. Coba nilai yang berbeda.";return;}
      const next={...data,[k]:v};
      out.textContent="Menjalankan tiga model…";
      try{
        const changed=await run(next);
        if(!active() || ticket!==version) return;
        out.innerHTML=`<p><b>${labels[i]}</b> ${value(i,data[k])} → ${value(i,v)}</p>
          <p>${simulationReason(main,result.hasil[main],changed.hasil[main])}</p>
          ${names.map(n=>{
            const a=result.hasil[n],b=changed.hasil[n];
            return `<div class="x-compare"><b>${n}</b><span>${a.label} → ${b.label}</span><small>${score(a.skor_gagal)} → ${score(b.skor_gagal)} · Ambang ${score(b.threshold)}</small></div>`;
          }).join("")}
          ${outside(next,ranges)?'<p class="warning">Simulasi di luar rentang latih. Hasil bisa kurang andal.</p>':""}`;
      }catch{ if(ticket===version && active()) out.textContent="Simulasi gagal. Coba ulangi."; }
    };
  } catch (err) {
    if(active()) {
      panel.innerHTML='<p class="warning">Pengaruh parameter belum dapat dihitung. Periksa versi backend dan jalankan ulang prediksi.</p>';
      summary.textContent="Analisis pengaruh belum tersedia.";
      console.error(err);
    }
  }
}
