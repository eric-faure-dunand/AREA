import { Transform } from "class-transformer";
import { IsEmail, IsString } from "class-validator";

export class ResendConfirmationDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsEmail()
  email: string;
}
