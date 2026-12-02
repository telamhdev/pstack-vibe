// tests/substitutions.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { applySubstitutions } from "../scripts/generate.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const vendor = join(root, "vendor/pstack");
const substitutions = JSON.parse(
  readFileSync(join(root, "adapters/substitutions.json"), "utf8"),
);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const files = walk(vendor).map((path) => ({
  path: relative(vendor, path).split(sep).join("/"),
  text: readFileSync(path, "utf8"),
}));

/** Rules run in order over each file, so a later rule can match what an earlier one wrote. */
function liveRuleIds() {
  const live = new Set();
  for (const file of files) {
    let text = file.text;
    for (const rule of substitutions.rules) {
      const next = applySubstitutions(text, [rule], file.path);
      if (next !== text) live.add(rule.id);
      text = next;
    }
  }
  return live;
}

test("every substitution rule rewrites something in the pinned vendor tree", () => {
  const live = liveRuleIds();
  const dead = substitutions.rules
    .map((rule) => rule.id)
    .filter((id) => !live.has(id));
  assert.deepEqual(
    dead,
    [],
    `these rules match nothing, so upstream moved the text they target: ${dead.join(" ")}`,
  );
});

test("rule ids are unique", () => {
  const ids = substitutions.rules.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length, `duplicate rule id in ${ids.length} rules`);
});
