import { IsString, Matches, ValidateIf } from "class-validator";

export class RefreshSessionDto {
  // Le mobile peut omettre ce champ à la déconnexion avec un Bearer.
  @ValidateIf((input: RefreshSessionDto) => input.refreshToken !== undefined)
  @IsString()
  @Matches(/\S/)
  refreshToken?: string;
}
