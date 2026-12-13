import i18n from "i18next";

const UNKNOWN_ERROR_KEY = "errors.UNKNOWN";

export function errorMessageKey(code: string): string {
  const key = `errors.${code}`;
  return i18n.exists(key) ? key : UNKNOWN_ERROR_KEY;
}
