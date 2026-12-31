// Composant de test : seuls l'identifiant et le genre comptent pour le
// registre et la validation ; paramètres et clés publiées restent vides.
import { ComponentDeclaration } from "../../src/connectors/connectorContract";

export function component(id: string): ComponentDeclaration {
  return {
    id,
    name: { fr: id, en: id },
    description: { fr: id, en: id },
    params: [],
    publishes: [],
  };
}
