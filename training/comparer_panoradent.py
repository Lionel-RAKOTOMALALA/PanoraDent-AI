"""Comparaison anomalies-v1 / anomalies-panoradent / anomalies-combine, sur
la VALIDATION seulement (le test ne sert qu'une fois, à la variante retenue).

Même script, mêmes images, même calcul pour tous (ultralytics `ap_per_class`,
IoU 0,50) ; les classes de chaque modèle sont ramenées à celles du jeu évalué :

- anomalies-v1 : deep_caries comptée comme caries, `tooth` ignorée ;
- anomalies-panoradent : ses 4 classes propres ignorées sur les jeux à 3 classes.

Jeux évalués (validation) :

- `combine-dentex` : part DENTEX (Turquie), dent atteinte encadrée ;
- `combine-panoradent` : part PanoraDent (Bangladesh), même convention (A1) ;
- `panoradent` : PanoraDent, boîtes d'origine (lésion), 7 classes.

L'écart entre les deux premiers mesure le décalage de domaine. Un modèle
entraîné sur une convention de boîte est pénalisé sur l'autre à IoU 0,50 :
c'est pourquoi s'y ajoutent la sensibilité et la spécificité PAR CLICHÉ
(« ce cliché présente-t-il une carie ? »), qui n'en dépendent pas.

    python training/comparer_panoradent.py --out runs/comparaison_panoradent.md
"""
import argparse
import json
from pathlib import Path

import numpy as np
import torch

import config  # noqa: F401  (pont numpy avant ultralytics)
from ultralytics import YOLO
from ultralytics.utils.metrics import ap_per_class, box_iou

MODELES = {
    "anomalies-v1": "runs/anomalies-v1/weights/best.pt",
    "anomalies-panoradent": "runs/anomalies-panoradent/weights/best.pt",
    "anomalies-combine": "runs/anomalies-combine/weights/best.pt",
}
JEUX = ("combine-dentex", "combine-panoradent", "panoradent")
#: Noms de classes d'un modèle → classe du jeu évalué.
SYNONYMES = {"deep_caries": "caries"}
#: Seuils d'IoU du mAP@0,50:0,95 (le premier donne le mAP@0,50).
SEUILS_IOU = np.linspace(0.5, 0.95, 10)


def run_termine(poids: Path) -> bool:
    """Un entraînement en cours a déjà un best.pt : on ne le compare pas."""
    run = poids.parent.parent / "run.json"
    return run.exists() and "fin_utc" in json.loads(run.read_text(encoding="utf-8"))


def noms_du_jeu(data_yaml: Path) -> list[str]:
    ligne = next(l for l in data_yaml.read_text(encoding="utf-8").splitlines() if l.startswith("names:"))
    return json.loads(ligne.split(":", 1)[1])


def verite(fichier: Path, w: int, h: int) -> np.ndarray:
    out = []
    for l in fichier.read_text(encoding="utf-8").splitlines() if fichier.exists() else []:
        if l.strip():
            c, cx, cy, bw, bh = map(float, l.split())
            out.append([c, (cx - bw / 2) * w, (cy - bh / 2) * h, (cx + bw / 2) * w, (cy + bh / 2) * h])
    return np.array(out).reshape(-1, 5)


