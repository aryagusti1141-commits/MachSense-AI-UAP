from pathlib import Path

import json
import mimetypes
import joblib
import numpy as np
import pandas as pd
import torch

from flask import Flask, request, jsonify
from xgboost import XGBClassifier
from pytorch_tabnet.tab_model import TabNetClassifier
from rtdl_revisiting_models import FTTransformer


# 1. Konfigurasi aplikasi Flask

mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("image/webp", ".webp")
app = Flask(__name__, static_url_path="")

app.config["MAX_CONTENT_LENGTH"] = 16384

torch.set_num_threads(2)

ROOT = Path(__file__).resolve().parent

MODELS = ROOT / "models"
REPORTS = ROOT / "reports"


# 2. Memuat metadata dan hasil evaluasi


def baca(path):

    return json.loads(path.read_text(encoding="utf-8"))


evaluasi = baca(REPORTS / "evaluasi_final.json")

utama = evaluasi["model_utama"]


meta = {
    "XGBoost": baca(MODELS / "xgboost_info.json"),
    "TabNet": baca(MODELS / "tabnet_info.json"),
    "FT-Transformer": baca(MODELS / "ft_info.json"),
}


# 3. Memuat model XGBoost

xgb = XGBClassifier()

xgb.load_model(MODELS / "xgboost.json")


# 4. Memuat model TabNet

tab = TabNetClassifier(device_name="cpu", verbose=0)

tab.load_model(str(MODELS / "tabnet_uap.zip"))


# 5. Memuat model FT-Transformer

ft = FTTransformer(**meta["FT-Transformer"]["parameter"])

ft.load_state_dict(
    torch.load(MODELS / "ft_transformer.pt", map_location="cpu", weights_only=True)
)

ft.eval()


# 6. Memuat preprocessing

pre = joblib.load(MODELS / "preproses_nn.joblib")

fitur = list(pre.feature_names_in_)


# Memastikan konfigurasi model konsisten

for nama, info in meta.items():
    if info["fitur"] != fitur:
        raise ValueError(f"Urutan fitur {nama} berbeda")

    if info["threshold"] != evaluasi["hasil_model"][nama]["threshold"]:
        raise ValueError(f"Threshold {nama} berbeda dari evaluasi")


print("=" * 45)
print("             MACHSENSE AI")
print("=" * 45)

print("XGBoost berhasil dimuat")
print("TabNet berhasil dimuat")
print("FT-Transformer berhasil dimuat")
print("Preprocessing berhasil dimuat")

print("Jumlah fitur :", len(fitur))
print("Model utama  :", utama)

print("=" * 45)


# 7. Validasi input dan feature engineering

angka = ["suhu_udara", "suhu_proses", "putaran", "torsi", "keausan"]


def buat_fitur(data):

    # Memastikan format data valid
    if not isinstance(data, dict):
        raise ValueError("Kirim data dalam format JSON")

    # Memeriksa kualitas produk
    tipe = data.get("kualitas")

    if tipe not in ("L", "M", "H"):
        raise ValueError("Kualitas harus L, M, atau H")

    x = {}

    # Memeriksa seluruh input numerik
    for k in angka:
        nilai = data.get(k)

        if type(nilai) not in (int, float) or not 0 <= nilai <= 1_000_000:
            raise ValueError(f"{k} harus angka antara 0 dan 1.000.000")

        x[k] = float(nilai)

    # Memeriksa suhu
    if min(x["suhu_udara"], x["suhu_proses"]) <= 0:
        raise ValueError("Suhu harus lebih dari 0 Kelvin")

    # Menghitung selisih suhu
    x["selisih_suhu"] = np.round(x["suhu_proses"] - x["suhu_udara"], 1)

    # Menghitung daya mesin
    x["daya"] = x["torsi"] * x["putaran"] * (2 * np.pi / 60)

    # Menghitung beban keausan
    x["beban_keausan"] = x["torsi"] * x["keausan"]

    # Menghitung interaksi putaran
    x["interaksi_putaran"] = x["putaran"] * x["keausan"]

    # One-Hot Encoding kualitas produk
    for k in "LMH":
        x[f"kualitas_{k}"] = int(tipe == k)

    # Memastikan hasil perhitungan valid
    if max(x.values()) > np.finfo("float32").max.item():
        raise ValueError("Nilai fitur terlalu besar")

    # Menyesuaikan urutan fitur dengan data training
    return pd.DataFrame([x])[fitur]


# 8. Fungsi prediksi ketiga model


@torch.inference_mode()
def skor_model(x):

    # Standardisasi input neural network
    nn = pre.transform(x).astype("float32")

    # Menghitung skor kegagalan mesin
    return {
        "XGBoost": xgb.predict_proba(x)[:, 1],
        "TabNet": tab.predict_proba(nn)[:, 1],
        "FT-Transformer": ft(torch.from_numpy(nn), None).sigmoid().numpy().ravel(),
    }



def prediksi(x):
    skor = {nama: nilai[0] for nama, nilai in skor_model(x).items()}
    hasil = {}

    # Klasifikasi berdasarkan threshold setiap model
    for nama, nilai in skor.items():
        if not np.isfinite(nilai):
            raise ValueError("Skor model tidak valid")
        batas = meta[nama]["threshold"]

        gagal = int(float(nilai) >= batas)

        hasil[nama] = {
            "skor_gagal": float(nilai),
            "threshold": batas,
            "kelas": gagal,
            "label": "Gagal" if gagal else "Normal",
        }

    return hasil


# 9. Halaman utama dashboard


@app.get("/")
def dashboard():

    return app.send_static_file("index.html")


# API status aplikasi


@app.get("/api/status")
def status():

    return jsonify(status="siap", model_utama=utama, model=list(meta))


# 10. API hasil evaluasi model


@app.get("/api/evaluasi")
def hasil_evaluasi():

    return jsonify(evaluasi)


# 11. API prediksi kondisi mesin


@app.post("/api/prediksi")
def api_prediksi():

    try:
        data = request.get_json(silent=True)

        x = buat_fitur(data)

    except ValueError as e:
        return jsonify(error=str(e)), 400

    try:
        hasil = prediksi(x)
    except ValueError as e:
        return jsonify(error=str(e)), 400

    return jsonify(model_utama=utama, keputusan=hasil[utama], hasil=hasil)


# 12. Skor kombinasi untuk penjelasan enam input (maksimum 2 pangkat 6)


@app.post("/api/skor-batch")
def api_skor_batch():
    sampel = request.get_json(silent=True)
    if not isinstance(sampel, list) or not 1 <= len(sampel) <= 64:
        return jsonify(error="Kirim daftar berisi 1 hingga 64 sampel."), 400

    try:
        x = pd.concat([buat_fitur(d) for d in sampel], ignore_index=True)
        hasil = skor_model(x)
        if not all(np.isfinite(s).all() for s in hasil.values()):
            raise ValueError("Skor model tidak valid")
    except ValueError as e:
        return jsonify(error=str(e)), 400

    return jsonify([
        {nama: float(s[i]) for nama, s in hasil.items()}
        for i in range(len(sampel))
    ])


# 13. Menjalankan aplikasi Flask

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
