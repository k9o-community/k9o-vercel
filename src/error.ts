/**
 * ExtensionError — typed error envelope.
 *
 * Extension-emitted errors carry a typed `VERCEL_*` code. Gateway-substrate
 * errors use the `K9O_*` prefix (this extension does not emit those).
 */

export class ExtensionError extends Error {
  constructor(
    public readonly code: string,
    message?: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message ?? code);
    this.name = "ExtensionError";
  }
}

/** VERCEL_* codes emitted by this package's credential-seam refusals. */
export const VercelErrorCode = {
  CREDENTIAL_BROKER_UNAVAILABLE: "VERCEL_CREDENTIAL_BROKER_UNAVAILABLE",
} as const;
