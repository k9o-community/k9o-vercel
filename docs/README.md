# Vercel

Vercel parses the body of a Vercel deployment webhook into one typed event: event id and type, creation time, deployment id and URL, project id and name, deployment state, target and metadata. It holds no Vercel credential, verifies no signature and makes no call to the Vercel API, and it cannot be installed.

## Contents

1. [Quick start](#1-quick-start)
2. [What it does and does not do](#2-what-it-does-and-does-not-do)
3. [Requirements](#3-requirements)
4. [Install and configure](#4-install-and-configure)
5. [Troubleshooting](#5-troubleshooting)
6. [What it stores and where it sends data](#6-what-it-stores-and-where-it-sends-data)
7. [Limits](#7-limits)
8. [Placeholders](#8-placeholders)
9. [Where to go next](#9-where-to-go-next)

## 1. Quick start

1. Import `normaliseVercelWebhook` from the package `@k9o-ext/vercel`. There is nothing to install in a project and nothing to configure ([section 4](#4-install-and-configure)).
2. Receive the Vercel deployment webhook in your own code and verify it there.
3. Pass the raw body text to `normaliseVercelWebhook`.

Parse the body of a deployment webhook that your own code has received and verified. The call is an export of the package, not a request to the platform.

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

An accepted body returns `{ accepted: true, event }`. `event` always holds `id`, `type`, `created_at_ms`, `deployment_id`, `deployment_url`, `vercel_project_id`, `project_name` and `state`; a text field the body lacks is an empty string, and `created_at_ms` is the time of the call. `target` and `meta` appear only when the deployment carries them.

## 2. What it does and does not do

It does:

- Parse a JSON text into a deployment event with `normaliseVercelWebhook`. A body that is not a JSON object is returned as `{ accepted: false, reason: "invalid JSON body" }`, not thrown.
- Expose the shape of an authenticated sender (`AuthenticatedSender`, `refusingSender`) and the credential role name `vercel-api`.

It does not:

- Install. `install`, `completeInstall`, `verifyVercelSignature` and `handleWebhook` throw `VERCEL_CREDENTIAL_BROKER_UNAVAILABLE`.
- Receive webhooks or check the `x-vercel-signature` header. It declares no webhook ingress and no hooks. Verify a delivery before you pass its body in.
- Call Vercel. It defines no Vercel operation, and the default sender throws before any network call.
- Serve a route. The manifest names `openapi.yaml`, which declares eight routes, but the extension has no function and no code in the repository handles a request at those paths.
- Hold a client secret, an access token or a webhook signing secret, run the OAuth code exchange, or run a schedule.
- Store anything. It declares no tables and requests no permissions.
- Check that a field has a known value. `type` and `state` are copied as text, so a value Vercel adds later passes through.

`openapi.yaml` declares `POST /install`, `POST /uninstall`, `POST /oauth/complete`, `POST /webhook`, `GET /sync/status`, `GET /deployments`, `GET /deployments/{deployment_id}` and `POST /deployments/{deployment_id}/cancel` at `<gateway-url>/@<project-slug>/extensions/vercel/api` followed by the path, for example `<gateway-url>/@<project-slug>/extensions/vercel/api/install`. Nothing handles them, so a call to those paths is not answered by this code. What the code serves is a set of exports of `src/main.ts`, listed in the [API reference](api-reference.md#1-exports).

## 3. Requirements

- Bun to run its tests. The package name is `@k9o-ext/vercel` and its entry point is `src/main.ts`.
- The raw text of a Vercel deployment webhook body, delivered to your own code and verified there. The extension needs no credential, plan feature or Vercel account, and the example does not use `@k9o/core`.

## 4. Install and configure

There is nothing to install or configure. The extension declares no settings, no secrets and no `requires` entry, and its install entry points throw `VERCEL_CREDENTIAL_BROKER_UNAVAILABLE`.

## 5. Troubleshooting

| You see | Cause | Fix |
|---|---|---|
| `{ accepted: false, reason: "invalid JSON body" }` | The text is not JSON, or it is JSON but not an object (an array, a number, `null`). | Pass the raw body text of a deployment webhook. |
| Empty `deployment_id`, `project_name` or `state` | The body has no `deployment` or `project` object, in the body or in its `payload` member. | Pass the whole body, not a part of it. |
| `VERCEL_CREDENTIAL_BROKER_UNAVAILABLE` | You called an install, signature or webhook entry point, or the default sender. | None. These refuse. |
| A request to a path in `openapi.yaml` gets no answer from this extension | No function serves it. | Call the exports instead. |

## 6. What it stores and where it sends data

Stores: nothing. It declares no tables, no migrations and no grants.

Sends: nothing. No export makes a network call, and the default sender throws before one.

## 7. Limits

| Limit | Value |
|---|---|
| Body size | none set by the extension |
| Event fields returned | 8 always, 2 (`target`, `meta`) when present |

## 8. Placeholders

| Placeholder | Meaning |
|---|---|
| `<gateway-url>`, `<project-slug>` | The project's gateway URL and slug. |
| `<path>` | A request path you pass to a sender. The extension defines none. |

## 9. Where to go next

- [Usage guide](usage-guide.md): parse a webhook body, handle a rejected body, see the refusals.
- [API reference](api-reference.md): every export, route and error.
