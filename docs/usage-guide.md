# Vercel usage guide

Tasks, in the order you do them. The exports are in the [API reference](api-reference.md); the placeholders are in the [README](README.md#8-placeholders). Every snippet imports from the package `@k9o-ext/vercel`. The extension serves no route, so each task calls an export from your own code.

## Contents

1. [Parse a deployment webhook body](#1-parse-a-deployment-webhook-body)
2. [Handle a body that is not accepted](#2-handle-a-body-that-is-not-accepted)
3. [See the install and sender refusals](#3-see-the-install-and-sender-refusals)

## 1. Parse a deployment webhook body

**Goal**: turn the raw body of a Vercel deployment webhook into one typed event.

**Before you start**: your own code receives the delivery and verifies it. The extension receives no webhook and checks no signature. You have the body as text, before any parsing.

1. Call `normaliseVercelWebhook(rawBody)` with the body text.
2. Read `result.event` when `result.accepted` is `true`.

`snippets/illustrative/quick-start.ts`

Illustrative: shows the shape of the call. Replace the placeholders for your project.

```ts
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
```

**Check**: `event.id` and `event.type` come from the top of the body, for example `deployment.created`. `deployment_id`, `deployment_url` and `state` come from the `deployment` object, and `vercel_project_id` and `project_name` from the `project` object, falling back to `deployment.projectId` and `deployment.name`. When the body has a `payload` member, those objects are read from it; otherwise from the body itself. `created_at_ms` is `createdAt`, else `created_at`, else the time of the call. `target` and `meta` are present only when the deployment has a non-empty value for them.

**When it goes wrong**:

- A `state` or `type` you did not expect: the values are copied as text, not checked. Compare them in your code.
- Empty `deployment_id`: the body has no `deployment` object. Pass the whole body.

**Next**: [handle a body that is not accepted](#2-handle-a-body-that-is-not-accepted).

## 2. Handle a body that is not accepted

**Goal**: tell a body the extension cannot parse from one it can.

**Before you start**: you have the call from task 1.

1. Test `result.accepted`. When it is `false`, `result.reason` is `invalid JSON body`.

The snippet in task 1 shows both branches. The call never throws for a bad body.

**Check**: the text `not json`, the text `[]`, the text `null` and the text `5` each return `{ accepted: false, reason: "invalid JSON body" }`. The text `{}` is accepted, with empty text fields and `created_at_ms` set to the time of the call.

**When it goes wrong**: an empty event from an accepted body means the body was not a deployment webhook. The extension does not check the event type, so check `event.type` yourself.

**Next**: [see the install and sender refusals](#3-see-the-install-and-sender-refusals).

## 3. See the install and sender refusals

**Goal**: know what `install`, `completeInstall`, `verifyVercelSignature`, `handleWebhook` and the default sender do.

1. Call any of the four entry points, with any arguments.

`snippets/illustrative/install-refuses.ts`

Illustrative: shows the shape of the call. Replace the placeholders for your project.

```ts
// Install, authorization callback and webhook entry points refuse. Each throws VERCEL_CREDENTIAL_BROKER_UNAVAILABLE.

import { install } from "@k9o-ext/vercel";

try {
  await install();
} catch (error) {
  const code = error instanceof Error && "code" in error ? String(error.code) : "UNKNOWN";
  console.error(code); // VERCEL_CREDENTIAL_BROKER_UNAVAILABLE
}
```

2. Call `refusingSender.send(role, request)`.

`snippets/illustrative/send-refuses.ts`

Illustrative: shows the shape of the call. Replace the placeholders for your project.

```ts
// The default sender refuses every request and makes no network call.

import { refusingSender, VERCEL_API_ROLE } from "@k9o-ext/vercel";

try {
  await refusingSender.send(VERCEL_API_ROLE, { method: "GET", url: "<path>" });
} catch (error) {
  const code = error instanceof Error && "code" in error ? String(error.code) : "UNKNOWN";
  console.error(code); // VERCEL_CREDENTIAL_BROKER_UNAVAILABLE
}
```

**Check**: each throws `VERCEL_CREDENTIAL_BROKER_UNAVAILABLE`, and the sender makes no network request. `uninstall()` returns without effect, because nothing is held.

**When it goes wrong**: nothing here can succeed. To react to deployment events, deliver the webhook to your own code and use [task 1](#1-parse-a-deployment-webhook-body).
