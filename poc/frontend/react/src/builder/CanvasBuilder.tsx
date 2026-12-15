import { type Edge, type Node, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect, useRef, useState } from "react";
import { stepLabel, type Workflow } from "../../../shared/builder/workflow";
import type { Catalogue } from "../api";
import { AddReaction, ConditionEditor, StepEditor } from "./editors";

interface Props {
  workflow: Workflow;
  catalogue: Catalogue;
  onChange: (workflow: Workflow) => void;
}

const ROW = 90;
// Le zoom minimal par défaut (0,5) ne permet pas d'afficher 25 réactions.
const MIN_ZOOM = 0.2;

/** Place les nœuds : chaîne principale au centre, branche vraie à gauche, fausse à droite. */
function layout(workflow: Workflow, catalogue: Catalogue) {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const add = (id: string, label: string, x: number, y: number, from?: string, edgeLabel?: string) => {
    nodes.push({ id, position: { x, y }, data: { label }, ariaLabel: label, connectable: false });
    if (from) edges.push({ id: `${from}-${id}`, source: from, target: id, label: edgeLabel });
  };

  add("trigger", `trigger · ${stepLabel(catalogue, workflow.trigger)}`, 220, 0);
  let last = "trigger";
  let y = ROW;
  for (const step of workflow.main) {
    add(step.id, `${step.id} · ${stepLabel(catalogue, step)}`, 220, y, last);
    last = step.id;
    y += ROW;
  }
  if (workflow.condition) {
    const c = workflow.condition;
    add(c.id, `${c.id} · condition ${c.left} ${c.operator} ${c.right}`, 220, y, last);
    for (const [branch, x, label] of [["yes", 0, "vrai"], ["no", 440, "faux"]] as const) {
      let previous = c.id;
      workflow[branch].forEach((step, i) => {
        add(step.id, `${step.id} · ${stepLabel(catalogue, step)}`, x, y + ROW * (i + 1), previous, i === 0 ? label : undefined);
        previous = step.id;
      });
    }
  }
  return { nodes, edges };
}

/**
 * Forme « canvas » (W7) : les nœuds sont dessinés et reliés automatiquement.
 * Le nœud sélectionné (clic, ou Tab puis Entrée) s'édite dans le panneau latéral.
 */
export default function CanvasBuilder(props: Props) {
  const { workflow, catalogue } = props;
  const [selected, setSelected] = useState<string | null>(null);
  const { nodes, edges } = layout(workflow, catalogue);
  const flow = useRef<{ fitView: () => unknown } | null>(null);

  // La vue est recadrée à chaque ajout ; sans cela, les nouveaux nœuds sortent du canvas.
  useEffect(() => {
    flow.current?.fitView();
  }, [nodes.length]);
  const step = [workflow.trigger, ...workflow.main, ...workflow.yes, ...workflow.no].find((s) => s.id === selected);

  return (
    <div className="canvas-layout">
      <div className="canvas">
        <ReactFlow
          nodes={nodes.map((n) => ({ ...n, selected: n.id === selected }))}
          edges={edges}
          // Clic, ou Tab puis Entrée : React Flow émet un changement « select ».
          onNodesChange={(changes) => {
            const chosen = changes.getByType("select").find((c) => c.selected);
            if (chosen) setSelected(chosen.id);
          }}
          nodesDraggable={false}
          nodesConnectable={false}
          minZoom={MIN_ZOOM}
          onInit={(instance) => (flow.current = instance)}
          fitView
        />
      </div>
      <aside className="panel" aria-label="Édition du nœud sélectionné">
        {selected === workflow.condition?.id ? (
          <ConditionEditor {...props} />
        ) : step ? (
          <StepEditor {...props} step={step} />
        ) : (
          <p>Sélectionnez un nœud pour l’éditer.</p>
        )}
        <AddReaction {...props} branch="main" />
        <AddReaction {...props} branch="yes" />
        <AddReaction {...props} branch="no" />
      </aside>
    </div>
  );
}
