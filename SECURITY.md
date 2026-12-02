# Security

pstack-vibe is a plugin for the Mistral Vibe CLI. It runs with the same permissions as the
Vibe session that loads it. This page describes what it writes, what executes, and how to
remove it.

## What the installer writes

`npx pstack-vibe install` writes one directory:

- `~/.vibe/plugins/pstack/` (user scope) or `.vibe/plugins/pstack/` (project scope). The
  copy is the built tree, whole:
  - `plugin.json`, `README.md`, `LICENSE`, `NOTICE.md`, and `skills.manifest`.
  - `assets/logo.png`.
  - `skills/`, the 58 skill folders and nothing else.
  - `ai.mistral.vibe/`, holding `hooks.toml`, `chain.tsv` (the chain audit's requirement
    list), `scripts/` with `session-start.mjs`, `chain.mjs`, and `hook-payload.mjs`,
    `agents/` with three agent profiles, and `knowledge/` with two folders.

It does not edit `~/.vibe/config.toml`, your shell profile, or any file outside that plugin
directory.

`/pstack:setup-pstack` writes three more things, and only after you answer its questions:

- `~/.vibe/pstack-models.md` (or `.vibe/pstack-models.md`), the model sheet.
- `~/.vibe/agents/pstack-<family>.toml` (or `.vibe/agents/`), one subagent profile per
  confirmed model family.
- Optionally, an effort-variant `[[models]]` entry in `~/.vibe/config.toml`. Setup shows the
  exact entry and asks for consent before writing it. It never edits the config silently.

`npx pstack-vibe uninstall` removes the plugin directory. `uninstall --purge` also
removes the model sheet and the `pstack-*.toml` profiles. It does not remove model entries
that setup added to `config.toml`, and neither form removes the run directories the hooks
wrote under the plugin's data folder in `~/.vibe/plugin-data/`. Delete those by hand if you want
them gone.

## Hooks execute commands

`ai.mistral.vibe/hooks.toml` registers four hooks. Each one runs a Node script from the
plugin's own copy:

| Hook | Type | What it does |
| ---- | ---- | ------------ |
| `pstack-context` | `session_start` | Prints the plugin root, the adapter doc, the role table, and your model sheet into the session context. Creates the session's run directory. |
| `pstack-chain-arm` | `pre_agent` | Marks the run directory as armed when your prompt names `poteto-mode`. |
| `pstack-chain-record` | `post_tool` | Appends one line to the session's `evidence.tsv` after every tool call that ran. |
| `pstack-chain-gate` | `pre_tool`, matched on `re:bash\|process_start` | Audits a bash or `process_start` call and can refuse it. |

The gate can block a tool call, and only inside an armed run. `pstack-chain-arm` writes the
`armed` marker when your prompt names `poteto-mode`, and `chain.mjs gate` audits nothing
without that marker, so an ordinary session never sees a refusal from it. An armed run is
audited on four command shapes: `gh pr create`, a `gh api` POST to `/pulls`,
`gh pr checks --watch` or `gh run watch`, and `pstack-vibe update` or `install --force`. A
call that fails the audit returns a `deny` decision whose reason lists the failed rows, and
Vibe does not run the call. Opening a PR is the one this bites: it waits until the run's
recorded evidence satisfies the requirement rows in `ai.mistral.vibe/chain.tsv`.

That `deny` is the only thing in the plugin that stops an action. `hooks.toml` sets no
`strict`, so a script that crashes, times out, or exits non-zero produces a warning and the
action proceeds.

Three of the four write files. `pstack-context` creates an empty `ready` marker,
`pstack-chain-arm` an empty `armed` marker, and `pstack-chain-record` appends a line of
evidence to `evidence.tsv` after each tool call that ran, so that one writes on every tool
call rather than once per session. All three stay inside one directory per session,
`$PLUGIN_DATA/runs/<session-id>/`. Vibe sets `PLUGIN_DATA` for every hook, so in a session this
is the plugin's data folder under `~/.vibe/plugin-data/`. None of them writes into the plugin directory,
your repository, or your Vibe config. `chain.tsv` is read-only input to the audit, and no
hook edits it. None of the scripts makes a network call.

A hook is code, not configuration. Read `ai.mistral.vibe/scripts/session-start.mjs`,
`chain.mjs`, and `hook-payload.mjs` under `~/.vibe/plugins/pstack/` before you install a
release you did not build. If you do not want these hooks to run, delete all four
`[[hooks]]` entries from `ai.mistral.vibe/hooks.toml`, or uninstall the plugin. Deleting
the three `pstack-chain` entries stops the audit and its file writes, and keeps the session
context.

## Skills are prompt text

A `SKILL.md` file is prompt text. It tells the model what to do; it is not sandboxed code.
The model can still run shell commands, edit files, and call tools that the session allows,
because the skill asks it to. Installing pstack does not grant new permissions. It changes
what the model is likely to attempt.

Most pstack skills set `disable-model-invocation: true`. The model does not load them from a
description. You type the command, or `/poteto-mode` reads the skill by path. That reduces
accidental invocation, not the skill's authority once it runs.

## Review write-capable skills

Some skills and playbooks write to your repository, your git history, or external services:

- `/poteto-mode` and its playbooks edit files, create commits, open PRs, and can push.
- `/architect`, `/arena`, and `/swarm` write in worktrees or scratch directories and may
  create branches.
- `/create-verification-skill`, `/maintain-verification-skill`,
  `/create-formal-verification-skill`, and `/maintain-formal-verification-skill` write
  project-local skills and may open a PR.
- `/automate-me`, `/reflect`, and `/correct` propose or write skill and repository changes.
- `/setup-pstack` writes the model sheet, agent profiles, and, with consent, model config
  entries.

Read a skill before you run it on a repository you care about. Prefer a worktree or a scratch
branch for a first run. Keep the mode's always-pause list in force: force-pushing a shared
branch, deploying, deleting data, and messaging customers wait for you.

The upstream skills were written for Cursor. This port rewrites the load-bearing tool and
path references, and it skips Cursor-only steps with a one-line note. It does not audit
upstream's intent. Treat a skill's instructions as you would any code you did not write.

## Disable or remove the plugin

To stop loading pstack without deleting it, move the plugin directory out of the plugin path:

```sh
mv ~/.vibe/plugins/pstack ~/.vibe/pstack.disabled
```

Or remove it:

```sh
npx pstack-vibe uninstall
```

For a project install, run the same command with `--project` from that repository. Start a
new session, or run `/reload-plugins`, so Vibe drops the plugin and its four hooks.

To remove everything setup wrote, including the model sheet and profiles:

```sh
npx pstack-vibe uninstall --purge
```

## Reporting a problem

Open an issue at https://github.com/telamh/pstack-vibe/issues. Include the Vibe version, the
pstack version, the command you ran, and the relevant output. Do not paste secrets, tokens,
or private repository contents.

For a vulnerability in the port itself, report it privately through GitHub's security
advisory flow rather than a public issue.
