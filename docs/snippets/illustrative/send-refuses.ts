// The default sender refuses every request and makes no network call.

import { refusingSender, VERCEL_API_ROLE } from "@k9o-ext/vercel";

try {
  await refusingSender.send(VERCEL_API_ROLE, { method: "GET", url: "<path>" });
} catch (error) {
  const code = error instanceof Error && "code" in error ? String(error.code) : "UNKNOWN";
  console.error(code); // VERCEL_CREDENTIAL_BROKER_UNAVAILABLE
}
