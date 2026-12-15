const HOME_PATH = "/";

export function safeReturnTo(value: string | null): string {
  if (value === null || !value.startsWith("/") || value.startsWith("//")) {
    return HOME_PATH;
  }
  return value;
}
