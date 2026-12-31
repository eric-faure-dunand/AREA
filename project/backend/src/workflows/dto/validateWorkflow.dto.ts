import { Type } from "class-transformer";
import { IsObject, ValidateNested } from "class-validator";
import { WorkflowDefinitionDto } from "./workflowDefinition.dto";

/** Corps de la validation à blanc : la définition seule. */
export class ValidateWorkflowDto {
  @IsObject()
  @ValidateNested()
  @Type(() => WorkflowDefinitionDto)
  definition: WorkflowDefinitionDto;
}
