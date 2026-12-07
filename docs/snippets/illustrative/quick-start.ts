// Parse the body of a Vercel deployment webhook into one typed event.
// Pure function: it checks no signature, holds no secret and calls no API. Verify the delivery before you call it.

import { normaliseVercelWebhook } from "@k9o-ext/vercel";

const rawBody = process.env["VERCEL_WEBHOOK_BODY"] ?? "";

const result = normaliseVercelWebhook(rawBody);

if (result.accepted) {
  const event = result.event;
  console.log(event.id, event.type, event.created_at_ms);
  console.log(event.deployment_id, event.deployment_url, event.state, event.target);
  console.log(event.vercel_project_id, event.project_name);
} else {
  // The only reason is "invalid JSON body": the text is not JSON, or the JSON is not an object.
  console.error(result.reason);
}
