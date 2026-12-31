export type ComponentAuthorization =
  | { scopes: readonly string[] }
  | {
      scopes?: readonly string[];
      bot: {
        permissions: readonly string[];
        gatewayIntents: readonly string[];
      };
    }
  | {
      repositoryPermissions:
        { issues: "read" | "write" } | { pullRequests: "read" };
    };

type ServiceAuthorization =
  | {
      authorization: "oauth2";
      connection: "oauth2";
      components: Readonly<Record<string, ComponentAuthorization>>;
    }
  | { authorization: "serverApiKey" | "none"; connection: "none" };

const DISCORD_MESSAGE_AUTHORIZATION = {
  bot: {
    permissions: ["VIEW_CHANNEL"],
    gatewayIntents: ["GUILD_MESSAGES", "MESSAGE_CONTENT"],
  },
} as const;

const INSTAGRAM_BASIC_SCOPE = "instagram_business_basic";
const INSTAGRAM_COMMENT_SCOPES = [
  INSTAGRAM_BASIC_SCOPE,
  "instagram_business_manage_comments",
] as const;

// Le champ connection indique uniquement si l'utilisateur doit connecter son compte.
export const SERVICE_AUTHORIZATIONS = {
  github: {
    authorization: "oauth2",
    connection: "oauth2",
    components: {
      github_issue_opened: { repositoryPermissions: { issues: "read" } },
      github_issue_assigned_to_me: {
        repositoryPermissions: { issues: "read" },
      },
      github_review_requested: {
        repositoryPermissions: { pullRequests: "read" },
      },
      github_pull_request_merged: {
        repositoryPermissions: { pullRequests: "read" },
      },
      github_create_issue: { repositoryPermissions: { issues: "write" } },
      github_comment_on_issue_or_pr: {
        repositoryPermissions: { issues: "write" },
      },
    },
  },
  discord: {
    authorization: "oauth2",
    connection: "oauth2",
    components: {
      discord_message_posted: DISCORD_MESSAGE_AUTHORIZATION,
      discord_message_mentions_me: {
        ...DISCORD_MESSAGE_AUTHORIZATION,
        scopes: ["identify"],
      },
      discord_send_message: { scopes: ["webhook.incoming"] },
    },
  },
  google: {
    authorization: "oauth2",
    connection: "oauth2",
    components: {
      google_gmail_message_received: {
        scopes: ["https://www.googleapis.com/auth/gmail.readonly"],
      },
      google_calendar_event_approaching: {
        scopes: ["https://www.googleapis.com/auth/calendar.events.readonly"],
      },
      google_gmail_send_message: {
        scopes: ["https://www.googleapis.com/auth/gmail.send"],
      },
      google_calendar_create_event: {
        scopes: ["https://www.googleapis.com/auth/calendar.events.owned"],
      },
    },
  },
  instagram: {
    authorization: "oauth2",
    connection: "oauth2",
    components: {
      instagram_post_published: { scopes: [INSTAGRAM_BASIC_SCOPE] },
      instagram_comment_received: { scopes: INSTAGRAM_COMMENT_SCOPES },
      instagram_publish_photo: {
        scopes: [INSTAGRAM_BASIC_SCOPE, "instagram_business_content_publish"],
      },
      instagram_reply_to_comment: { scopes: INSTAGRAM_COMMENT_SCOPES },
    },
  },
  weather: { authorization: "none", connection: "none" },
  nasa: { authorization: "serverApiKey", connection: "none" },
} as const satisfies Readonly<Record<string, ServiceAuthorization>>;

export type ServiceId = keyof typeof SERVICE_AUTHORIZATIONS;
