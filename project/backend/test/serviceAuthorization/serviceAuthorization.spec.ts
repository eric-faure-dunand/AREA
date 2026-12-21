import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { SERVICE_AUTHORIZATIONS } from "../../src/serviceAuthorization/serviceAuthorization";

describe("service authorization metadata", () => {
  it("uses one identifier for each selected service", () => {
    assert.deepEqual(Object.keys(SERVICE_AUTHORIZATIONS).sort(), [
      "discord",
      "github",
      "google",
      "instagram",
      "nasa",
      "weather",
    ]);
  });

  it("requires a user connection for exactly the OAuth2 services", () => {
    const connectedServiceIds = Object.entries(SERVICE_AUTHORIZATIONS)
      .filter(([, service]) => service.connection === "oauth2")
      .map(([serviceId]) => serviceId)
      .sort();

    assert.deepEqual(connectedServiceIds, [
      "discord",
      "github",
      "google",
      "instagram",
    ]);
  });

  it("uses granular GitHub App permissions for each component", () => {
    assert.deepEqual(SERVICE_AUTHORIZATIONS.github.components, {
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
    });
  });

  it("adds identity consent only for Discord mentions", () => {
    const messageAuthorization = {
      bot: {
        permissions: ["VIEW_CHANNEL"],
        gatewayIntents: ["GUILD_MESSAGES", "MESSAGE_CONTENT"],
      },
    };

    assert.deepEqual(SERVICE_AUTHORIZATIONS.discord.components, {
      discord_message_posted: messageAuthorization,
      discord_message_mentions_me: {
        ...messageAuthorization,
        scopes: ["identify"],
      },
      discord_send_message: { scopes: ["webhook.incoming"] },
    });
  });

  it("keeps the Google read and write scopes specific to each component", () => {
    assert.deepEqual(SERVICE_AUTHORIZATIONS.google.components, {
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
    });
  });

  it("adds Instagram publishing and comment permissions only where needed", () => {
    assert.deepEqual(SERVICE_AUTHORIZATIONS.instagram.components, {
      instagram_post_published: { scopes: ["instagram_business_basic"] },
      instagram_comment_received: {
        scopes: [
          "instagram_business_basic",
          "instagram_business_manage_comments",
        ],
      },
      instagram_publish_photo: {
        scopes: [
          "instagram_business_basic",
          "instagram_business_content_publish",
        ],
      },
      instagram_reply_to_comment: {
        scopes: [
          "instagram_business_basic",
          "instagram_business_manage_comments",
        ],
      },
    });
  });

  it("distinguishes the NASA server key from Open-Meteo's anonymous access", () => {
    assert.deepEqual(SERVICE_AUTHORIZATIONS.nasa, {
      authorization: "serverApiKey",
      connection: "none",
    });
    assert.deepEqual(SERVICE_AUTHORIZATIONS.weather, {
      authorization: "none",
      connection: "none",
    });
  });
});
