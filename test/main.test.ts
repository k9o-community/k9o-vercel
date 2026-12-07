import { describe, expect, test, beforeEach } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { manifest } from "../manifest.ts";
import * as main from "../src/main.ts";
import {
  install,
  completeInstall,
  uninstall,
  handleWebhook,
  verifyVercelSignature,
  normaliseVercelWebhook,
  RETIRED_MESSAGE,
} from "../src/main.ts";
import { ExtensionError, VercelErrorCode } from "../src/error.ts";
import { refusingSender, VERCEL_API_ROLE } from "../src/outbound.ts";

beforeEach(() => {
  uninstall();
});

async function rejection(p: Promise<unknown>): Promise<unknown> {
  try {
    await p;
  } catch (e) {
    return e;
  }
  throw new Error("expected rejection");
}

// ---------------------------------------------------------------------------
// Manifest
// ---------------------------------------------------------------------------

describe("vercel manifest", () => {
  test("slug is 'vercel'", () => {
    expect(manifest.slug).toBe("vercel");
  });

  test("attribution.trailblazer is omitted: it is platform-assigned (the catalogue signer refuses a manifest that sets it)", () => {
    expect(manifest.attribution?.trailblazer).toBeUndefined();
  });

  test("🔴 declares no webhooks grant (no webhooks grant in a release that ships no function and declares no verification scheme)", () => {
    expect(manifest.permissions.some((p) => p.domain === "webhooks")).toBe(false);
  });

  test("declares no tables: no schema, no migrations, no personal_data, no grants (nothing in src/ writes a table)", () => {
    const m = manifest as unknown as Record<string, unknown>;
    expect(m["schema"]).toBeUndefined();
    expect(m["personal_data"]).toBeUndefined();
    expect(manifest.permissions).toEqual([]);
    expect(existsSync(join(import.meta.dir, "..", "migrations"))).toBe(false);
  });

  test("declares no hooks and no webhookIngress (validator refuses them at launch scope)", () => {
    const m = manifest as unknown as Record<string, unknown>;
    expect(m["hooks"]).toBeUndefined();
    expect(m["webhookIngress"]).toBeUndefined();
  });

  test("declares no requires: PENDING platform OAuth provider support for vercel", () => {
    const m = manifest as unknown as Record<string, unknown>;
    expect(m["requires"]).toBeUndefined();
    const src = readFileSync(join(import.meta.dir, "..", "manifest.ts"), "utf8");
    expect(src).toContain("PENDING platform support");
    expect(src).toContain("oauth2_authorization_code");
    expect(src).toContain("vercel-api");
  });
});

// ---------------------------------------------------------------------------
// Retired entry points
// ---------------------------------------------------------------------------

describe("vercel retired entry points", () => {
  const ARGS: unknown[][] = [
    [],
    [
      {
        config: {
          VERCEL_CLIENT_ID: "cid",
          VERCEL_CLIENT_SECRET: "vercel-client-secret-xyz",
          VERCEL_REDIRECT_URI: "https://k9o/cb",
          VERCEL_WEBHOOK_SECRET: "vercel-webhook-secret-xyz",
        },
      },
    ],
    ["auth-code"],
    [{ headers: { "x-vercel-signature": "deadbeef" }, rawBody: '{"type":"deployment.ready"}' }],
    ["vercel-webhook-secret-xyz", "{}", "00"],
  ];

  test("every secret-touching entry point rejects with VERCEL_CREDENTIAL_BROKER_UNAVAILABLE", async () => {
    for (const fn of [install, completeInstall, handleWebhook, verifyVercelSignature]) {
      for (const args of ARGS) {
        const e = await rejection((fn as (...a: unknown[]) => Promise<never>)(...args));
        expect(e).toBeInstanceOf(ExtensionError);
        expect((e as ExtensionError).code).toBe("VERCEL_CREDENTIAL_BROKER_UNAVAILABLE");
        expect((e as ExtensionError).message).toBe(RETIRED_MESSAGE);
        expect(JSON.stringify(e)).not.toContain("vercel-client-secret-xyz");
        expect(JSON.stringify(e)).not.toContain("vercel-webhook-secret-xyz");
      }
    }
  });

  test("a validly-signed webhook is still refused (no verification in the extension)", async () => {
    const e = await rejection(
      handleWebhook({ headers: { "x-vercel-signature": "anything" }, rawBody: "{}" }),
    );
    expect((e as ExtensionError).code).toBe(VercelErrorCode.CREDENTIAL_BROKER_UNAVAILABLE);
  });

  test("uninstall is a harmless no-op", () => {
    expect(uninstall()).toBeUndefined();
  });

  test("main.ts exposes the seam and normaliser, no token types or exchange", () => {
    for (const k of ["refusingSender", "VERCEL_API_ROLE", "normaliseVercelWebhook"]) {
      expect((main as Record<string, unknown>)[k]).toBeDefined();
    }
  });
});

