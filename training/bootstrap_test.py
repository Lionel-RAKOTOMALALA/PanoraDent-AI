"""Intervalles de confiance d'un modèle par rééchantillonnage (« bootstrap »).

Une mesure sur 293 clichés, dont 37 lésions, n'est qu'un tirage : avec d'autres
clichés, elle serait un peu différente. On rejoue donc l'évaluation sur des
jeux tirés AVEC remise parmi les clichés du jeu (mêmes poids, mêmes clichés,
rien n'est réglé) et on donne la plage qui contient 95 % des résultats.

- le cliché est l'unité de tirage : ses boîtes restent ensemble ;
- mêmes mesures que `comparer_panoradent.py` (appariement glouton à IoU 0,50 à
  0,95, `ap_per_class` d'ultralytics) : le chiffre ponctuel peut différer de
  quelques millièmes de celui de `evaluate.py` (autre implémentation du même
  calcul), l'intervalle est celui de CE calcul ;
- sensibilité et spécificité PAR CLICHÉ au seuil `--conf-cliche`.

Ce script ne remplace pas `evaluate.py` : il ne produit pas la mesure
officielle du test (une seule fois, inscrite au registre), il en chiffre
l'incertitude. Il ne modifie ni le modèle ni le registre.

    python training/bootstrap_test.py --weights runs/<nom>/weights/best.pt --data data/yolo/combine
"""
import argparse
import json
from pathlib import Path

import numpy as np
import torch

import config  # noqa: F401  (pont numpy avant ultralytics)
from comparer_panoradent import SEUILS_IOU, noms_du_jeu, verite
from ultralytics import YOLO
from ultralytics.utils.metrics import ap_per_class, box_iou


def apparier(gt: np.ndarray, boites: np.ndarray, confs: np.ndarray, classes: np.ndarray) -> np.ndarray:
    """Vrai positif par détection et par seuil d'IoU (appariement glouton, une détection par vérité)."""
    tp = np.zeros((len(boites), len(SEUILS_IOU)), dtype=bool)
    if len(boites) and len(gt):
        iou = box_iou(torch.tensor(gt[:, 1:]), torch.tensor(boites)).numpy()
        for k, seuil in enumerate(SEUILS_IOU):
            pris = set()
            for i in np.argsort(-confs):
                cand = [(iou[j, i], j) for j in range(len(gt))
                        if gt[j, 0] == classes[i] and j not in pris and iou[j, i] >= seuil]
                if cand:
                    _, j = max(cand)
                    pris.add(j)
                    tp[i, k] = True
    return tp


def predire(modele: YOLO, dossier: Path, partition: str, noms: list[str], imgsz: int,
            conf_cliche: float, device) -> list[dict]:
    """Un enregistrement par cliché : détections appariées, classes vraies et classes annoncées."""
    if [modele.names[i] for i in sorted(modele.names)] != noms:
        raise SystemExit(f"Classes du modèle {list(modele.names.values())} ≠ classes du jeu {noms}")
    enregs = []
    for image in sorted((dossier / partition / "images").iterdir()):
        r = modele.predict(str(image), imgsz=imgsz, conf=0.001, iou=0.6, max_det=300, verbose=False, device=device)[0]
        h, w = r.orig_shape
        gt = verite(dossier / partition / "labels" / f"{image.stem}.txt", w, h)
        boites = r.boxes.xyxy.cpu().numpy().reshape(-1, 4)
        confs = r.boxes.conf.cpu().numpy()
        classes = r.boxes.cls.cpu().numpy().astype(int)
        enregs.append({
            "tp": apparier(gt, boites, confs, classes), "conf": confs, "pcls": classes,
            "tcls": gt[:, 0].astype(int),
            "vrais": {int(c) for c in gt[:, 0]},
            "dits": {int(c) for c, s in zip(classes, confs) if s >= conf_cliche},
        })
    return enregs


def mesures(enregs: list[dict], noms: list[str]) -> dict:
    """mAP@0,50 et mAP@0,50:0,95 (global et par classe), sensibilité et spécificité par cliché.
    Une classe absente des vérités de ce jeu donne NaN (ignoré par les percentiles)."""
    tp = np.concatenate([e["tp"] for e in enregs], 0)
    conf = np.concatenate([e["conf"] for e in enregs])
    pcls = np.concatenate([e["pcls"] for e in enregs])
    tcls = np.concatenate([e["tcls"] for e in enregs])
    sortie = {"global/mAP50": np.nan, "global/mAP50_95": np.nan}
    for n in noms:
        sortie.update({f"{n}/mAP50": np.nan, f"{n}/mAP50_95": np.nan, f"{n}/sensibilite": np.nan,
                       f"{n}/specificite": np.nan})
    if len(tcls):
        res = ap_per_class(tp, conf, pcls, tcls)
        ap, uniques = res[5], res[6]
        sortie["global/mAP50"] = float(ap[:, 0].mean())
        sortie["global/mAP50_95"] = float(ap.mean())
        for k, c in enumerate(uniques):
            sortie[f"{noms[int(c)]}/mAP50"] = float(ap[k, 0])
            sortie[f"{noms[int(c)]}/mAP50_95"] = float(ap[k].mean())
    for c, n in enumerate(noms):
        vp = sum(c in e["vrais"] and c in e["dits"] for e in enregs)
        fn = sum(c in e["vrais"] and c not in e["dits"] for e in enregs)
        fp = sum(c in e["dits"] and c not in e["vrais"] for e in enregs)
        vn = sum(c not in e["vrais"] and c not in e["dits"] for e in enregs)
        if vp + fn:
            sortie[f"{n}/sensibilite"] = vp / (vp + fn)
        if vn + fp:
            sortie[f"{n}/specificite"] = vn / (vn + fp)
    return sortie


