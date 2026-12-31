import { Connector } from "../connector";
import { GOOGLE_SERVICE } from "./googleDeclaration";
import { GOOGLE_OAUTH } from "./googleOAuth";

export const GOOGLE_CONNECTOR: Connector = {
  service: GOOGLE_SERVICE,
  oauth: GOOGLE_OAUTH,
};
