// Éditeurs communs aux deux formes de builder : une réaction, la condition, l'ajout d'une réaction.
import { useState } from "react";
import {
  addReaction,
  type Branch,
  findComponent,
  keysBefore,
  moveStep,
  OPERATORS,
  removeStep,
  setCondition,
  setParam,
  type Step,
  stepLabel,
  type Workflow,
} from "../../../shared/builder/workflow";
import type { Catalogue } from "../api";

interface EditorProps {
  workflow: Workflow;
  catalogue: Catalogue;
  onChange: (workflow: Workflow) => void;
}

const BRANCH_NAMES: Record<Branch, string> = { main: "chaîne principale", yes: "si vrai", no: "si faux" };

/** Liste déroulante + bouton : une flèche du clavier ne doit pas insérer la donnée. */
function InsertKey({ options, target, onInsert }: { options: { ref: string; label: string }[]; target: string; onInsert: (ref: string) => void }) {
  const [choice, setChoice] = useState(options[0]?.ref ?? "");
  if (options.length === 0) return null;
  return (
    <div className="insert">
      <label>
        Donnée à insérer dans {target}
        <select value={choice} onChange={(e) => setChoice(e.target.value)}>
          {options.map((o) => (
            <option key={o.ref} value={o.ref}>{o.label}</option>
          ))}
        </select>
      </label>
      <button type="button" onClick={() => onInsert(choice)}>Insérer dans {target}</button>
    </div>
  );
}

export function StepEditor({ workflow, catalogue, onChange, step }: EditorProps & { step: Step }) {
  const component = findComponent(catalogue, step.component);
  const label = stepLabel(catalogue, step);
  const keys = keysBefore(workflow, step.id, catalogue);
  return (
    <article className="step" aria-labelledby={`${step.id}-title`}>
      <h4 id={`${step.id}-title`}>{step.id} · {label}</h4>
      {component.params.map((param) => {
        const value = step.params[param.name] ?? "";
        const target = `${param.name} (${step.id})`;
        return (
          <div className="param" key={param.name}>
            <label>
              {target}
              <input value={value} onChange={(e) => onChange(setParam(workflow, step.id, param.name, e.target.value))} />
            </label>
            <InsertKey
              options={keys}
              target={target}
              onInsert={(ref) => onChange(setParam(workflow, step.id, param.name, `${value} ${ref}`.trim()))}
            />
          </div>
        );
      })}
      {step.id !== "trigger" && (
        <div className="step-actions">
          <button type="button" onClick={() => onChange(moveStep(workflow, step.id, -1))}>Monter {step.id}</button>
          <button type="button" onClick={() => onChange(moveStep(workflow, step.id, 1))}>Descendre {step.id}</button>
          <button type="button" onClick={() => onChange(removeStep(workflow, step.id))}>Supprimer {step.id}</button>
        </div>
      )}
    </article>
  );
}

export function ConditionEditor({ workflow, catalogue, onChange }: EditorProps) {
  const condition = workflow.condition;
  if (!condition) return null;
  const keys = keysBefore(workflow, condition.id, catalogue);
  return (
    <section className="condition" aria-labelledby="condition-title">
      <h3 id="condition-title">{condition.id} · Condition</h3>
      <label>
        Valeur testée
        <select value={condition.left} onChange={(e) => onChange(setCondition(workflow, { left: e.target.value }))}>
          {keys.map((k) => (
            <option key={k.ref} value={k.ref}>{k.label}</option>
          ))}
        </select>
      </label>
      <label>
        Opérateur
        <select
          value={condition.operator}
          onChange={(e) => onChange(setCondition(workflow, { operator: e.target.value as (typeof OPERATORS)[number] }))}
        >
          {OPERATORS.map((op) => (
            <option key={op} value={op}>{op}</option>
          ))}
        </select>
      </label>
      <label>
        Valeur attendue
        <input value={condition.right} onChange={(e) => onChange(setCondition(workflow, { right: e.target.value }))} />
      </label>
    </section>
  );
}

export function AddReaction({ workflow, catalogue, onChange, branch }: EditorProps & { branch: Branch }) {
  const reactions = catalogue.services.flatMap((s) => s.reactions.map((r) => ({ ...r, service: s.name })));
  const [choice, setChoice] = useState(reactions[0]?.id ?? "");
  return (
    <div className="add-reaction">
      <label>
        REAction à ajouter ({BRANCH_NAMES[branch]})
        <select value={choice} onChange={(e) => setChoice(e.target.value)}>
          {reactions.map((r) => (
            <option key={r.id} value={r.id}>{r.service} · {r.name}</option>
          ))}
        </select>
      </label>
      <button type="button" onClick={() => onChange(addReaction(workflow, branch, findComponent(catalogue, choice)))}>
        Ajouter ({BRANCH_NAMES[branch]})
      </button>
    </div>
  );
}
