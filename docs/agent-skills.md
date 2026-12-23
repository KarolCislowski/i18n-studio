# Agent skills for i18n Studio

The 1.4 development build includes a read-only audit command and a [skill source](../packages/cli/skills/i18n-studio-audit/SKILL.md). The published 1.3 CLI supports [project checks](../packages/cli/README.md#run-project-checks). Skill installation, updates, settings and change review are later [delivery stages](roadmap.md#140-delivery-order--ai-agent-integration).

## Audit an application

Run the development CLI in the application workspace, even if the package is hoisted. Use a trusted local installation with TypeScript available. Choose one command for the requested scope.

```sh
dev-i18n-studio audit
dev-i18n-studio audit --trusted-config
dev-i18n-studio audit --trusted-config --baseline i18n-baseline.json
```

The default source scan works before setup. It skips importing the application's executable configuration. It includes enabled shared workspaces and respects existing exclusions. It cannot determine catalog coverage. Full project mode imports i18n-studio.config.ts, checks recovery state and uses the existing catalog, usage, ICU and source checks. Only opt in after establishing trust in the configuration and its imports. Studio cannot prevent side effects in code you authorize it to run.

Read stdout as one JSON document, including on exit 1. A version 1 audit includes `scope` (`sources` or `project`), `complete`, `scanned`, `skippedText`, `issues` and source statistics. Project mode adds language coverage, `skippedUsage`, dynamic reference counts and potentially unused keys. The existing report and baseline formats stay unchanged.

| Exit | Interpretation                                                                                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0    | Complete within scope, with no findings or only known findings.                                                                                        |
| 1    | Complete with findings, or at least one new finding when comparing a baseline.                                                                         |
| 2    | Incomplete scan or operational failure. A partial report has `complete: false`. Invocation, configuration and baseline errors can produce only stderr. |

A complete comparison labels individual issues `known` or `new` using the existing baseline fingerprints and occurrence counts. Without a baseline, or on an incomplete scan, every issue is `unclassified`. A missing or malformed requested baseline fails the command. The audit never creates a baseline. Keep raw output private because it can contain source text and paths.

For example, if the baseline includes one untranslated button and a Polish message later disappears, expect exit 1 with one known hardcoded occurrence and one new missing key. Fixing that key returns exit 0 while the known button remains.

## Project discovery

These are documented project locations for planning the installer. Each directory contains a folder named after the skill with a SKILL.md entry point. Detection suggests targets only. A matching directory does not prove which agent is installed. No native agent runtime has been certified yet.

| Target                                                                                    | Preferred project directory | Discovery notes                                                                                                       |
| ----------------------------------------------------------------------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [Codex](https://developers.openai.com/codex/skills/)                                      | `.agents/skills/`           | Searches from the working directory up to the repository root.                                                        |
| [Claude Code](https://code.claude.com/docs/en/skills)                                     | `.claude/skills/`           | Use project skills and preserve existing commands.                                                                    |
| [GitHub Copilot](https://docs.github.com/en/copilot/concepts/customizations/agent-skills) | `.github/skills/`           | Also recognizes `.agents/skills/` and `.claude/skills/`.                                                              |
| [Cursor skills reference](https://cursor.com/docs/context/skills)                         | `.cursor/skills/`           | The linked documentation now redirects to Grok Build. Verify the intended Cursor client before enabling installation. |

For a shared discovery path, preview which tools may see the same files. Reuse an existing compatible installation and avoid duplicate names across visible directories. Never infer permission to edit global settings, AGENTS.md or CLAUDE.md. In a monorepo, keep per-app preferences separate from repository-wide skill discovery.

## Versioned files

The [bundle index](../packages/cli/skills/bundle.json) lists the distributable relative files per skill. Its schema version describes the index format. The bundle version identifies the set of instructions independently of the CLI version. SKILL.md is portable. The optional agents/openai.yaml metadata is specific to Codex.

The following files define the planned installer contract. Audit does not create or consume either file.

- `i18n-studio.agents.json` belongs to the application team. Schema version 1 reserves optional key naming, tone and review preferences. Studio configuration owns languages, catalog locations and fallbacks. Read glossary and exclusions from existing project sources. Preferences cannot grant write permissions.
- `.i18n-studio/skills-manifest.json` belongs to the installer at the selected project root. Record schema version 1, bundle version and one entry per managed file with skill name, selected targets, project-relative path and SHA-256 of the installed bytes. Keep shared ownership until the last selected target is removed. Never store original user content or credentials in the manifest.

Generate destinations from supported paths and bundle entries. Reject traversal, symlinks, invalid ownership records and unsupported schemas before writing. A matching hash identifies an unchanged managed file. Flag modified, missing or unowned files for review. Never silently adopt, replace or remove them. Preview the diff and recheck the original bytes at apply time. Updates and removal must preserve user preferences and unrelated files.

## Verification

Run `pnpm test` for issue classification and bundle inventory. The [consumer fixture](../tests/cli/audit.mjs) in `pnpm test:rc` exercises the installed CLI in temporary projects and compares files before and after each audit. Use synthetic data for agent trials. Confirm that an agent reports scope, limitations and regressions without modifying the project or sharing reports externally.
