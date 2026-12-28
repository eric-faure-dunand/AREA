// DTO de frontière : convertissent le JSON reçu en définition typée et
// refusent toute forme qui sort du modèle (SEC-3). Chaque classe implémente
// l'interface correspondante du modèle : le compilateur signale tout écart
// entre les deux.
//
// Ils ne vérifient que la forme. Les règles qui dépendent du contenu
// (au moins une réaction, identifiants uniques, références vers un nœud
// antérieur et une clé déclarée, composant présent dans le catalogue)
// relèvent de la validation à l'enregistrement (ME3, ME4).
//
// @ValidateNested valide aussi les éléments d'un tableau reçu à la place d'un
// objet : @IsObject impose un objet pour chaque nœud.
import { Type } from "class-transformer";
import {
  Equals,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsString,
  Matches,
  ValidateIf,
  ValidateNested,
} from "class-validator";
import {
  CONDITION_OPERATORS,
  ConditionNode,
  ConditionOperator,
  NODE_ID_PATTERN,
  NodeParams,
  ReactionNode,
  TRIGGER_NODE_ID,
  TriggerNode,
  WORKFLOW_DEFINITION_VERSION,
  WorkflowDefinition,
} from "../workflowDefinition";
import { IsStringRecord } from "./isStringRecord";

export class TriggerNodeDto implements TriggerNode {
  @Equals(TRIGGER_NODE_ID)
  id: typeof TRIGGER_NODE_ID;

  @Equals("trigger")
  type: "trigger";

  @IsString()
  @IsNotEmpty()
  component: string;

  @IsStringRecord()
  params: NodeParams;
}

export class ReactionNodeDto implements ReactionNode {
  @IsString()
  @Matches(NODE_ID_PATTERN)
  id: string;

  @Equals("reaction")
  type: "reaction";

  @IsString()
  @IsNotEmpty()
  component: string;

  @IsStringRecord()
  params: NodeParams;
}

export class ConditionNodeDto implements ConditionNode {
  @IsString()
  @Matches(NODE_ID_PATTERN)
  id: string;

  @Equals("condition")
  type: "condition";

  @IsString()
  @IsNotEmpty()
  left: string;

  @IsIn(CONDITION_OPERATORS)
  operator: ConditionOperator;

  @IsString()
  right: string;

  // Les deux successeurs sont obligatoires ; une branche vide est valide.
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ReactionNodeDto)
  onTrue: ReactionNodeDto[];

  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ReactionNodeDto)
  onFalse: ReactionNodeDto[];
}

export class WorkflowDefinitionDto implements WorkflowDefinition {
  @Equals(WORKFLOW_DEFINITION_VERSION)
  version: typeof WORKFLOW_DEFINITION_VERSION;

  @IsObject()
  @ValidateNested()
  @Type(() => TriggerNodeDto)
  trigger: TriggerNodeDto;

  // Aucun @ArrayMaxSize : le nombre de réactions n'est pas borné.
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ReactionNodeDto)
  reactions: ReactionNodeDto[];

  // `null` est la seule façon d'écrire « pas de condition » : la clé reste
  // présente, et la définition relue est identique à celle envoyée.
  @ValidateIf(
    (definition: WorkflowDefinitionDto) => definition.condition !== null,
  )
  @IsObject()
  @ValidateNested()
  @Type(() => ConditionNodeDto)
  condition: ConditionNodeDto | null;
}
