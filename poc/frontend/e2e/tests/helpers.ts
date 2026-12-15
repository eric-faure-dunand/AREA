import type { Locator, Page } from "@playwright/test";

/**
 * Appuie sur Tab jusqu'à ce que l'élément ait le focus : prouve qu'il est joignable
 * au clavier. Renvoie le nombre d'appuis nécessaires.
 */
export async function tabTo(page: Page, target: Locator, max = 400) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return i;
    await page.keyboard.press("Tab");
  }
  throw new Error("élément non atteint au clavier");
}
