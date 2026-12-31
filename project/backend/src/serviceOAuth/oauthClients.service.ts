import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { parsePublicOrigin } from "../common/config/publicOrigin";
import { ConnectorRegistry } from "../connectors/connectorRegistry";
import {
  ComponentAuthorization,
  SERVICE_AUTHORIZATIONS,
} from "../serviceAuthorization/serviceAuthorization";
import { OAuthClient } from "./oauthClient";
import {
  OAUTH_PROVIDERS,
  OAuthProvider,
  OAuthServiceId,
} from "./oauthProvider";

/** Construit le client OAuth2 d'un service à partir de la configuration. */
@Injectable()
export class OAuthClientsService {
  constructor(
    private readonly config: ConfigService,
    private readonly registry: ConnectorRegistry,
    @Inject(OAUTH_PROVIDERS)
    private readonly providers: readonly OAuthProvider[],
  ) {}

  /**
   * Le client du service, ou undefined s'il manque son fournisseur, ses
   * identifiants ou `SERVER_PUBLIC_URL`.
   */
  find(serviceId: OAuthServiceId): OAuthClient | undefined {
    const provider = this.providers.find(
      (candidate) => candidate.serviceId === serviceId,
    );
    const prefix = serviceId.toUpperCase();
    const clientId = this.readSetting(`${prefix}_OAUTH_CLIENT_ID`);
    const clientSecret = this.readSetting(`${prefix}_OAUTH_CLIENT_SECRET`);
    const serverUrl = parsePublicOrigin(
      this.config.get<unknown>("SERVER_PUBLIC_URL"),
      this.config.get<string>("NODE_ENV") === "production",
    );
    if (
      provider === undefined ||
      clientId === undefined ||
      clientSecret === undefined ||
      serverUrl === null
    ) {
      return undefined;
    }
    return new OAuthClient(provider, {
      clientId,
      clientSecret,
      redirectUri: `${serverUrl}/api/services/${serviceId}/callback`,
      scopes: this.scopesOf(serviceId),
    });
  }

  /** Portées C2 des composants que le registre déclare pour ce service. */
  private scopesOf(serviceId: OAuthServiceId): string[] {
    const components: Readonly<Record<string, ComponentAuthorization>> =
      SERVICE_AUTHORIZATIONS[serviceId].components;
    const service = this.registry
      .services()
      .find((candidate) => candidate.id === serviceId);
    const declared = new Set(
      [...(service?.actions ?? []), ...(service?.reactions ?? [])].map(
        (component) => component.id,
      ),
    );
    const scopes = Object.entries(components)
      .filter(([componentId]) => declared.has(componentId))
      .flatMap(([, needs]) => ("scopes" in needs ? (needs.scopes ?? []) : []));
    return [...new Set(scopes)];
  }

  private readSetting(name: string): string | undefined {
    const value = this.config.get<unknown>(name);
    return typeof value === "string" && value !== "" ? value : undefined;
  }
}
