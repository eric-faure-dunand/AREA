"""Tests fonctionnels : requêtes HTTP via le client de test, sans ouvrir de port."""

from fastapi.testclient import TestClient

from app.main import create_app


def client() -> TestClient:
    return TestClient(create_app())


def test_get_items_renvoie_une_liste_vide_au_depart():
    res = client().get("/items")
    assert res.status_code == 200
    assert res.json() == []


def test_post_items_cree_un_element_puis_get_le_renvoie():
    c = client()
    created = c.post("/items", json={"name": "test"})
    assert created.status_code == 201
    assert created.json() == {"id": 1, "name": "test"}
    assert c.get("/items").json() == [{"id": 1, "name": "test"}]


def test_post_items_refuse_un_nom_vide():
    assert client().post("/items", json={"name": ""}).status_code == 422


def test_post_items_refuse_un_corps_sans_nom():
    assert client().post("/items", json={}).status_code == 422
