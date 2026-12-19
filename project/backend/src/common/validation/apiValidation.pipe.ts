import {
  BadRequestException,
  Injectable,
  ValidationPipe,
} from "@nestjs/common";

export const INVALID_REQUEST = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};

/** Valide les DTO HTTP et ne renvoie aucune valeur reçue dans les erreurs. */
@Injectable()
export class ApiValidationPipe extends ValidationPipe {
  constructor() {
    super({
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      whitelist: true,
      forbidNonWhitelisted: true,
      validationError: { target: false, value: false },
      exceptionFactory: () => new BadRequestException(INVALID_REQUEST),
    });
  }
}
