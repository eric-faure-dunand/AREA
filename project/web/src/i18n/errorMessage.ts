import i18n from "i18next";
import type { ErrorDetail } from "../api/apiResult";

const UNKNOWN_ERROR_KEY = "errors.UNKNOWN";
const UNKNOWN_RULE_KEY = "validation.UNKNOWN";

export function errorMessageKey(code: string): string {
  const key = `errors.${code}`;
  return i18n.exists(key) ? key : UNKNOWN_ERROR_KEY;
}

export function validationMessageKey(rule: string | undefined): string {
  const key = `validation.${rule ?? ""}`;
  return rule !== undefined && i18n.exists(key) ? key : UNKNOWN_RULE_KEY;
}

export function fieldErrorKey(
  details: readonly ErrorDetail[],
  field: string,
): string | undefined {
  const detail = details.find((candidate) => candidate.field === field);
  return detail === undefined ? undefined : validationMessageKey(detail.rule);
}
