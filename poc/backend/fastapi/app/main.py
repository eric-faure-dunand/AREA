"""Routes HTTP de /items. Ne contient pas de logique métier."""

from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict, Field

from app.items import ItemStore


class CreateItem(BaseModel):
    """Corps attendu par POST /items."""

    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1)


class ItemOut(BaseModel):
    """Élément renvoyé par l'API."""

    id: int
    name: str


def create_app(store: ItemStore | None = None) -> FastAPI:
    """Construit l'application, avec un stockage neuf par défaut."""
    store = store or ItemStore()
    app = FastAPI(title="PoC FastAPI")

    @app.get("/items", response_model=list[ItemOut])
    def list_items():
        return [ItemOut(id=i.id, name=i.name) for i in store.list()]

    @app.post("/items", response_model=ItemOut, status_code=201)
    def create_item(body: CreateItem):
        item = store.create(body.name)
        return ItemOut(id=item.id, name=item.name)

    return app


app = create_app()
