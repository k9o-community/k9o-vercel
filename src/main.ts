/**
 * k9o-vercel: install and webhook handling RETIRED.
 *
 * No extension holds a vendor credential at install, at rest or at use. The
 * Vercel integration's client secret, code exchange, access token and
 * webhook signing secret all belong to the platform, whose OAuth provider
 * registry does not offer a Vercel provider yet. Until it does, install and
 * webhook handling refuse rather than store a secret. Inbound webhooks are
 * verified by the gateway, not here.
 *
 * What remains is credential-free: the outbound seam (outbound.ts, no
 * operations: the package never called Vercel with the access token) and the
 * pure normaliser `normaliseVercelWebhook`, which performs NO signature check.
 */

import { ExtensionError, VercelErrorCode } from "./error.ts";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type DeploymentState =
  | "BUILDING"
  | "ERROR"
  | "INITIALIZING"
  | "QUEUED"
  | "READY"
  | "CANCELED";

export type VercelDeploymentEvent = {
  id: string;
  type:
    | "deployment.created"
    | "deployment.succeeded"
    | "deployment.failed"
    | "deployment.ready"
    | "deployment.canceled"
    | string;
  created_at_ms: number;
  deployment_id: string;
  deployment_url: string;
  vercel_project_id: string;
  project_name: string;
  state: DeploymentState | string;
  target?: "production" | "staging" | "preview" | string;
  meta?: Record<string, unknown>;
};

export type WebhookHandleResult =
  | { accepted: true; event: VercelDeploymentEvent }
  | { accepted: false; reason: string };

/** Why every credential-handling entry point refuses. */
export const RETIRED_MESSAGE =
  "Vercel install and webhook handling are retired until the platform's OAuth provider support is available. An extension may not hold a client secret, access token or webhook signing secret, so the integration code exchange and webhook verification must run in the platform, which does not offer them for Vercel yet.";

// Outbound seam (no operations; refuses by default).
export {
  refusingSender,
  VERCEL_API_ROLE,
  type AuthenticatedSender,
  type SenderRequest,
  type SenderResponse,
} from "./outbound.ts";

function retired(): ExtensionError {
  return new ExtensionError(VercelErrorCode.CREDENTIAL_BROKER_UNAVAILABLE, RETIRED_MESSAGE);
}

/** Retired: refuses. See RETIRED_MESSAGE. */
export async function install(..._args: unknown[]): Promise<never> {
  throw retired();
}

/** Retired: refuses. See RETIRED_MESSAGE. */
export async function completeInstall(..._args: unknown[]): Promise<never> {
  throw retired();
}

/** Retired: nothing is held, so there is nothing to clear. */
export function uninstall(): void {}

/** Retired: refuses. Signature verification runs in the gateway. */
export async function verifyVercelSignature(..._args: unknown[]): Promise<never> {
  throw retired();
}

/** Retired: refuses. At runtime the gateway verifies the webhook signature. */
export async function handleWebhook(..._args: unknown[]): Promise<never> {
  throw retired();
}

/**
 * normaliseVercelWebhook — parse an already-verified Vercel webhook body into
 * a normalised deployment event. Pure: performs NO signature check and holds
 * no secret; the gateway verifies before delivery.
 */
export function normaliseVercelWebhook(rawBody: string): WebhookHandleResult {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { accepted: false, reason: "invalid JSON body" };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { accepted: false, reason: "invalid JSON body" };
  }
  return { accepted: true, event: normaliseDeploymentEvent(parsed) };
}

function normaliseDeploymentEvent(raw: Record<string, unknown>): VercelDeploymentEvent {
  const data = (raw["payload"] as Record<string, unknown> | undefined) ?? raw;
  const deployment = (data["deployment"] as Record<string, unknown> | undefined) ?? {};
  const project = (data["project"] as Record<string, unknown> | undefined) ?? {};

  return {
    id: String(raw["id"] ?? ""),
    type: String(raw["type"] ?? ""),
    created_at_ms: Number(raw["createdAt"] ?? raw["created_at"] ?? Date.now()),
    deployment_id: String(deployment["id"] ?? ""),
    deployment_url: String(deployment["url"] ?? ""),
    vercel_project_id: String(project["id"] ?? deployment["projectId"] ?? ""),
    project_name: String(project["name"] ?? deployment["name"] ?? ""),
    state: String(deployment["state"] ?? "") as DeploymentState,
    ...(deployment["target"] ? { target: String(deployment["target"]) } : {}),
    ...(deployment["meta"] ? { meta: deployment["meta"] as Record<string, unknown> } : {}),
  };
}
