// Install, authorization callback and webhook entry points refuse. Each throws VERCEL_CREDENTIAL_BROKER_UNAVAILABLE.

import { install } from "@k9o-ext/vercel";

try {
  await install();
} catch (error) {
  const code = error instanceof Error && "code" in error ? String(error.code) : "UNKNOWN";
  console.error(code); // VERCEL_CREDENTIAL_BROKER_UNAVAILABLE
}
