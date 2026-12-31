import { SERVICE_AUTHORIZATIONS } from "../serviceAuthorization/serviceAuthorization";
import { ComponentDeclaration, ServiceDeclaration } from "./connectorContract";

export type ComponentKind = "action" | "reaction";

/** Un composant du registre, avec son genre et son service. */
export interface RegisteredComponent {
  kind: ComponentKind;
  serviceId: ServiceDeclaration["id"];
  declaration: ComponentDeclaration;
}

/** Un service du registre ; `connection` vient des métadonnées C2. */
export interface RegisteredService extends ServiceDeclaration {
  connection: "oauth2" | "none";
}

/**
 * Registre des services déclarés, construit une seule fois au démarrage. Une
 * déclaration incohérente lève une erreur : le serveur ne démarre pas avec un
 * catalogue faux.
 */
export class ConnectorRegistry {
  private readonly registeredServices: readonly RegisteredService[];
  private readonly components = new Map<string, RegisteredComponent>();

  constructor(services: readonly ServiceDeclaration[]) {
    const serviceIds = new Set<string>();
    this.registeredServices = services.map((service) => {
      if (serviceIds.has(service.id)) {
        throw new Error(`Service declared twice: ${service.id}`);
      }
      serviceIds.add(service.id);
      this.registerComponents(service, "action", service.actions);
      this.registerComponents(service, "reaction", service.reactions);
      return {
        ...service,
        connection: SERVICE_AUTHORIZATIONS[service.id].connection,
      };
    });
  }

  /** Les services dans l'ordre de leur déclaration. */
  services(): readonly RegisteredService[] {
    return this.registeredServices;
  }

  /** Le composant désigné par `component` dans une définition, s'il est déclaré. */
  findComponent(componentId: string): RegisteredComponent | undefined {
    return this.components.get(componentId);
  }

  private registerComponents(
    service: ServiceDeclaration,
    kind: ComponentKind,
    declarations: readonly ComponentDeclaration[],
  ): void {
    const authorization = SERVICE_AUTHORIZATIONS[service.id];
    for (const declaration of declarations) {
      if (this.components.has(declaration.id)) {
        throw new Error(`Component declared twice: ${declaration.id}`);
      }
      // Un composant d'un service OAuth2 doit avoir ses portées dans C2.
      if (
        "components" in authorization &&
        !(declaration.id in authorization.components)
      ) {
        throw new Error(`Component without authorization: ${declaration.id}`);
      }
      this.components.set(declaration.id, {
        kind,
        serviceId: service.id,
        declaration,
      });
    }
  }
}
