import { Transform } from "class-transformer";
import { IsString, Length } from "class-validator";
import { ValidateWorkflowDto } from "./validateWorkflow.dto";

/**
 * Corps de la création d'un workflow : sa définition, contrôlée comme pour la
 * validation à blanc, et son nom.
 */
export class SaveWorkflowDto extends ValidateWorkflowDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(1, 100)
  name: string;
}
