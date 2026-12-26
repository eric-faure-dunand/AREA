import { Controller, Get, Header } from "@nestjs/common";
import { CurrentUserService } from "./currentUser.service";
import { CurrentUserDto } from "./dto/session.dto";
import { CurrentSession } from "./session/currentSession.decorator";
import { SessionIdentity } from "./session/sessionAccessToken.service";

@Controller("api/me")
export class MeController {
  constructor(private readonly currentUser: CurrentUserService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  me(@CurrentSession() session: SessionIdentity): Promise<CurrentUserDto> {
    return this.currentUser.load(session.userId);
  }
}