def evaluer(modele: YOLO, dossier: Path, noms: list[str], imgsz: int, conf_cliche: float, device) -> dict:
    vers = {}
    for i, n in modele.names.items():
        n = SYNONYMES.get(n, n)
        if n in noms:
            vers[i] = noms.index(n)
    stats, cliches = [], []
    for image in sorted((dossier / "val" / "images").iterdir()):
        r = modele.predict(str(image), imgsz=imgsz, conf=0.001, iou=0.6, max_det=300, verbose=False, device=device)[0]
        h, w = r.orig_shape
        gt = verite(dossier / "val" / "labels" / f"{image.stem}.txt", w, h)
        garde = [k for k, c in enumerate(r.boxes.cls.tolist()) if int(c) in vers]
        boites = r.boxes.xyxy.cpu().numpy()[garde].reshape(-1, 4)
        confs = r.boxes.conf.cpu().numpy()[garde]
        classes = np.array([vers[int(c)] for c in r.boxes.cls.tolist() if int(c) in vers])
        tp = np.zeros((len(boites), len(SEUILS_IOU)), dtype=bool)
        if len(boites) and len(gt):
            iou = box_iou(torch.tensor(gt[:, 1:]), torch.tensor(boites)).numpy()
            for k, seuil in enumerate(SEUILS_IOU):   # appariement glouton à chaque seuil
                pris = set()
                for i in np.argsort(-confs):
                    cand = [(iou[j, i], j) for j in range(len(gt))
                            if gt[j, 0] == classes[i] and j not in pris and iou[j, i] >= seuil]
                    if cand:
                        _, j = max(cand)
                        pris.add(j)
                        tp[i, k] = True
        stats.append((tp, confs, classes, gt[:, 0]))
        cliches.append(({int(c) for c in gt[:, 0]}, {int(c) for c, s in zip(classes, confs) if s >= conf_cliche}))

    tp, conf, pcls, tcls = (np.concatenate(x, 0) for x in zip(*stats))
    res = ap_per_class(tp, conf, pcls, tcls, names=dict(enumerate(noms)))
    p, r_, ap, uniques = res[2], res[3], res[5], res[6]
    par_classe = {}
    for k, c in enumerate(uniques):
        c = int(c)
        vrais = [c in v for v, _ in cliches]
        dits = [c in d for _, d in cliches]
        vp = sum(a and b for a, b in zip(vrais, dits)); fn = sum(a and not b for a, b in zip(vrais, dits))
        fp = sum(b and not a for a, b in zip(vrais, dits)); vn = sum(not a and not b for a, b in zip(vrais, dits))
        par_classe[noms[c]] = {
            "instances": int((tcls == c).sum()),
            "precision": round(float(p[k]), 3), "rappel": round(float(r_[k]), 3),
            "mAP50": round(float(ap[k, 0]), 3), "mAP50_95": round(float(ap[k].mean()), 3),
            "sensibilite_cliche": round(vp / (vp + fn), 3) if vp + fn else None,
            "specificite_cliche": round(vn / (vn + fp), 3) if vn + fp else None,
        }
    return {"images": len(cliches), "mAP50": round(float(ap[:, 0].mean()), 3),
            "mAP50_95": round(float(ap.mean()), 3), "par_classe": par_classe}


def tableau(resultats: dict) -> str:
    lignes = ["# Comparaison des modèles d'anomalies — validation", "",
              "Global : mAP@0,50 / mAP@0,50:0,95. Par classe : mAP@0,50 / mAP@0,50:0,95 / sensibilité / "
              "spécificité par cliché (seuil 0,25). Classes ramenées à celles du jeu évalué "
              "(carie profonde comptée comme carie). Le test n'est pas regardé ici.", ""]
    for jeu in JEUX:
        par_modele = {m: r[jeu] for m, r in resultats.items() if jeu in r}
        if not par_modele:
            continue
        classes = list(next(iter(par_modele.values()))["par_classe"])
        lignes += [f"## `{jeu}`", "", "| modèle | global | " + " | ".join(classes) + " |",
                   "|---|---|" + "---|" * len(classes)]
        for m, r in par_modele.items():
            cases = []
            for c in classes:
                v = r["par_classe"].get(c)
                cases.append(f"{v['mAP50']} / {v['mAP50_95']} / {v['sensibilite_cliche']} / "
                             f"{v['specificite_cliche']}" if v else "—")
            lignes.append(f"| {m} | {r['mAP50']} / {r['mAP50_95']} | " + " | ".join(cases) + " |")
        lignes.append("")
    return "\n".join(lignes)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--yolo", type=Path, default=Path("data/yolo"))
    p.add_argument("--imgsz", type=int, default=1024)
    p.add_argument("--conf-cliche", type=float, default=0.25, help="seuil du verdict par cliché")
    p.add_argument("--device", default="0")
    p.add_argument("--out", type=Path, default=Path("runs/comparaison_panoradent.md"))
    args = p.parse_args(argv)

    resultats = {}
    for nom, poids in MODELES.items():
        if not Path(poids).exists() or not run_termine(Path(poids)):
            print(f"  {nom} : poids absents ou entraînement non terminé, ignoré")
            continue
        modele = YOLO(poids)
        resultats[nom] = {}
        for jeu in JEUX:
            dossier = args.yolo / jeu
            print(f"  {nom} sur {jeu} (validation)")
            resultats[nom][jeu] = evaluer(modele, dossier, noms_du_jeu(dossier / "data.yaml"),
                                          args.imgsz, args.conf_cliche, args.device)
    args.out.with_suffix(".json").write_text(json.dumps(resultats, indent=1, ensure_ascii=False), encoding="utf-8")
    texte = tableau(resultats)
    args.out.write_text(texte, encoding="utf-8")
    print(texte)


if __name__ == "__main__":
    main()
