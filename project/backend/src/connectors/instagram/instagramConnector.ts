import { Connector } from "../connector";
import { INSTAGRAM_SERVICE } from "./instagramDeclaration";
import { INSTAGRAM_OAUTH } from "./instagramOAuth";

export const INSTAGRAM_CONNECTOR: Connector = {
  service: INSTAGRAM_SERVICE,
  oauth: INSTAGRAM_OAUTH,
};
