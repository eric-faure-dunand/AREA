import { IsString, Matches, ValidateIf } from "class-validator";

export class RefreshSessionDto {
  // Le corps est absent côté web. Le transport mobile exige ce champ.
  @ValidateIf((input: RefreshSessionDto) => input.refreshToken !== undefined)
  @IsString()
  @Matches(/\S/)
  refreshToken?: string;
}
