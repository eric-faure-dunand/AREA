import { randomBytes } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { parsePublicOrigin } from "../common/config/publicOrigin";
import { INTERNAL_ERROR } from "../common/errors/internalError";
import { INVALID_REQUEST } from "../common/validation/apiValidation.pipe";
import { ServiceConnectionsService } from "../serviceConnections/serviceConnections.service";
import {
  AuthorizationRequestsService,
  ConsumedAuthorizationRequest,
} from "./authorizationRequests.service";
import { OAuthClient } from "./oauthClient";
import { OAuthClientsService } from "./oauthClients.service";
import { isOAuthService, isServiceId } from "./oauthProvider";

const UNKNOWN_SERVICE = { code: "UNKNOWN_SERVICE", message: "Unknown service" };
const CONNECTION_NOT_REQUIRED = {
  code: "CONNECTION_NOT_REQUIRED",
  message: "Connection not required",
};
const SERVICE_UNAVAILABLE = {
  code: "SERVICE_UNAVAILABLE",
  message: "Service unavailable",
};

const DEFAULT_RETURN_TO = "/services";
const MOBILE_RETURN = "area://services/callback";
const SECRET_BYTES = 32;

export interface StartAuthorizationInput {
  userId: string;
  serviceId: string;
  client: "web" | "mobile";
  /** Page web où revenir ; ignorée pour le mobile. */
  returnTo?: string;
}

/** Paramètres lus sur le retour du fournisseur. */
export interface AuthorizationCallback {
  code?: string;
  state?: string;
  error?: string;
}

type ReturnParams = Partial<Record<"connected" | "error" | "service", string>>;

function createSecret(): string {
  return randomBytes(SECRET_BYTES).toString("base64url");
}

function withParams(target: URL, params: ReturnParams): string {
  for (const [name, value] of Object.entries(params)) {
    target.searchParams.set(name, value);
  }
  return target.href;
}

/** Flux OAuth2 de connexion d'un service (C5) et ticket de démarrage (C6). */
@Injectable()
export class ServiceOAuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly clients: OAuthClientsService,
    private readonly requests: AuthorizationRequestsService,
    private readonly connections: ServiceConnectionsService,
  ) {}

  /** Crée le ticket à usage unique (le `state`) et renvoie l'adresse du fournisseur. */
  async start(
    input: StartAuthorizationInput,
  ): Promise<{ authorizationUrl: string }> {
    const { userId, serviceId, client } = input;
    if (!isServiceId(serviceId)) {
      throw new NotFoundException(UNKNOWN_SERVICE);
    }
    if (!isOAuthService(serviceId)) {
      throw new ConflictException(CONNECTION_NOT_REQUIRED);
    }
    const oauthClient = this.clients.find(serviceId);
    if (oauthClient === undefined) {
      throw new ServiceUnavailableException(SERVICE_UNAVAILABLE);
    }
    const returnTo =
      client === "web" ? this.parseReturnTo(input.returnTo) : null;
    const state = createSecret();
    const codeVerifier = oauthClient.usesPkce ? createSecret() : null;
    await this.requests.create(state, {
      userId,
      serviceId,
      client,
      returnTo,
      codeVerifier,
    });
    return {
      authorizationUrl: oauthClient.authorizationUrl(state, codeVerifier),
    };
  }

  /** Traite le retour du fournisseur et renvoie l'adresse où rediriger le navigateur. */
  async complete(
    serviceId: string,
    callback: AuthorizationCallback,
  ): Promise<string> {
    const request = await this.consume(callback.state);
    if (request === undefined) {
      // Sans demande connue, le client est inconnu : retour sur la page web.
      return this.webReturn(DEFAULT_RETURN_TO, {
        error: "CONNECTION_FAILED",
        ...(isServiceId(serviceId) ? { service: serviceId } : {}),
      });
    }
    const outcome = await this.finish(serviceId, request, callback);
    return request.client === "mobile"
      ? withParams(new URL(MOBILE_RETURN), outcome)
      : this.webReturn(request.returnTo ?? DEFAULT_RETURN_TO, outcome);
  }

  private async consume(
    state: string | undefined,
  ): Promise<ConsumedAuthorizationRequest | undefined> {
    try {
      return state === undefined
        ? undefined
        : await this.requests.consume(state);
    } catch {
      return undefined;
    }
  }

  private async finish(
    serviceId: string,
    request: ConsumedAuthorizationRequest,
    callback: AuthorizationCallback,
  ): Promise<ReturnParams> {
    const failed = { error: "CONNECTION_FAILED", service: request.serviceId };
    if (request.expired || request.serviceId !== serviceId) {
      return failed;
    }
    if (callback.error === "access_denied") {
      return { error: "ACCESS_DENIED", service: serviceId };
    }
    const oauthClient = this.findClient(serviceId);
    if (
      callback.error !== undefined ||
      callback.code === undefined ||
      oauthClient === undefined
    ) {
      return failed;
    }
    try {
      const obtained = await oauthClient.obtainConnection(
        callback.code,
        request.codeVerifier,
      );
      await this.connections.replace({
        userId: request.userId,
        serviceId,
        status: "connected",
        ...obtained,
      });
      return { connected: serviceId };
    } catch {
      return failed;
    }
  }

  private findClient(serviceId: string): OAuthClient | undefined {
    return isServiceId(serviceId) && isOAuthService(serviceId)
      ? this.clients.find(serviceId)
      : undefined;
  }

  /** Chemin relatif de l'application, sans changement d'origine. */
  private parseReturnTo(returnTo = DEFAULT_RETURN_TO): string {
    const origin = this.webOrigin();
    const target = returnTo.startsWith("/")
      ? URL.parse(returnTo, origin)
      : null;
    if (target?.origin !== origin) {
      throw new BadRequestException(INVALID_REQUEST);
    }
    return `${target.pathname}${target.search}${target.hash}`;
  }

  private webReturn(returnTo: string, params: ReturnParams): string {
    return withParams(new URL(returnTo, this.webOrigin()), params);
  }

  private webOrigin(): string {
    const origin = parsePublicOrigin(
      this.config.get<unknown>("WEB_ORIGIN"),
      this.config.get<string>("NODE_ENV") === "production",
    );
    if (origin === null) {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
    return origin;
  }
}
