"""Uji integrasi Flask dan kecocokan ekspor web. Jalankan dari root proyek."""

import os, sys, tempfile, subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[1]
os.chdir(root)
sys.path.insert(0, str(root))
from backend import (
    app,
    buat_fitur,
    angka,
    fitur,
    meta,
    pre,
    xgb,
    tab,
    ft,
    torch,
    pd,
    np,
    json,
    evaluasi,
)
from sklearn.metrics import confusion_matrix, average_precision_score

df = pd.read_csv("data/dataset_uap.csv")
d = df.query("bagian=='uji'")
ref = pd.read_csv("reports/prediksi_uji.csv").set_index("UDI").loc[d.UDI]


def sample(r):
    return {
        **{k: r[k] for k in angka},
        "kualitas": next(c for c in "LMH" if r["kualitas_" + c]),
    }


samples = [sample(r) for r in d.to_dict("records")]
X = pd.concat([buat_fitur(r) for r in samples], ignore_index=True)
np.testing.assert_allclose(X, d[fitur], atol=1e-9)
nn = pre.transform(X).astype("float32")
with torch.inference_mode():
    for n, s in zip(
        meta,
        [
            xgb.predict_proba(X)[:, 1],
            tab.predict_proba(nn)[:, 1],
            ft(torch.from_numpy(nn), None).sigmoid().numpy().ravel(),
        ],
    ):
        delta = abs(s - ref["skor_" + n].values)
        assert delta.max() < 1e-5 and np.array_equal(
            s >= meta[n]["threshold"], ref["pred_" + n]
        )
        assert (
            confusion_matrix(d.gagal, s >= meta[n]["threshold"]).tolist()
            == evaluasi["hasil_model"][n]["confusion_matrix"]
        )
        print(
            n,
            delta.max(),
            (delta > 0.00001).sum(),
            ((s >= meta[n]["threshold"]) != ref["pred_" + n]).sum(),
            confusion_matrix(d.gagal, s >= meta[n]["threshold"]),
            average_precision_score(d.gagal, s),
        )
with app.test_client() as c:
    for endpoint in ("/", "/api/status", "/api/evaluasi"):
        assert c.get(endpoint).status_code == 200
    for i in (0, 26):
        j = c.post("/api/prediksi", json=samples[i]).json
        for name, r in j["hasil"].items():
            assert (
                abs(r["skor_gagal"] - ref["skor_" + name].iloc[i]) < 1e-5
                and r["kelas"] == ref["pred_" + name].iloc[i]
            )
        print(i, j)
    for k, v in [
        ("torsi", -1),
        ("kualitas", "Z"),
        ("keausan", None),
        ("suhu_udara", 0),
        ("putaran", False),
    ]:
        assert c.post("/api/prediksi", json={**samples[0], k: v}).status_code == 400
    for path in [
        "images/motor.webp",
        "css/dashboard.css",
        "js/app.mjs",
        "js/motor.mjs",
        "js/inference.mjs",
        "stats.json",
        "vendor/three.module.min.js",
        "images/logo.svg",
    ]:
        res = c.get("/" + path)
        assert res.status_code == 200
        if path.endswith(".js") or path.endswith(".mjs"):
            assert "javascript" in res.mimetype
    for payload in [
        {},
        [],
        {"kualitas": "L"},
        dict(samples[0], putaran=1e20),
        dict(samples[0], torsi="10"),
    ]:
        assert c.post("/api/prediksi", json=payload).status_code == 400
    assert (
        c.post(
            "/api/prediksi", data="x" * 18000, content_type="application/json"
        ).status_code
        == 413
    )
    assert c.get("/api/prediksi").status_code in (405, 404)
    for path in ["models/tabnet_uap.zip", "data/dataset_uap.csv", "backend.py"]:
        assert c.get("/" + path).status_code == 404
print("Flask OK")
if len(sys.argv) > 1:
    with tempfile.TemporaryDirectory() as temp:
        p = Path(temp)
        (p / "in.json").write_text(json.dumps(samples))
        (p / "ref.json").write_text(ref.to_json(orient="records"))
        subprocess.run(
            ["node", "tests/web.mjs", sys.argv[1], p / "in.json", p / "ref.json"],
            check=True,
        )
