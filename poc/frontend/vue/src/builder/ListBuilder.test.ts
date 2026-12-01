// Tests unitaires du builder en liste, sur le workflow de référence.
import { cleanup, render, screen, within } from "@testing-library/vue";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { defineComponent, h, ref } from "vue";
import about from "../../../shared/about.json";
import { referenceWorkflow, type Workflow } from "../../../shared/builder/workflow";
import type { Catalogue } from "../api";
import ListBuilder from "./ListBuilder.vue";

const catalogue = about as Catalogue;
let current: Workflow;

const Harness = defineComponent(() => {
  const workflow = ref(referenceWorkflow());
  const onChange = (next: Workflow) => {
    current = next;
    workflow.value = next;
  };
  return () => h(ListBuilder, { workflow: workflow.value, catalogue, onChange });
});

afterEach(cleanup);

test("ajoute une réaction dans la branche vraie", async () => {
  render(Harness);
  await userEvent.click(screen.getByRole("button", { name: "Ajouter (si vrai)" }));
  expect(current.yes.map((s) => s.id)).toEqual(["node_2", "node_3", "node_4", "node_5", "node_7"]);
});

test("ne propose que les données des nœuds antérieurs", () => {
  render(Harness);
  const step = screen.getByRole("article", { name: /node_4/ });
  const options = within(step).getAllByRole("option").map((o) => (o as HTMLOptionElement).value);
  expect(options).toContain("{{ node_3.event_url }}");
  expect(options).not.toContain("{{ node_5.message_id }}");
});

test("insère la donnée choisie dans le paramètre", async () => {
  render(Harness);
  const step = screen.getByRole("article", { name: /node_6/ });
  await userEvent.clear(within(step).getByLabelText("text (node_6)"));
  await userEvent.selectOptions(within(step).getByLabelText("Donnée à insérer dans text (node_6)"), "{{ trigger.pr_url }}");
  await userEvent.click(within(step).getByRole("button", { name: "Insérer dans text (node_6)" }));
  expect(current.no[0].params.text).toBe("{{ trigger.pr_url }}");
});
