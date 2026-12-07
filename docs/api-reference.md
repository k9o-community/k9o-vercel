# Vercel API reference

Every export, declared route and error of Vercel. For orientation, see the [README](README.md).

The extension has no function and no handler for a request. Everything it offers is an export of the package `@k9o-ext/vercel` (entry point `src/main.ts`), called from your own code. A refusal is a thrown `ExtensionError` with a `code` and a `message`; it sets no HTTP status.

## Contents

1. [Exports](#1-exports)
2. [Routes](#2-routes)
3. [Tables](#3-tables)
4. [Schedules](#4-schedules)
5. [Settings](#5-settings)
6. [Events the extension writes](#6-events-the-extension-writes)
7. [Errors](#7-errors)

## 1. Exports

| Export | Kind | What it does |
|---|---|---|
| `normaliseVercelWebhook` | parser | [Parses a webhook body into an event.](#normalisevercelwebhook) |
| `install`, `completeInstall`, `verifyVercelSignature`, `handleWebhook` | refusal | Return a rejected promise with `VERCEL_CREDENTIAL_BROKER_UNAVAILABLE` for any arguments. |
| `uninstall` | no-op | Returns without effect. |
| `refusingSender` | sender | An object whose `send(role, request)` throws `VERCEL_CREDENTIAL_BROKER_UNAVAILABLE` and makes no network call. |
| `VERCEL_API_ROLE` | constant | The string `vercel-api`, the credential role name for Vercel API calls. |
| `RETIRED_MESSAGE` | constant | The message the refusals carry. |
| `AuthenticatedSender`, `SenderRequest`, `SenderResponse` | types | `send(role, request)` takes `{ method, url, headers?, body? }` and returns `{ status, headers, body }`. |

The extension defines no operation that uses a sender, so nothing calls Vercel.

### `normaliseVercelWebhook`

Parses the text of a deployment webhook body into one event.

| | |
|---|---|
| Called by | your code |
| Needs | nothing; it checks no signature |
| Idempotent | yes, except that `created_at_ms` is the time of the call when the body has no creation time |
| Limits | none |

**Input**: `normaliseVercelWebhook(rawBody)`

| Field | Type | Required | Default | Notes |
|---|---|---|---|---|
| `rawBody` | string | yes | | JSON text. It must parse to an object; an array, a number, a string, `true`, `false` and `null` are rejected. |

**Output**: `{ accepted: true, event }` or `{ accepted: false, reason }`.

| `event` field | Type | Notes |
|---|---|---|
| `id` | string | `id` of the body; empty when absent. |
| `type` | string | `type` of the body, such as `deployment.created`, `deployment.succeeded`, `deployment.failed`, `deployment.ready` or `deployment.canceled`. Any text passes. |
| `created_at_ms` | integer | `createdAt`, else `created_at`, of the body, converted with `Number`; else the time of the call in milliseconds since the epoch. A non-numeric value gives `NaN`. |
| `deployment_id` | string | `deployment.id`; empty when absent. |
| `deployment_url` | string | `deployment.url`; empty when absent. |
| `vercel_project_id` | string | `project.id`, else `deployment.projectId`; empty when absent. |
| `project_name` | string | `project.name`, else `deployment.name`; empty when absent. |
| `state` | string | `deployment.state`. The values the type names are `BUILDING`, `ERROR`, `INITIALIZING`, `QUEUED`, `READY` and `CANCELED`; any text passes, and it is empty when absent. |
| `target` | string | `deployment.target`, only when it is a non-empty value. Any text passes; the value is Vercel's name for the deployment target, such as `staging` or `preview`. |
| `meta` | object | `deployment.meta`, only when it is a non-empty value, unchanged. |

`deployment` and `project` are read from the body's `payload` member when it has one, and from the body itself otherwise. Every text field is converted with `String`.

| `reason` | Meaning |
|---|---|
| `invalid JSON body` | The text is not valid JSON, or the JSON is not an object. |

**Errors**: none thrown.

**Example**: `snippets/illustrative/quick-start.ts`

## 2. Routes

`openapi.yaml` declares these at `<gateway-url>/@<project-slug>/extensions/vercel/api` followed by the path. The manifest points its runtime API at that file and has no function, so no code in this repository answers them. The declared bodies are `application/json` objects with any fields; the declared answers are `200` with any object, or `4XX` and `5XX` with an error envelope.

| Route | Operation id | Handle method | Matching export |
|---|---|---|---|
| `POST /install` | `install` | `lifecycle.install` | `install` (refuses) |
| `POST /uninstall` | `uninstall` | `lifecycle.uninstall` | `uninstall` |
| `POST /oauth/complete` | `oauth_complete` | `lifecycle.completeOauth` | `completeInstall` (refuses) |
| `POST /webhook` | `webhook_receive` | `webhooks.receive` | `handleWebhook` (refuses); `normaliseVercelWebhook` parses a verified body |
| `GET /sync/status` | `sync_status` | `sync.status` | none |
| `GET /deployments` | `deployments_list` | `deployments.list` | none |
| `GET /deployments/{deployment_id}` | `deployments_get` | `deployments.get` | none |
| `POST /deployments/{deployment_id}/cancel` | `deployments_cancel` | `deployments.cancel` | none |

The extension holds no code for the last four routes: it does not list, read or cancel deployments and reports no sync status.

## 3. Tables

None. The extension declares no tables, no migrations and no grants.

## 4. Schedules

None.

## 5. Settings

None.

## 6. Events the extension writes

None.

## 7. Errors

Thrown as `ExtensionError` with `code` and `message`. None carries an HTTP status, `details` or a `reason`.

| Code | When | Retry |
|---|---|---|
| `VERCEL_CREDENTIAL_BROKER_UNAVAILABLE` | `install`, `completeInstall`, `verifyVercelSignature`, `handleWebhook`, or `refusingSender.send`. | No. |

The error envelope in `openapi.yaml` lists the codes `K9O_VALIDATION_ERROR`, `K9O_UNAUTHORIZED`, `K9O_FORBIDDEN`, `K9O_NOT_FOUND`, `K9O_RATE_LIMITED`, `K9O_BFF_INTERNAL_ERROR`, `K9O_WEBHOOK_SIGNATURE_INVALID`, `VERCEL_TOKEN_EXPIRED`, `VERCEL_RATE_LIMITED` and `VERCEL_DEPLOYMENT_NOT_FOUND`. The exports throw none of them.
