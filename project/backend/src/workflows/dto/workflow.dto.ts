import { WorkflowDefinition } from "../workflowDefinition";

/** `paused` s'ajoutera avec les connexions aux services à reconnecter (#122). */
export type WorkflowState = "active" | "inactive";

/** Un workflow relu, avec sa définition telle qu'elle a été enregistrée. */
export interface WorkflowDto {
  id: string;
  name: string;
  enabled: boolean;
  state: WorkflowState;
  definition: WorkflowDefinition;
  /** Sérialisé en date ISO 8601 dans la réponse. */
  updatedAt: Date;
}
