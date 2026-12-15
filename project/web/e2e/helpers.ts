import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";

const MAX_TAB_PRESSES = 50;
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export async function tabTo(page: Page, target: Locator): Promise<number> {
  for (let presses = 0; presses < MAX_TAB_PRESSES; presses += 1) {
    const isFocused = await target.evaluate(
      (element) => element === document.activeElement,
    );
    if (isFocused) {
      return presses;
    }
    await page.keyboard.press("Tab");
  }
  throw new Error("Element not reachable with the keyboard");
}

export async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations.map(
    (violation) => `${violation.id} (${String(violation.nodes.length)})`,
  );
}

export async function simulateAnonymousVisitor(page: Page) {
  await page.route("**/api/me", (route) =>
    route.fulfill({ status: 401, json: { code: "UNAUTHENTICATED" } }),
  );
  await page.route("**/api/auth/token", (route) =>
    route.fulfill({ status: 401, json: { code: "SESSION_EXPIRED" } }),
  );
}
