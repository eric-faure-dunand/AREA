import { IsUUID } from "class-validator";

/** Paramètre de chemin `{id}` : un identifiant mal formé est refusé en 400. */
export class WorkflowIdDto {
  @IsUUID()
  id: string;
}
