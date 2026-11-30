"""Logique métier : stockage en mémoire des éléments.

Indépendante de FastAPI, testable sans serveur HTTP.
"""

from dataclasses import dataclass


@dataclass
class Item:
    """Un élément stocké par l'API."""

    id: int
    name: str


class ItemStore:
    """Stocke les éléments en mémoire et leur attribue un identifiant."""

    def __init__(self) -> None:
        self._items: list[Item] = []
        self._next_id = 1

    def list(self) -> list[Item]:
        """Renvoie tous les éléments, dans l'ordre de création."""
        return list(self._items)

    def create(self, name: str) -> Item:
        """Crée un élément et lui attribue un identifiant."""
        item = Item(id=self._next_id, name=name)
        self._next_id += 1
        self._items.append(item)
        return item
