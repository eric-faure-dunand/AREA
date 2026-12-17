import { Transform } from "class-transformer";
import { IsEmail, IsIn, IsString, Length, MinLength } from "class-validator";

export class RegisterDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsEmail()
  email: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(3, 32)
  username: string;

  @IsString()
  @MinLength(12)
  password: string;

  @IsIn(["fr", "en"])
  locale: "fr" | "en";
}
