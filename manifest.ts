/**
 * k9o-vercel — Vercel connector, NOT INSTALLABLE in this version.
 *
 * Pattern B: Vercel Integration model.
 *   - OAuth-2 authorization-code grant
 *   - Webhook events for deployment lifecycle (created / succeeded / failed / ready)
 *   - Webhook signature: HMAC-SHA1 hex in `x-vercel-signature` header
 *   - Integration uses team-scoped access tokens
 *
 * Use cases (top of catalogue advisory): PR merged → wait for
 * deployment.ready → trigger post-deploy validation Pathmaker Workflow.
 * Or: deployment.failed → page on-call via PagerDuty (cross-extension comp).
 *
 * RETIRED: an extension holds no vendor
 * credential. The client secret, the code exchange, the access token and the
 * webhook signing secret are no longer accepted, exchanged or stored here;
 * install and webhook handling refuse with VERCEL_CREDENTIAL_BROKER_UNAVAILABLE
 * and the gateway verifies webhooks. The package had no outbound Vercel call
 * using the access token, so src/outbound.ts holds only the authenticated-send
 * seam.
 *
 * PENDING platform support: no `requires` entry is declared because the
 * platform's OAuth provider registry (gateway extensions/oauth-provider-registry)
 * holds only `salesforce`. Needed:
 *   - role:     vercel-api
 *   - shape:    oauth2_authorization_code
 *   - provider: vercel
 *   - scopes:   none requested in code (the package had no authorize-URL
 *               builder; the Vercel Integration flow redirects back with
 *               `code` + `configurationId`, and the code exchange sent
 *               client_id, client secret, code and redirect_uri only).
 *   - vendor operations that would use the token: none existed at HEAD.
 * Webhook signature (HMAC-SHA1 hex, x-vercel-signature) is the gateway's
 * concern; this package keeps only the pure normaliser in src/main.ts.
 *
 * LAUNCH SCOPE: ships WITHOUT `hooks` and WITHOUT `webhookIngress` (the
 * validator refuses both for this package).
 *
 * The extension declares no tables, no migrations and no grants: no code in this version writes to a table, so it holds no data of its own.
 */

import type { Manifest } from "@k9o/extension-manifest";
import { MANIFEST_VERSION_V2_LAUNCH } from "@k9o/extension-manifest";

type ListingExtension = {
  listing: {
    tagline: string;
    summary: string;
    description: string;
    documentation_url?: string;
    appIconUrl?: string;
    bannerUrl?: string;
    previewUrls?: readonly string[];
    categories_secondary: readonly string[];
    keywords: readonly string[];
  };
};

export const manifest: Manifest & ListingExtension = {
  manifest_version: MANIFEST_VERSION_V2_LAUNCH,
  slug: "vercel",
  name: "Vercel",
  version: "1.0.6",
  publisher: {
    name: "Kilimanjaro",
    url: "https://kilimanjaro.dev"
  },
  description:
    "Normalises Vercel deployment webhook bodies into typed deployment events. Holds no Vercel credential and makes no Vercel API call.",
  permissions: [
    // No documents, collections, attributes or webhooks grants. This release ships no function, so nothing calls them; a webhook subscription needs a declared verification scheme and a handler first.
  ],
  surfaces: {
    console: null,
    runtime_api: { spec: "./openapi.yaml" },
    background_logic: {
      runtime_tier: "wasm",
    },
  },
  attribution: {
    built_by: "Kilimanjaro",
    function_category: "developer-tool",
  },
  listing: {
    documentation_url: "https://github.com/k9o-community/k9o-vercel/docs/",
    tagline: "Vercel deployment webhook event normaliser",
    summary: "Turns Vercel deployment webhook bodies into typed deployment events.",
    description: [
      "**Typed Vercel deployment events.** Parses the body of a Vercel deployment webhook into one event shape. The extension holds no Vercel credential, verifies no signature and makes no call to the Vercel API.",
      "",
      "- **Event fields** - event id and type, creation time, deployment id and URL, project id and name, deployment state",
      "- **Target and metadata** - production, staging or preview target and the deployment meta object, when present",
    ].join("\n"),

    categories_secondary: ["deployment", "developer-tools", "vercel"],
    keywords: ["vercel", "deployment", "webhook", "events"],
  },
};
