import type { Branch, Workflow } from "../../../shared/builder/workflow";
import type { Catalogue } from "../api";
import { AddReaction, ConditionEditor, StepEditor } from "./editors";

interface Props {
  workflow: Workflow;
  catalogue: Catalogue;
  onChange: (workflow: Workflow) => void;
}

/** Forme « liste d'étapes » (W8) : le workflow se lit de haut en bas, la condition ouvre deux colonnes. */
export default function ListBuilder(props: Props) {
  const { workflow } = props;
  const branch = (name: Branch, title: string) => (
    <section aria-labelledby={`${name}-title`}>
      <h3 id={`${name}-title`}>{title}</h3>
      <ol className="steps">
        {workflow[name].map((step) => (
          <li key={step.id}>
            <StepEditor {...props} step={step} />
          </li>
        ))}
      </ol>
      <AddReaction {...props} branch={name} />
    </section>
  );

  return (
    <div className="steps">
      <section aria-labelledby="trigger-title">
        <h2 id="trigger-title">Déclencheur</h2>
        <StepEditor {...props} step={workflow.trigger} />
      </section>
      {branch("main", "Réactions avant la condition")}
      <ConditionEditor {...props} />
      <div className="branches">
        {branch("yes", "Si la condition est vraie")}
        {branch("no", "Si la condition est fausse")}
      </div>
    </div>
  );
}
