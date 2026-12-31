import { Connector } from "../connector";
import { GITHUB_SERVICE } from "./githubDeclaration";
import { GITHUB_OAUTH } from "./githubOAuth";

export const GITHUB_CONNECTOR: Connector = {
  service: GITHUB_SERVICE,
  oauth: GITHUB_OAUTH,
};
