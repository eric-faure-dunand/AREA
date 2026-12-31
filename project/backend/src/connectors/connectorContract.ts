// Contrat commun des connecteurs (CX-1), indépendant du framework.
//
// Un service déclare ses Actions et ses REActions : paramètres, clés publiées
// et libellés. Le registre lit ces déclarations ; la validation, le moteur et
// le catalogue /about.json (CX-2) s'y réfèrent sans seconde liste en dur.
// Les types des valeurs suivent le contrat des données entre nœuds (DF1).
import { ServiceId } from "../serviceAuthorization/serviceAuthorization";
import { NodeParams } from "../workflows/workflowDefinition";

/** Libellé affiché par les clients, dans les deux langues (WEB_API_NEEDS.md §4). */
export interface LocalizedText {
  fr: string;
  en: string;
}

interface ParamBase {
  /** Clé du paramètre dans `params` d'un nœud. */
  name: string;
  label: LocalizedText;
  required: boolean;
  /** Le champ peut contenir des références `{{ nœud.clé }}`. */
  acceptsReferences: boolean;
  default?: string;
}

/** Paramètre d'un composant ; son type guide la saisie et la conversion (DF1 §4). */
export type ParamDeclaration = ParamBase &
  (
    | { type: "string" | "text" | "url" | "email"; maxLength?: number }
    | { type: "number" | "duration"; min?: number; max?: number }
    | { type: "boolean" }
    | { type: "enum"; values: readonly string[] }
  );

/** Type d'une valeur publiée (DF1 §2). */
export type OutputType = "string" | "number" | "boolean";

/** Valeur publiée par une étape, avec le type déclaré par sa clé. */
export type OutputValue = string | number | boolean;

/** Sorties d'une étape, indexées par clé publiée. */
export type Outputs = Readonly<Record<string, OutputValue>>;

/** Clé publiée par un composant, que les nœuds suivants peuvent référencer. */
export interface PublishedKey {
  key: string;
  type: OutputType;
  label: LocalizedText;
}

/** Une Action ou une REAction, identifiée dans les définitions par `component`. */
export interface ComponentDeclaration {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  params: readonly ParamDeclaration[];
  publishes: readonly PublishedKey[];
}

/**
 * Déclaration d'un service. Son identifiant est celui des métadonnées
 * d'autorisation (C2), qui disent si l'utilisateur doit le connecter.
 */
export interface ServiceDeclaration {
  id: ServiceId;
  name: LocalizedText;
  description: LocalizedText;
  actions: readonly ComponentDeclaration[];
  reactions: readonly ComponentDeclaration[];
}

/** Une occurrence détectée, identifiée pour la déduplication des hooks. */
export interface Occurrence {
  occurrenceId: string;
  outputs: Outputs;
}

/** Ce que le hook transmet pour vérifier une Action d'un workflow actif. */
export interface DetectionContext {
  /** Propriétaire du workflow, dont le connecteur lit les credentials. */
  userId: string;
  params: NodeParams;
  /** Curseur rendu par la détection précédente ; `null` au premier passage. */
  cursor: string | null;
}

export interface DetectionResult {
  occurrences: readonly Occurrence[];
  cursor: string | null;
}

/** Détection d'une Action par polling (CONNECTOR.md §2), livrée avec les hooks (#124). */
export interface ActionDetector {
  detect(context: DetectionContext): Promise<DetectionResult>;
}

/** Ce que le moteur transmet pour exécuter une REAction. */
export interface ExecutionContext {
  userId: string;
  /** Paramètres après résolution des références (DF4) ; une référence seule garde son type. */
  params: Outputs;
}

/** Exécution d'une REAction, livrée avec chaque REAction (#125, #126). */
export interface ReactionExecutor {
  execute(context: ExecutionContext): Promise<Outputs>;
}
