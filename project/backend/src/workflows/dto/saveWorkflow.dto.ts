import { Transform, Type } from "class-transformer";
import { IsObject, IsString, Length, ValidateNested } from "class-validator";
import { WorkflowDefinitionDto } from "./workflowDefinition.dto";

/** Corps de la création d'un workflow : son nom et sa définition. */
export class SaveWorkflowDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(1, 100)
  name: string;

  @IsObject()
  @ValidateNested()
  @Type(() => WorkflowDefinitionDto)
  definition: WorkflowDefinitionDto;
}
