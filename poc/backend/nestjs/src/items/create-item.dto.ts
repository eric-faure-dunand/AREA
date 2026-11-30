import { IsNotEmpty, IsString } from "class-validator";

/** Corps attendu par POST /items, validé par le ValidationPipe. */
export class CreateItemDto {
  @IsString()
  @IsNotEmpty()
  name: string;
}
