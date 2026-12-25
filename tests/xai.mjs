import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { analyze, contributions, reference, combinations } from "../static/js/xai.mjs";
import { predict } from "../static/js/inference.mjs";
const parse=p=>JSON.parse(readFileSync(p,"utf8"));
const w=parse(process.argv[2]),r=parse("reports/evaluasi_final.json");
const score=d=>predict(w,r,d);
const batch=inputs=>inputs.map(d=>Object.fromEntries(Object.entries(score(d).hasil).map(([n,m])=>[n,m.skor_gagal])));
const linear = contributions(Array.from({length:64}, (_,m)=> m));
linear.forEach((v,i)=>assert(Math.abs(v-(1<<i))<1e-12));
const pair=contributions(Array.from({length:64}, (_,m)=>Number((m&3)===3)));
pair.forEach((v,i)=>assert(Math.abs(v-(i<2?0.5:0))<1e-12));
const testCases=JSON.parse(readFileSync("static/js/app.mjs","utf8").split("const testCases = ")[1].split("];")[0]+"]");
const a={kualitas:"L",suhu_udara:300,suhu_proses:310,putaran:1400,torsi:50,keausan:219};
const samples=[reference,...testCases.map(c=>c.input),a,{...a,keausan:221},{...a,putaran:3000}, {...a,torsi:0}];
let seed=511, random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
for(let i=0;i<100;i++){
  const udara=295+random()*9;
  samples.push({kualitas:"LMH"[i%3],suhu_udara:udara,suhu_proses:udara+7+random()*5,putaran:Math.round(1170+random()*1200),torsi:10+random()*60,keausan:Math.round(random()*250)});
}
let max=0;
for (const [j,d] of samples.entries()){
  const o=score(d), parts=await analyze(d,o,batch);
  assert.deepEqual(combinations(d)[0],reference);
  assert.deepEqual(combinations(d)[63],d);
  for(const [n,{base,ranked}] of Object.entries(parts)){
    const err=Math.abs(base+ranked.reduce((s,x)=>s+x.effect,0)-o.hasil[n].skor_gagal);
    assert(err<1e-12); max=Math.max(err,max);
    for(const {i,effect} of ranked){
      const k=Object.keys(reference)[i];
      if(reference[k]===d[k]) assert.equal(effect,0);
    }
    if(j<12 && n===r.model_utama) console.log(j,o.keputusan.skor_gagal.toFixed(6),o.keputusan.label,Object.keys(reference)[ranked[0].i],ranked[0].effect.toFixed(6));
  }
}
console.log("OK", samples.length,"x 3, max error",max);
