import { IsNotEmpty, IsString, Matches } from "class-validator";

export class LoginDto {
  @IsString()
  @Matches(/\S/)
  identifier: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
