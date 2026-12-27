import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { ServiceConnectionsModule } from "./serviceConnections/serviceConnections.module";
import { ServiceConnectionsService } from "./serviceConnections/serviceConnections.service";

const logger = new Logger("RotateCredentials");

async function rotateCredentials(): Promise<void> {
  const context = await NestFactory.createApplicationContext(
    ServiceConnectionsModule,
  );
  try {
    const { reencrypted, upToDate, unreadable } = await context
      .get(ServiceConnectionsService)
      .reencryptAll();
    logger.log(
      `reencrypted: ${String(reencrypted)}, up to date: ${String(upToDate)}, unreadable: ${String(unreadable)}`,
    );
    if (unreadable > 0) {
      logger.error("Keep the previous key: some credentials are unreadable");
      process.exitCode = 1;
    }
  } finally {
    await context.close();
  }
}

rotateCredentials().catch(() => {
  logger.error("Credential rotation failed");
  process.exitCode = 1;
});
