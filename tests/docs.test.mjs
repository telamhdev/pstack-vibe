// tests/docs.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

test("README covers install, setup, first task, exit, and troubleshooting", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  for (const heading of ["Install", "Setup", "First task", "Exit", "Troubleshooting", "Credits"]) {
    assert.match(readme, new RegExp(`## ${heading}`, "i"));
  }
});

function readHooks() {
  const text = readFileSync(join(root, "generated/vibe/ai.mistral.vibe/hooks.toml"), "utf8");
  return text
    .split("[[hooks]]")
    .slice(1)
    .map((block) => {
      const hook = {};
      for (const line of block.split("\n")) {
        const field = line.match(/^([a-z_]+)\s*=\s*"([^"]*)"/);
        if (field) hook[field[1]] = field[2];
      }
      return hook;
    });
}

test("SECURITY lists every shipped hook with its type", () => {
  const hooks = readHooks();
  assert.ok(hooks.length > 0, "hooks.toml declares no hooks");
  const rows = readFileSync(join(root, "SECURITY.md"), "utf8").replace(/\n/g, " ");
  for (const hook of hooks) {
    const row = new RegExp(`\\|\\s*\`${hook.name}\`\\s*\\|\\s*\`${hook.type}\``);
    assert.match(
      rows,
      row,
      `SECURITY.md has no row for the ${hook.name} hook that gives its type as ${hook.type}`,
    );
  }
});

test("SECURITY explains hooks and skills", () => {
  const text = readFileSync(join(root, "SECURITY.md"), "utf8");
  assert.match(text, /hook/i);
  assert.match(text, /shell/i);
  assert.match(text, /prompt text/i);
});

test("CHANGELOG has the release", () => {
  const text = readFileSync(join(root, "CHANGELOG.md"), "utf8");
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assert.ok(text.includes(version), `CHANGELOG has no entry for ${version}`);
});