def bootstrap(enregs: list[dict], noms: list[str], tirages: int, graine: int) -> dict:
    """Mesure sur le jeu entier, et plage à 95 % sur `tirages` jeux tirés avec remise."""
    ponctuel = mesures(enregs, noms)
    rng = np.random.default_rng(graine)
    n = len(enregs)
    valeurs = {k: [] for k in ponctuel}
    for _ in range(tirages):
        m = mesures([enregs[i] for i in rng.integers(0, n, n)], noms)
        for k, v in m.items():
            valeurs[k].append(v)
    out = {}
    for k, p in ponctuel.items():
        v = np.array(valeurs[k], dtype=float)
        ok = v[~np.isnan(v)]
        bas, haut = (float(np.percentile(ok, 2.5)), float(np.percentile(ok, 97.5))) if len(ok) else (np.nan, np.nan)
        out[k] = {"mesure": p, "bas": bas, "haut": haut, "tirages_valides": int(len(ok))}
    return out


def tableau(res: dict, noms: list[str], enregs: list[dict], meta: dict) -> str:
    def cel(k):
        r = res[k]
        if np.isnan(r["mesure"]):
            return "—"
        return f"{r['mesure']:.3f} [{r['bas']:.3f} ; {r['haut']:.3f}]"

    instances = {n: int(sum((e["tcls"] == c).sum() for e in enregs)) for c, n in enumerate(noms)}
    cliches = {n: int(sum(c in e["vrais"] for e in enregs)) for c, n in enumerate(noms)}
    lignes = [f"# Intervalles de confiance à 95 % — partition `{meta['partition']}`", "",
              f"- Poids : `{meta['poids']}` ; jeu : `{meta['jeu']}` ({len(enregs)} clichés)",
              f"- {meta['tirages']} jeux tirés avec remise parmi les clichés (graine {meta['graine']}) ; "
              f"plage = percentiles 2,5 et 97,5. Sensibilité et spécificité par cliché au seuil {meta['conf_cliche']}.",
              "- Lecture : « 0,489 [0,43 ; 0,55] » = mesuré 0,489 ; avec d'autres clichés du même type, "
              "le résultat serait entre 0,43 et 0,55 dans 95 % des cas.", "",
              "| classe | instances | clichés | mAP@0,50 | mAP@0,50:0,95 | sensibilité (cliché) | spécificité (cliché) |",
              "|---|---|---|---|---|---|---|"]
    for n in noms:
        lignes.append(f"| {n} | {instances[n]} | {cliches[n]} | {cel(f'{n}/mAP50')} | {cel(f'{n}/mAP50_95')} | "
                      f"{cel(f'{n}/sensibilite')} | {cel(f'{n}/specificite')} |")
    lignes.append(f"| **global** | {sum(instances.values())} | | {cel('global/mAP50')} | {cel('global/mAP50_95')} | | |")
    return "\n".join(lignes) + "\n"


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--weights", type=Path, required=True)
    p.add_argument("--data", type=Path, required=True, help="dossier du jeu (contient data.yaml)")
    p.add_argument("--split", default="test", choices=("val", "test"))
    p.add_argument("--imgsz", type=int, default=1024)
    p.add_argument("--conf-cliche", type=float, default=0.25)
    p.add_argument("--tirages", type=int, default=1000)
    p.add_argument("--graine", type=int, default=42)
    p.add_argument("--device", default="0")
    p.add_argument("--out", type=Path, default=None, help="défaut : <run>/evaluation_<split>")
    args = p.parse_args(argv)

    noms = noms_du_jeu(args.data / "data.yaml")
    enregs = predire(YOLO(str(args.weights)), args.data, args.split, noms, args.imgsz, args.conf_cliche, args.device)
    res = bootstrap(enregs, noms, args.tirages, args.graine)
    meta = {"partition": args.split, "poids": str(args.weights), "jeu": args.data.name, "tirages": args.tirages,
            "graine": args.graine, "conf_cliche": args.conf_cliche}
    sortie = args.out or args.weights.resolve().parent.parent / f"evaluation_{args.split}"
    sortie.mkdir(parents=True, exist_ok=True)
    texte = tableau(res, noms, enregs, meta)
    (sortie / "intervalles_confiance.md").write_text(texte, encoding="utf-8")
    (sortie / "intervalles_confiance.json").write_text(
        json.dumps({"meta": meta, "resultats": res}, indent=1, ensure_ascii=False, default=float), encoding="utf-8")
    print(texte)


if __name__ == "__main__":
    main()
