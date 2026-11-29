"""Intervalles de confiance par rééchantillonnage : cas simples dont on connaît la réponse."""
import numpy as np
import pytest

import bootstrap_test as bt

NOMS = ["a", "b"]


def cliche(vrai: int | None, dit: int | None, juste: bool = True, conf: float = 0.9) -> dict:
    """Un cliché avec au plus une vérité (classe `vrai`) et une détection (classe `dit`)."""
    tcls = np.array([] if vrai is None else [vrai], dtype=int)
    pcls = np.array([] if dit is None else [dit], dtype=int)
    tp = np.full((len(pcls), 10), juste and vrai == dit, dtype=bool)
    return {"tp": tp, "conf": np.full(len(pcls), conf), "pcls": pcls, "tcls": tcls,
            "vrais": set(tcls.tolist()), "dits": set(pcls.tolist())}


def test_modele_parfait_intervalle_reduit_a_un_point():
    enregs = [cliche(i % 2, i % 2) for i in range(20)]
    r = bt.bootstrap(enregs, NOMS, tirages=50, graine=1)
    g = r["global/mAP50"]                        # l'interpolation d'ultralytics donne ~0,995, pas 1
    assert g["mesure"] == pytest.approx(1.0, abs=0.01) and g["bas"] == g["haut"] == g["mesure"]
    assert r["a/sensibilite"]["bas"] == r["a/sensibilite"]["haut"] == 1.0


def test_modele_qui_ne_trouve_rien_donne_zero():
    enregs = [cliche(i % 2, None) for i in range(20)]
    r = bt.bootstrap(enregs, NOMS, tirages=50, graine=1)
    assert r["global/mAP50"]["haut"] == 0.0 and r["b/sensibilite"]["haut"] == 0.0


def test_intervalle_plus_large_avec_moins_de_cliches_et_reproductible():
    def jeu(n):  # une détection sur deux est juste
        return [cliche(0, 0, juste=i % 2 == 0) for i in range(n)]

    petit = bt.bootstrap(jeu(10), NOMS, tirages=200, graine=7)["a/mAP50"]
    grand = bt.bootstrap(jeu(200), NOMS, tirages=200, graine=7)["a/mAP50"]
    assert grand["haut"] - grand["bas"] < petit["haut"] - petit["bas"]
    assert bt.bootstrap(jeu(10), NOMS, tirages=200, graine=7)["a/mAP50"] == petit


def test_classe_absente_du_jeu_ne_plante_pas():
    enregs = [cliche(0, 0) for _ in range(10)]            # la classe « b » n'a aucune vérité
    r = bt.bootstrap(enregs, NOMS, tirages=20, graine=3)
    assert np.isnan(r["b/mAP50"]["mesure"]) and r["b/mAP50"]["tirages_valides"] == 0
    assert r["a/mAP50"]["mesure"] == pytest.approx(1.0, abs=0.01)
