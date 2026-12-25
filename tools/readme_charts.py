"""Buat tiga visual README dari berkas proyek, tanpa memanggil layanan luar."""
from pathlib import Path
import json
import pandas as pd
import matplotlib as mpl
mpl.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Rectangle

ROOT = Path(__file__).resolve().parents[1]
out = ROOT / "reports" / "readme"
out.mkdir(exist_ok=True)
raw = pd.read_csv(ROOT / "data/ai4i2020.csv").set_index("UDI")
ref = pd.read_csv(ROOT / "reports/prediksi_uji.csv").set_index("UDI")
ev = json.loads((ROOT / "reports/evaluasi_final.json").read_text(encoding="utf8"))
name = ev["model_utama"]
m = ev["hasil_model"][name]
(tn, fp), (fn, tp) = m["confusion_matrix"]
navy, ink, muted = "#0c2439", "#122e45", "#466075"
mint, orange, teal = "#52e4c0", "#ffb38c", "#007364"
pale, line = "#ebf5f5", "#d4e2e9"
mpl.rcParams["font.family"] = "DejaVu Sans"

def num(n):
    return f"{n:,}".replace(",", ".")

def dec(x, k=2):
    return f"{x:.{k}f}".replace(".", ",")

def pct(n):
    return dec(100 * n) + "%"

def canvas(height, bg):
    global fig, ax
    fig = plt.figure(figsize=(12, height / 100), facecolor=bg)
    ax = fig.add_axes([0, 0, 1, 1], xlim=(0,1200), ylim=(height,0))
    ax.axis("off")

def label(x,y,text,size=12,color=ink,bold=False,align="left"):
    ax.text(x,y,text,fontsize=size,color=color,ha=align,va="center",
            weight="bold" if bold else "normal")

def rect(x,y,w,h,col):
    ax.add_patch(Rectangle((x,y),w,h,fc=col,ec="none"))

def save(key):
    fig.savefig(out / (key+".png"), dpi=160, facecolor=fig.get_facecolor())
    plt.close(fig)

canvas(346,navy)
label(40,39,"MACHSENSE AI     /     DATA UJI",11,mint,True)
label(1160,39,f"{name}    •    {num(ev['jumlah_testing'])} pengamatan",12,"#dbe9f1",True,"right")
rect(40,70,1120,1,"#365164")
label(40,126,f"{tp} dari {tp+fn} kegagalan",26,"white",True)
label(40,176,"berhasil terdeteksi",26,"white",True)
label(40,239,f"Model mengeluarkan {tp+fp} peringatan.",14,"#e3f3fe")
label(40,275,f"Sebanyak {fp} di antaranya adalah alarm palsu.",14,"#e3f3fe")
# Satu tanda per kasus gagal, dikelompokkan berdasarkan hasil.
for i in range(tp + fn):
    x, y = 666 + (i % 13)*39.5, 116 + (i//13)*42
    ax.add_patch(Circle((x,y),12,fc=mint if i<tp else navy,ec=mint if i<tp else orange,lw=2))
for j,(count,caption,col) in enumerate([(tp,"terdeteksi",mint),(fn,"terlewat",orange)]):
    x = 666+j*250
    ax.add_patch(Circle((x,260),8,fc=mint if j==0 else navy,ec=col,lw=2))
    label(x+19,260,f"{count} {caption}",13,col,True)
label(654,303,"Satu lingkaran mewakili satu kasus gagal.",11,"#c2d5e2")
save("deteksi")

canvas(388,"#f6fafb")
label(38,37,"AI4I 2020     /     DATA ASLI",11,teal,True)
label(38,87,f"{num(len(raw))} pengamatan sebelum augmentasi",22,ink,True)
failed = int(raw["Machine failure"].sum())
label(38,134,f"{num(len(raw)-failed)} normal  •  {failed} gagal  •  {pct(failed/len(raw))} dari seluruh data berlabel gagal",13,muted)
for x,lab in [(38,"Kualitas produk"),(305,"Jumlah pengamatan"),(748,"Normal"),(891,"Gagal"),(1036,"Persen gagal")]:
    label(x,192,lab,11,muted,True)
rect(38,212,1124,1,line)
for i,(key,nm) in enumerate(zip("LMH",["Rendah", "Sedang", "Tinggi"])):
    g=raw.loc[raw.Type==key,"Machine failure"]
    n, f = len(g), int(g.sum())
    y = 244+51*i
    label(38,y,f"{key}   ·   {nm}",13,ink,True)
    rect(305,y-8,320,16,"#dee9ee")
    rect(305,y-8,n/len(raw)*320,16,teal)
    label(706,y,num(n),12,ink,True,"right")
    label(809,y,num(n-f),12,ink,False,"right")
    label(944,y,num(f),12,ink,False,"right")
    label(1158,y,pct(f/n),13,teal,True,"right")
save("data-asli")

canvas(414,"#f6fafb")
label(36,35,"EMPAT CONTOH DATA UJI     /     "+name.upper(),11,teal,True)
label(36,83,"Apa yang terjadi ketika model keliru?",22,ink,True)
label(36,126,"Model memilih Gagal jika skor mencapai ambang "+dec(m["threshold"],6)+" atau lebih.",13,muted)
cols = [36,117,195,298,412,515,616,745,865,1026]
rect(20,161,1160,47,navy)
for x,title in zip(cols,["UDI","Tipe","Udara","Proses","Putaran","Torsi","Keausan","Skor","Aktual","Prediksi"]):
    label(x,185,title,11,"white",True)
for i,uid in enumerate([8001,8027,8011,8112]):
    row, r=raw.loc[uid],ref.loc[uid]
    s = r["skor_"+name]
    truth = int(row["Machine failure"])
    pred = int(r["pred_"+name])
    assert pred==int(s>=m["threshold"]) and truth==r.gagal
    y = 231 + i*44
    cols_data = [str(uid), row["Type"], dec(row.iloc[2],1),dec(row.iloc[3],1),
                 str(int(row.iloc[4])),dec(row.iloc[5],1),str(int(row.iloc[6])),
                 dec(s,6),["Normal","Gagal"][truth],["Normal","Gagal"][pred]]
    rect(20,y-22,1160,43,("white" if i%2==0 else pale))
    for j,(x,txt) in enumerate(zip(cols,cols_data)):
        label(x,y,txt,11,(teal if pred==truth else "#ab421b") if j==9 else ink,j in (0,9))
label(36,392,"Satuan     Suhu udara dan proses dalam K    /    Putaran dalam rpm    /    Torsi dalam N·m    /    Keausan dalam menit",10,muted)
save("contoh-uji")
