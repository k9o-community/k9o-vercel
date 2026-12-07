/**
 * k9o-vercel — credential seam for outbound Vercel REST calls.
 *
 * No code in this file reads, stores, decrypts or forwards a vendor
 * credential. A request is handed to an injected `AuthenticatedSender`
 * which mirrors the platform oracle verb `authenticated_send(role, request)`:
 * the extension builds the canonical request (method, path-relative url,
 * non-secret headers, body); the platform attaches the credential inside its
 * own boundary, sends to the destination the install binds (never one the
 * extension names), and returns only the downstream response.
 *
 * That verb is not extension-callable yet, so the production default
 * (`refusingSender`) refuses every call with
 * VERCEL_CREDENTIAL_BROKER_UNAVAILABLE. It performs no network I/O.
 *
 * Operations: NONE. Before the migration this package never called Vercel
 * with the access token it obtained (it only encrypted it), so there is no
 * vendor operation to convert. None has been invented.
 */

import { VercelErrorCode, ExtensionError } from "./error.ts";

/** Credential role the install descriptor will bind for Vercel API calls. */
export const VERCEL_API_ROLE = "vercel-api";

export type SenderRequest = {
  method: string;
  /**
   * Path-relative request target. The destination host is bound by the
   * install; a sender must ignore any host.
   */
  url: string;
  headers?: Record<string, string>;
  body?: string;
};

export type SenderResponse = {
  status: number;
  headers: Record<string, string>;
  body: string;
};

/** Mirrors the oracle verb `authenticated_send(role, request)`. */
export interface AuthenticatedSender {
  send(role: string, request: SenderRequest): Promise<SenderResponse>;
}

/** Production default: refuses until the platform verb exists. */
export const refusingSender: AuthenticatedSender = {
  async send(): Promise<SenderResponse> {
    throw new ExtensionError(
      VercelErrorCode.CREDENTIAL_BROKER_UNAVAILABLE,
      "Vercel calls require the platform's authenticated-send verb, which is not available yet. " +
        "No request was made.",
    );
  },
};
