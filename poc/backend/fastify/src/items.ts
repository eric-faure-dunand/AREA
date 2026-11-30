/** Un élément stocké par l'API. */
export interface Item {
  id: number;
  name: string;
}

/**
 * Logique métier : stockage en mémoire des éléments.
 * Indépendante de Fastify, testable sans serveur HTTP.
 */
export class ItemStore {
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
