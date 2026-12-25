from pathlib import Path
import sys, os, json

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
os.chdir(root)
from backend import pre, tab, ft, evaluasi

sc = pre.named_transformers_["angka"]


def weights(mod):
    return {k: v.tolist() for k, v in mod.state_dict().items() if "tracked" not in k}


xgb = json.loads(Path("models/xgboost.json").read_text())["learner"]
d = {
    "mean": sc.mean_.tolist(),
    "scale": sc.scale_.tolist(),
    "ft": weights(ft),
    "tab": weights(tab.network),
    "base": float(xgb["learner_model_param"]["base_score"].strip("[]")),
    "trees": [
        [
            t[k]
            for k in [
                "left_children",
                "right_children",
                "split_indices",
                "split_conditions",
            ]
        ]
        for t in xgb["gradient_booster"]["model"]["trees"]
    ],
}
import shutil

out = Path(sys.argv[1] if len(sys.argv) > 1 else "dist").resolve()
if out == root or root / "static" in [out, *out.parents]:
    raise ValueError("Pilih direktori keluaran terpisah")
shutil.copytree(root / "static", out, dirs_exist_ok=True)
html = out / "index.html"
html.write_text(
    html.read_text(encoding="utf-8").replace('content="flask"', 'content="web"'),
    encoding="utf-8",
)
(out / "weights.json").write_text(json.dumps(d, separators=(",", ":")))
(out / "evaluation.json").write_text(json.dumps(evaluasi))
print("Ekspor selesai", out)
