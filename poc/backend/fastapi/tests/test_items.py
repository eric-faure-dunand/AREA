"""Tests unitaires : logique métier seule, sans FastAPI."""

from app.items import Item, ItemStore


def test_une_liste_neuve_est_vide():
    assert ItemStore().list() == []


def test_create_attribue_des_identifiants_croissants():
    store = ItemStore()
    assert store.create("a") == Item(id=1, name="a")
    assert store.create("b") == Item(id=2, name="b")
    assert len(store.list()) == 2