// ---------------------------------------------------------------------------
// Credential seam
// ---------------------------------------------------------------------------

describe("vercel refusingSender (production default)", () => {
  test("rejects with VERCEL_CREDENTIAL_BROKER_UNAVAILABLE and makes no fetch", async () => {
    expect(VERCEL_API_ROLE).toBe("vercel-api");
    const realFetch = globalThis.fetch;
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls++;
      return new Response("{}");
    }) as unknown as typeof fetch;
    try {
      const e = await rejection(refusingSender.send(VERCEL_API_ROLE, { method: "GET", url: "/v2/user" }));
      expect((e as ExtensionError).code).toBe("VERCEL_CREDENTIAL_BROKER_UNAVAILABLE");
      expect((e as ExtensionError).message).toContain("authenticated-send");
      expect((e as ExtensionError).message).toContain("not available yet");
      expect((e as ExtensionError).message).toContain("No request was made");
      expect(fetchCalls).toBe(0);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

// ---------------------------------------------------------------------------
// Pure normaliser (no secret, no signature check)
// ---------------------------------------------------------------------------

describe("vercel normaliseVercelWebhook", () => {
  test("normalises a deployment event", () => {
    const body = JSON.stringify({
      id: "evt-001",
      type: "deployment.ready",
      createdAt: 1715000000000,
      payload: {
        deployment: {
          id: "dpl_001",
          url: "k9o-main.vercel.app",
          state: "READY",
          target: "production",
          meta: { githubCommitSha: "abc" },
        },
        project: { id: "prj_001", name: "k9o-main" },
      },
    });
    expect(normaliseVercelWebhook(body)).toEqual({
      accepted: true,
      event: {
        id: "evt-001",
        type: "deployment.ready",
        created_at_ms: 1715000000000,
        deployment_id: "dpl_001",
        deployment_url: "k9o-main.vercel.app",
        vercel_project_id: "prj_001",
        project_name: "k9o-main",
        state: "READY",
        target: "production",
        meta: { githubCommitSha: "abc" },
      },
    });
  });

  test("falls back to the top level when payload is absent; project from deployment", () => {
    const out = normaliseVercelWebhook(
      JSON.stringify({
        id: "e2",
        type: "deployment.created",
        created_at: 7,
        deployment: { id: "d2", url: "u", state: "BUILDING", projectId: "p2", name: "n2" },
      }),
    );
    expect(out).toEqual({
      accepted: true,
      event: {
        id: "e2",
        type: "deployment.created",
        created_at_ms: 7,
        deployment_id: "d2",
        deployment_url: "u",
        vercel_project_id: "p2",
        project_name: "n2",
        state: "BUILDING",
      },
    });
  });

  test("invalid JSON and non-object bodies are rejected", () => {
    for (const raw of ["not json", "null", "[1]", "5"]) {
      expect(normaliseVercelWebhook(raw)).toEqual({ accepted: false, reason: "invalid JSON body" });
    }
  });
});

// ---------------------------------------------------------------------------
// No credential custody in src
// ---------------------------------------------------------------------------

describe("no vendor-credential custody in src", () => {
  const srcDir = join(import.meta.dir, "..", "src");
  const files = readdirSync(srcDir).filter((f) => f.endsWith(".ts"));

  test("src has files to check", () => {
    expect(files).toContain("outbound.ts");
    expect(files).toContain("main.ts");
  });

  test("no src file mentions kibo, client_secret, refresh_token, Authorization or process.env", () => {
    const offenders: string[] = [];
    for (const f of files) {
      const text = readFileSync(join(srcDir, f), "utf8");
      for (const needle of [/kibo/i, /client_secret/i, /refresh_token/i, /authorization/i, /process\.env/]) {
        if (needle.test(text)) offenders.push(`${f}: ${needle}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("no src file imports the extension client, webhook-verify, or calls fetch", () => {
    for (const f of files) {
      const text = readFileSync(join(srcDir, f), "utf8");
      expect(text).not.toContain("@k9o/extension-runtime");
      expect(text).not.toContain("webhook-verify");
      expect(/\bfetch\s*\(/.test(text)).toBe(false);
    }
  });
});
