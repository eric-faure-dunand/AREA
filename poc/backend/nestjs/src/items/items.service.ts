import { Injectable } from "@nestjs/common";
import { Item } from "./item";

/**
 * Logique métier : stockage en mémoire des éléments.
 * Injectée dans le contrôleur par NestJS.
 */
@Injectable()
export class ItemsService {
  private items: Item[] = [];
  private nextId = 1;

  /** Renvoie tous les éléments, dans l'ordre de création. */
  list(): Item[] {
    return [...this.items];
  }

  /** Crée un élément et lui attribue un identifiant. */
  create(name: string): Item {
    const item = { id: this.nextId++, name };
    this.items.push(item);
    return item;
  }
}
