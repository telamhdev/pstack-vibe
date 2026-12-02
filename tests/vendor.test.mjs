// tests/vendor.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const vendor = join(root, "vendor/pstack");

test("vendored pstack is at the pinned version", () => {
  const manifest = JSON.parse(readFileSync(join(vendor, "plugin.json"), "utf8"));
  const pin = JSON.parse(readFileSync(join(root, "adapters/substitutions.json"), "utf8"));
  assert.equal(manifest.name, "pstack");
  assert.equal(manifest.version, pin.upstream.version);
  assert.equal(manifest.license, "MIT");
});

test("vendored pstack keeps the upstream license", () => {
  const license = readFileSync(join(vendor, "LICENSE"), "utf8");
  assert.match(license, /MIT License/);
  assert.match(license, /Copyright \(c\) 2026 Lauren Tan/);
});

test("every vendored skill reached the generated tree", () => {
  const shipped = (dir) =>
    readdirSync(join(dir, "skills"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .filter((entry) => existsSync(join(dir, "skills", entry.name, "SKILL.md")))
      .map((entry) => entry.name)
      .sort();
  assert.deepEqual(shipped(join(root, "generated/vibe")), shipped(vendor));
});

test("SECURITY names the skill count the plugin ships", () => {
  const shipped = readdirSync(join(root, "generated/vibe/skills"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .filter((entry) => existsSync(join(root, "generated/vibe/skills", entry.name, "SKILL.md")));
  const security = readFileSync(join(root, "SECURITY.md"), "utf8");
  const named = security.match(/the (\d+) skill folders/);
  assert.ok(named, "SECURITY.md no longer states the skill folder count");
  assert.equal(Number(named[1]), shipped.length);
});
