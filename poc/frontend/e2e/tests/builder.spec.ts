// Tests fonctionnels des prototypes de builder (W7 canvas, W8 liste d'étapes),
// joués contre les deux candidats retenus pour les prototypes.
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { tabTo } from "./helpers";

const FORMS = [
  { id: "W8", name: "liste d’étapes", path: "/#/liste" },
  { id: "W7", name: "canvas", path: "/#/canvas" },
] as const;

type Step = { id: string; params: Record<string, string> };
type Definition = { yes: Step[]; no: Step[] };

test.beforeEach(({}, testInfo) => {
  test.skip(!["react", "vue"].includes(testInfo.project.name), "prototypes de builder : React et Vue seulement");
});

/** Nœud dessiné par React Flow ou Vue Flow (les arêtes portent aussi un data-id). */
const canvasNode = (page: Page, id: string) =>
  page.locator(id ? `.react-flow__node[data-id="${id}"], .vue-flow__node[data-id="${id}"]` : ".react-flow__node, .vue-flow__node");

const definition = async (page: Page): Promise<Definition> =>
  JSON.parse((await page.getByTestId("definition").textContent()) ?? "{}");

async function open(page: Page, path: string, name: string) {
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] };
    w.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => w.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: `Builder : ${name}` })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter (si vrai)" })).toBeVisible();
}

for (const form of FORMS) {
  test.describe(`${form.id} : ${form.name}`, () => {
    test.beforeEach(({ page }) => open(page, form.path, form.name));

    test("aucune violation de la CSP stricte", async ({ page }) => {
      expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
    });

    test("axe ne relève aucune violation WCAG A et AA", async ({ page }) => {
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations.map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);
    });

    test("la chaîne se construit au clavier seul", async ({ page }) => {
      const presses: number[] = [];
      presses.push(await tabTo(page, page.getByRole("button", { name: "Ajouter (si vrai)" })));
      await page.keyboard.press("Enter");

      if (form.id === "W7") {
        // Sur le canvas, le nouveau nœud est sélectionné au clavier pour ouvrir son éditeur.
        presses.push(await tabTo(page, canvasNode(page, "node_7")));
        await page.keyboard.press("Enter");
      }

      presses.push(await tabTo(page, page.getByLabel("text (node_7)", { exact: true })));
      await page.keyboard.type("Merci");
      presses.push(await tabTo(page, page.getByLabel("Donnée à insérer dans text (node_7)")));
      await page.keyboard.press("ArrowDown"); // {{ trigger.pr_title }}
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");

      presses.push(await tabTo(page, page.getByRole("button", { name: "Monter node_7" })));
      await page.keyboard.press("Enter");

      const w = await definition(page);
      expect(w.yes.map((s) => s.id)).toEqual(["node_2", "node_3", "node_4", "node_7", "node_5"]);
      expect(w.yes[3].params.text).toBe("Merci {{ trigger.pr_title }}");
      test.info().annotations.push({ type: "appuis sur Tab", description: presses.join(" + ") });
    });

    test("aucun maximum : 20 réactions de plus restent affichées et éditables", async ({ page }) => {
      const start = Date.now();
      for (let i = 0; i < 20; i++) await page.getByRole("button", { name: "Ajouter (si vrai)" }).click();
      const w = await definition(page);
      expect(w.yes.length + w.no.length).toBe(25);
      if (form.id === "W7") {
        await expect(canvasNode(page, "")).toHaveCount(27); // trigger + condition + 25 réactions
        // Le dernier nœud doit être réellement visible dans le canvas, pas seulement présent.
        const canvas = (await page.locator(".canvas").boundingBox())!;
        await expect(async () => {
          const node = (await canvasNode(page, "node_26").boundingBox())!;
          expect(node.y + node.height).toBeLessThanOrEqual(canvas.y + canvas.height);
        }).toPass();
        const zoom = await page.locator(".react-flow__viewport, .vue-flow__transformationpane").getAttribute("style");
        test.info().annotations.push({ type: "zoom", description: zoom?.match(/scale\(([\d.]+)\)/)?.[1] ?? "?" });
        await canvasNode(page, "node_26").click();
      }
      await expect(page.getByLabel("text (node_26)", { exact: true })).toBeVisible();
      test.info().annotations.push({ type: "durée (ms)", description: String(Date.now() - start) });
    });
  });
}
