import { INestApplication, ValidationPipe } from "@nestjs/common";

/** Configuration commune au serveur et aux tests fonctionnels. */
export function setupApp(app: INestApplication): INestApplication {
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
  return app;
}
