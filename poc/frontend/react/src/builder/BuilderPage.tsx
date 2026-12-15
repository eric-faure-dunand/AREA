import { lazy, Suspense, useEffect, useState } from "react";
import { referenceWorkflow, type Workflow } from "../../../shared/builder/workflow";
import { type Catalogue, loadCatalogue } from "../api";
import ListBuilder from "./ListBuilder";

// La bibliothèque de graphes n'est chargée que sur la page canvas.
const CanvasBuilder = lazy(() => import("./CanvasBuilder"));

/** Prototypes du builder (W7, W8), en français seulement : même workflow, même modèle. */
export default function BuilderPage({ form }: { form: "list" | "canvas" }) {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [workflow, setWorkflow] = useState<Workflow>(referenceWorkflow);

  useEffect(() => {
    loadCatalogue().then(setCatalogue);
  }, []);

  return (
    <div lang="fr">
      <h1>{form === "list" ? "Builder : liste d’étapes" : "Builder : canvas"}</h1>
      {!catalogue ? (
        <p>Chargement du catalogue…</p>
      ) : form === "list" ? (
        <ListBuilder workflow={workflow} catalogue={catalogue} onChange={setWorkflow} />
      ) : (
        <Suspense fallback={<p>Chargement du canvas…</p>}>
          <CanvasBuilder workflow={workflow} catalogue={catalogue} onChange={setWorkflow} />
        </Suspense>
      )}
      <details>
        <summary>Définition enregistrée</summary>
        <pre data-testid="definition">{JSON.stringify(workflow, null, 2)}</pre>
      </details>
    </div>
  );
}
