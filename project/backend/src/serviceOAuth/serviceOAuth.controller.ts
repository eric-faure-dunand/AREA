import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  Redirect,
} from "@nestjs/common";
import { Public } from "../common/auth/sessionPolicy.decorator";
import { ServiceOAuthService } from "./serviceOAuth.service";

// Un paramètre répété arrive en tableau : seule une valeur unique est lue.
function single(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

@Controller("api/services")
export class ServiceOAuthController {
  constructor(private readonly oauth: ServiceOAuthService) {}

  /**
   * Retour du fournisseur. La route est publique : le `state` désigne la
   * demande et son compte. Les autres paramètres du fournisseur sont ignorés.
   */
  @Public()
  @Get(":serviceId/callback")
  @Redirect()
  @Header("Cache-Control", "no-store")
  @Header("Referrer-Policy", "no-referrer")
  async callback(
    @Param("serviceId") serviceId: string,
    @Query("code") code: unknown,
    @Query("state") state: unknown,
    @Query("error") error: unknown,
  ): Promise<{ url: string }> {
    const url = await this.oauth.complete(serviceId, {
      code: single(code),
      state: single(state),
      error: single(error),
    });
    return { url };
  }
}
