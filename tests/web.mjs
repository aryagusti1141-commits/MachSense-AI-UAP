import fs from "node:fs";
import { predict } from "../static/js/inference.mjs";
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const [w, inputs, refs] = process.argv.slice(2).map(read),
  report = read("reports/evaluasi_final.json");
let max = {},
  errors = 0;
if (inputs.length !== 2000 || refs.length !== 2000)
  throw Error("Data uji tidak lengkap");
for (const [i, d] of inputs.entries()) {
  let out = predict(w, report, d);
  for (const [n, v] of Object.entries(out.hasil)) {
    max[n] = Math.max(
      max[n] || 0,
      Math.abs(v.skor_gagal - refs[i]["skor_" + n]),
    );
    errors += Number(v.kelas !== refs[i]["pred_" + n]);
  }
}
console.log({ max, errors });
if (errors || Math.max(...Object.values(max)) > 0.0001) process.exitCode = 1;
