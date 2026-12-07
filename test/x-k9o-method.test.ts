import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const FORBIDDEN = new Set([
  "then",
  "constructor",
  "prototype",
  "toString",
  "valueOf",
  "hasOwnProperty",
  "__proto__",
  "toJSON",
]);
const HTTP_METHODS = new Set(["get", "put", "post", "delete", "patch", "options", "head", "trace"]);
const NAME = /^[a-z][A-Za-z0-9]*\.[a-z][A-Za-z0-9]*$/;

interface Operation {
  route: string;
  operationId: string;
  method: string | undefined;
}

// Minimal line-based reader: the repo has no YAML dependency.
function readOperations(): Operation[] {
  const lines = readFileSync(new URL("../openapi.yaml", import.meta.url), "utf8").split("\n");
  const operations: Operation[] = [];
  let inPaths = false;
  let route = "";
  let current: Operation | undefined;
  for (const line of lines) {
    if (/^\S/.test(line)) {
      inPaths = line.startsWith("paths:");
      continue;
    }
    if (!inPaths) continue;
    const routeMatch = /^ {2}(\/\S*):\s*$/.exec(line);
    if (routeMatch) {
      route = routeMatch[1] ?? "";
      current = undefined;
      continue;
    }
    const methodMatch = /^ {4}([a-z]+):\s*$/.exec(line);
    if (methodMatch && HTTP_METHODS.has(methodMatch[1] ?? "")) {
      current = { route: `${(methodMatch[1] ?? "").toUpperCase()} ${route}`, operationId: "", method: undefined };
      operations.push(current);
      continue;
    }
    if (!current) continue;
    const id = /^ {6}operationId:\s*(\S+)\s*$/.exec(line);
    if (id) current.operationId = id[1] ?? "";
    const name = /^ {6}x-k9o-method:\s*"?([^"\s]*)"?\s*$/.exec(line);
    if (name) current.method = name[1];
  }
  return operations;
}

describe("x-k9o-method", () => {
  const operations = readOperations();

  test("the spec has operations", () => {
    expect(operations.length).toBeGreaterThan(0);
  });

  test("every operation declares x-k9o-method", () => {
    for (const op of operations) expect(op.method, op.route).toBeDefined();
  });

  test("every name is <group>.<verb> and neither part is forbidden", () => {
    for (const op of operations) {
      const name = op.method ?? "";
      expect(NAME.test(name), `${op.route}: ${name}`).toBe(true);
      for (const part of name.split(".")) expect(FORBIDDEN.has(part), `${op.route}: ${name}`).toBe(false);
    }
  });

  test("names are unique", () => {
    const names = operations.map((op) => op.method);
    expect(new Set(names).size).toBe(names.length);
  });
});
