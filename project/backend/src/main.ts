import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { resolveListenPort } from "./listenPort";

/** Toutes les interfaces : le serveur doit être joignable hors du conteneur. */
const LISTEN_HOST = "0.0.0.0";

const logger = new Logger("Bootstrap");

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  const port = resolveListenPort(app.get(ConfigService).get<string>("PORT"));
  await app.listen(port, LISTEN_HOST);
  logger.log(`Server listening on port ${String(port)}`);
}

bootstrap().catch((error: unknown) => {
  logger.error(error);
  process.exit(1);
});
