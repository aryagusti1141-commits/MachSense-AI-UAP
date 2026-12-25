from pathlib import Path
import json
import pandas as pd

root = Path(__file__).resolve().parents[1]
d = pd.read_csv(root / "data/dataset_uap.csv")
train = d[d.bagian == "latih"]
stats = {"splits": {}, "ranges": {}, "examples": []}
for split in ["latih", "validasi", "uji"]:
    g = d[d.bagian == split]
    stats["splits"][split] = [
        len(g) - int(g.augmentasi.sum()),
        int(g.augmentasi.sum()),
        len(g),
        int(g.gagal.sum()),
    ]
for n in d.columns[4:13]:
    stats["ranges"][n] = [float(train[n].min()), float(train[n].max())]
for row in d[d.UDI.isin([8001, 8027]) & (d.bagian == "uji")].to_dict("records"):
    stats["examples"].append(
        {
            **{k: row[k] for k in d.columns[4:9]},
            "kualitas": next(c for c in "LMH" if row["kualitas_" + c]),
        }
    )
(root / "static/stats.json").write_text(json.dumps(stats, indent=2))
