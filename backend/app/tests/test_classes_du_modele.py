"""Classes du modèle : l'application s'adapte à celles de la version (libellés, filtres, couches)."""
import json

import pytest
from sqlalchemy import select

from app.auth_models import Utilisateur
from app.models import Analysis, Detection, ModelVersion, StatutAnalyse, classes_anomalies

from .conftest import BASE

CONTRAT = ["caries", "deep_caries", "periapical_lesion", "impacted_tooth"]


def test_version_sans_liste_declaree_garde_le_contrat():
    assert classes_anomalies({}) == classes_anomalies(None) == CONTRAT
    assert classes_anomalies({"map50": 0.6}) == CONTRAT


def test_version_a_classes_reduites():
    assert classes_anomalies({"classes_anomalies": ["caries", "periapical_lesion", "impacted_tooth"]}) == [
        "caries", "periapical_lesion", "impacted_tooth"]


@pytest.mark.parametrize("declarees", [[], ["inconnue"], "caries", None, ["tooth"]])
def test_liste_invalide_retombe_sur_le_contrat(declarees):
    assert classes_anomalies({"classes_anomalies": declarees}) == CONTRAT


def test_classes_inconnues_ecartees_et_ordre_du_contrat():
    assert classes_anomalies({"classes_anomalies": ["impacted_tooth", "x", "caries"]}) == ["caries", "impacted_tooth"]


def test_versions_exposent_leurs_classes(admin, db):
    db.add(ModelVersion(version="anciennne", dataset="DENTEX"))
    db.add(ModelVersion(version="combinee", dataset="DENTEX + PanoraDent", metrics_json=json.dumps(
        {"classes_anomalies": ["caries", "periapical_lesion", "impacted_tooth"]})))
    db.commit()
    par_version = {v["version"]: v for v in admin.get(f"{BASE}/model/versions").json()}
    assert par_version["anciennne"]["classes_anomalies"] == CONTRAT
    assert par_version["combinee"]["classes_anomalies"] == ["caries", "periapical_lesion", "impacted_tooth"]


def _analyse(db, ref, labels):
    a = Analysis(reference=ref, image_key=f"images/{ref}.png", width=10, height=10, statut=StatutAnalyse.TERMINEE,
                 model_version="v", inference_mode="real")
    a.detections = [Detection(label=l, fdi=36, confidence=0.9, x=0.1, y=0.1, w=0.1, h=0.1, model_version="v")
                    for l in labels]
    db.add(a)
    db.commit()
    return a.id


def test_historique_liste_les_types_presents(admin, db):
    _analyse(db, "PDX-2026-0801", ["tooth", "caries"])
    _analyse(db, "PDX-2026-0802", ["tooth", "impacted_tooth", "caries"])
    h = admin.get(f"{BASE}/historique").json()
    assert h["types_presents"] == ["caries", "impacted_tooth"]      # ni la dent, ni les classes absentes


def test_historique_types_presents_limites_aux_analyses_visibles(connecte, confier, db):
    visible = _analyse(db, "PDX-2026-0811", ["tooth", "caries"])
    _analyse(db, "PDX-2026-0812", ["tooth", "deep_caries", "periapical_lesion"])
    lecteur = connecte("lecteur.classes@cabinet.example.org", "Lecteur")
    assert lecteur.get(f"{BASE}/historique").json()["types_presents"] == []
    confier(visible, "lecteur.classes@cabinet.example.org")
    assert lecteur.get(f"{BASE}/historique").json()["types_presents"] == ["caries"]
