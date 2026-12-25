"""Jalankan dari folder proyek dengan python tests/test_xai.py."""
import sys
from pathlib import Path
from itertools import product

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend import app, buat_fitur, prediksi, angka, pd, ROOT

df = pd.read_csv(ROOT / "data/dataset_uap.csv").query("not augmentasi").set_index("UDI", verify_integrity=True)
base = df.loc[2634]
assert base.bagian == "latih" and not base.augmentasi and not base.gagal

def row(id):
    data = df.loc[id]
    q = next(c for c in "LMH" if data["kualitas_" + c])
    return {"kualitas": q, **{k: float(data[k]) for k in angka}}

api = "/api/skor-batch"
ref = row(2634)
max_error = 0
with app.test_client() as c:
    assert c.get("/js/xai.mjs").status_code == 200
    for bad in [[], {}, [ref]*65, [ref, None], [dict(ref, torsi=-1)]]:
        assert c.post(api, json=bad).status_code == 400
    for id in [8001, 8027, 9394, 9665, 8927, 8605, 8115, 9904]:
        d = row(id)
        samples = [dict(zip(ref, values)) for values in product(*zip(ref.values(),d.values()))]
        response = c.post(api, json=samples)
        assert response.status_code == 200 and len(response.json) == 64
        for x, scores in zip(samples, response.json):
            single = prediksi(buat_fitur(x))
            for n, y in single.items():
                max_error = max(max_error, abs(scores[n] - y["skor_gagal"]))
assert max_error < 1e-4
print("512 kombinasi x 3 model, selisih maksimum",max_error)
