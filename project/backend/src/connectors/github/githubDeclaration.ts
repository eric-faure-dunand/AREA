import { ParamDeclaration, ServiceDeclaration } from "../connectorContract";

/** Longueur maximale d'un titre d'issue GitHub. */
const ISSUE_TITLE_MAX_LENGTH = 256;
/** Longueur maximale du corps d'une issue ou d'un commentaire GitHub. */
const BODY_MAX_LENGTH = 65_536;
/** Propriétaire (39 caractères), barre oblique et nom du dépôt (100 caractères). */
const REPOSITORY_MAX_LENGTH = 140;

/** Dépôt `propriétaire/nom` surveillé : une Action surveille un seul dépôt. */
const WATCHED_REPOSITORY: ParamDeclaration = {
  name: "repository",
  type: "string",
  required: true,
  acceptsReferences: false,
  label: { fr: "Dépôt (propriétaire/nom)", en: "Repository (owner/name)" },
  maxLength: REPOSITORY_MAX_LENGTH,
};

/** Dépôt cible d'une REAction, qui peut venir d'une étape précédente. */
const TARGET_REPOSITORY: ParamDeclaration = {
  ...WATCHED_REPOSITORY,
  acceptsReferences: true,
};

const ISSUE_NUMBER = {
  key: "issue_number",
  type: "number",
  label: { fr: "Numéro de l'issue", en: "Issue number" },
} as const;
const ISSUE_TITLE = {
  key: "issue_title",
  type: "string",
  label: { fr: "Titre de l'issue", en: "Issue title" },
} as const;
const ISSUE_URL = {
  key: "issue_url",
  type: "string",
  label: { fr: "Lien de l'issue", en: "Issue link" },
} as const;
const PR_NUMBER = {
  key: "pr_number",
  type: "number",
  label: { fr: "Numéro de la PR", en: "Pull request number" },
} as const;
const PR_TITLE = {
  key: "pr_title",
  type: "string",
  label: { fr: "Titre de la PR", en: "Pull request title" },
} as const;
const PR_URL = {
  key: "pr_url",
  type: "string",
  label: { fr: "Lien de la PR", en: "Pull request link" },
} as const;
const AUTHOR = {
  key: "author",
  type: "string",
  label: { fr: "Auteur", en: "Author" },
} as const;
const BASE_BRANCH = {
  key: "base_branch",
  type: "string",
  label: { fr: "Branche cible", en: "Base branch" },
} as const;
const REPOSITORY = {
  key: "repository",
  type: "string",
  label: { fr: "Dépôt", en: "Repository" },
} as const;

/**
 * GitHub : une GitHub App avec autorisation de l'utilisateur (C3). Ses
 * permissions de dépôt sont celles de C2 ; l'installation choisit les dépôts.
 */
export const GITHUB_SERVICE: ServiceDeclaration = {
  id: "github",
  name: { fr: "GitHub", en: "GitHub" },
  description: {
    fr: "Hébergement de code : issues, pull requests et commentaires.",
    en: "Code hosting: issues, pull requests and comments.",
  },
  actions: [
    {
      id: "github_issue_opened",
      name: { fr: "Nouvelle issue", en: "New issue" },
      description: {
        fr: "Une issue est ouverte dans le dépôt.",
        en: "An issue is opened in the repository.",
      },
      params: [WATCHED_REPOSITORY],
      publishes: [ISSUE_NUMBER, ISSUE_TITLE, ISSUE_URL, AUTHOR, REPOSITORY],
    },
    {
      id: "github_issue_assigned_to_me",
      name: { fr: "Issue qui m'est assignée", en: "Issue assigned to me" },
      description: {
        fr: "Une issue du dépôt vous est assignée.",
        en: "An issue in the repository is assigned to you.",
      },
      params: [WATCHED_REPOSITORY],
      publishes: [ISSUE_NUMBER, ISSUE_TITLE, ISSUE_URL, REPOSITORY],
    },
    {
      id: "github_review_requested",
      name: { fr: "Review demandée", en: "Review requested" },
      description: {
        fr: "Votre review est demandée sur une PR du dépôt.",
        en: "Your review is requested on a pull request in the repository.",
      },
      params: [WATCHED_REPOSITORY],
      publishes: [PR_NUMBER, PR_TITLE, PR_URL, AUTHOR, BASE_BRANCH],
    },
    {
      id: "github_pull_request_merged",
      name: { fr: "PR fusionnée", en: "Pull request merged" },
      description: {
        fr: "Une PR du dépôt est fusionnée, vers la branche choisie s'il y en a une.",
        en: "A pull request in the repository is merged, into the chosen branch if any.",
      },
      params: [
        WATCHED_REPOSITORY,
        {
          name: "base_branch",
          type: "string",
          required: false,
          acceptsReferences: false,
          label: { fr: "Branche cible", en: "Base branch" },
          maxLength: 255,
        },
      ],
      publishes: [PR_NUMBER, PR_TITLE, PR_URL, BASE_BRANCH, AUTHOR],
    },
  ],
  reactions: [
    {
      id: "github_create_issue",
      name: { fr: "Créer une issue", en: "Create an issue" },
      description: {
        fr: "Crée une issue dans le dépôt.",
        en: "Creates an issue in the repository.",
      },
      params: [
        TARGET_REPOSITORY,
        {
          name: "title",
          type: "string",
          required: true,
          acceptsReferences: true,
          label: { fr: "Titre", en: "Title" },
          maxLength: ISSUE_TITLE_MAX_LENGTH,
        },
        {
          name: "body",
          type: "text",
          required: false,
          acceptsReferences: true,
          label: { fr: "Description", en: "Description" },
          maxLength: BODY_MAX_LENGTH,
        },
      ],
      publishes: [ISSUE_NUMBER, ISSUE_URL],
    },
    {
      id: "github_comment_on_issue_or_pr",
      name: {
        fr: "Commenter une issue ou une PR",
        en: "Comment on an issue or a pull request",
      },
      description: {
        fr: "Publie un commentaire sur l'issue ou la PR désignée par son numéro.",
        en: "Posts a comment on the issue or pull request with this number.",
      },
      params: [
        TARGET_REPOSITORY,
        {
          name: "number",
          type: "number",
          required: true,
          acceptsReferences: true,
          label: {
            fr: "Numéro de l'issue ou de la PR",
            en: "Issue or pull request number",
          },
          min: 1,
        },
        {
          name: "text",
          type: "text",
          required: true,
          acceptsReferences: true,
          label: { fr: "Commentaire", en: "Comment" },
          maxLength: BODY_MAX_LENGTH,
        },
      ],
      publishes: [],
    },
  ],
};
