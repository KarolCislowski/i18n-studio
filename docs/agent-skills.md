# Agent skills for i18n Studio

The 1.4 development build ships eight project skills in bundle 1.1.0. The published 1.3 CLI supports [project checks](../packages/cli/README.md#run-project-checks). Installing skills gives a coding agent instructions. It does not run a migration, grant write access or send project data to a provider.

## Choose a workflow

Use the following examples in a client that supports named skills. The links open the exact instructions. Select the app workspace and specify the desired scope, locales and whether you want a proposal or approved changes.

| Skill                                                                | Example request                                                                                       |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [Audit](../packages/cli/skills/i18n-studio-audit/SKILL.md)           | Use `$i18n-studio-audit` to check the app against our approved baseline without edits.                |
| [Setup](../packages/cli/skills/i18n-studio-setup/SKILL.md)           | Use `$i18n-studio-setup` to plan integration without changing existing URLs.                          |
| [Migration](../packages/cli/skills/i18n-studio-migrate/SKILL.md)     | Use `$i18n-studio-migrate` to preview linking the two Send buttons. Leave the navigation label alone. |
| [Translation](../packages/cli/skills/i18n-studio-translate/SKILL.md) | Use `$i18n-studio-translate` to prepare a Polish import for missing checkout messages.                |
| [Refactoring](../packages/cli/skills/i18n-studio-refactor/SKILL.md)  | Use `$i18n-studio-refactor` to plan splitting the invoice uses of actions.send into billing.send.     |
| [Languages](../packages/cli/skills/i18n-studio-languages/SKILL.md)   | Use `$i18n-studio-languages` to plan a de-AT draft with de fallback and identify activation risks.    |
| [Media](../packages/cli/skills/i18n-studio-media/SKILL.md)           | Use `$i18n-studio-media` to check localized captions for our shared onboarding video.                 |
| [Review](../packages/cli/skills/i18n-studio-review/SKILL.md)         | Use `$i18n-studio-review` to inspect the checkout diff for new regressions without editing files.     |

Audit checks project health. Review investigates a specific change set. Both are read-only. For bulk translation, first ask for a candidate file, then review it under **Translation table → Import & export**. Keeping the review in Studio makes the import available in File history. If an agent lacks browser access, ask for a plan or patch and verify the proposed changes before applying them. Direct filesystem edits have no Studio undo record. Preserve a separate checkpoint. A dedicated Agent Review interface is a [later stage](roadmap.md#140-delivery-order--ai-agent-integration).

If your project already has the audit-only 1.0.0 bundle, choose **Preview update** in Settings or use `dev-i18n-studio skills update`. Inspect the new files, then confirm. All selected agents receive the full bundle. A conflicting local skill blocks the update until resolved.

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

## Choose agents in the setup wizard

Run `dev-i18n-studio init` from the application directory. In **Review**, find **AI Agent Integration**. All boxes start unchecked. Studio suggests Codex for `.codex` or `.agents`, Claude Code for `.claude` and GitHub Copilot for `.github/skills`. Suggestions use local directory names only. You can choose any supported agent even without a suggestion.

1. Select the agents that should receive the skill bundle. Expand each proposed file to inspect its diff. Check for removals when an existing Copilot installation moves to a shared path.
2. Apply the reviewed setup. Studio checks the selected files again before writing. **Create new files only** is unavailable if the selection would change existing agent files. To continue without any skill changes, choose **Skip agent integration**. Existing installations remain in place.
3. Review the integration checks. **Undo changes** rolls back setup and skill changes together, including after a CLI restart. **Keep changes** closes that recovery window. Use the wizard for this undo. Settings and the CLI share a separate history for skill operations.

If a preview fails, run `dev-i18n-studio skills doctor` from the same directory. Check for unowned files, local edits or pending updates. Resolve the issue and choose **Retry agent review**, or skip the integration and install skills separately later.

## Manage skills in an existing project

Open **Settings → AI Agents** in Studio. If no skills are installed, the Shared packages section also offers **Explore AI Agents**. Dismissing the tip saves a preference for this project in local browser storage on the current Studio origin. The AI Agents section stays available.

1. Compare **Installed** with **Bundled**. These versions describe the skills shipped with Studio. The panel works offline and does not query npm.
2. Select one or more agents and choose **Preview installation**. Use **Preview update** when the installed instructions differ from the bundle. You can remove individual agents or all managed skills. If the bundle differs, update before removing only some agents.
3. Expand each filename to review additions, replacements and removals. **Cancel** discards the preview. **Apply skill changes** confirms it. Close any pending wizard recovery first.
4. Choose **Refresh agents** after an external edit. If Studio reports a conflict, save your work separately and restore the managed files. Keep unrelated files intact. For more information run `dev-i18n-studio skills doctor`.
5. **Preview undo** reverses the most recent successful Settings or CLI skill operation on this machine. **Preview recovery** rolls back an interrupted one. Review the files and confirm just as for installation.

## Install or upgrade project skills

Installing or upgrading the npm package leaves your project skills untouched. Run the local CLI from the directory where you want to manage them. Existing projects can skip the setup wizard. Use a single comma-separated target list.

```sh
dev-i18n-studio skills export
dev-i18n-studio skills init --target codex,copilot
```

Export prints the bundle version and a map of relative filenames to contents as JSON. It works without a Studio configuration. Inspect the instructions before installing. The second command previews the changes. Check each path, old content (`from`) and new content (`to`). An omitted side means the file is absent. Copy the returned `revision` into the same command in place of REVISION.

```sh
dev-i18n-studio skills init --target codex,copilot --apply REVISION
dev-i18n-studio skills doctor
```

Doctor prints the selected targets, installed and available bundle versions and issues. Exit 0 means healthy, 1 means attention required and 2 means the command failed, for example because the manifest is invalid. If you share the skills through Git, include the ownership manifest with the managed files.

Use the same preview and confirmation process for each change below. A stale preview fails. Run the preview again and review any differences.

```sh
dev-i18n-studio skills init --target claude
dev-i18n-studio skills update
dev-i18n-studio skills remove --target copilot
dev-i18n-studio skills remove
dev-i18n-studio skills undo
dev-i18n-studio skills recover
```

- Init adds targets. Update synchronizes managed files with the locally installed package. Review version differences before changing the target list.
- Remove without a target removes all managed files and the manifest. Removing a target can leave a shared file discoverable by that tool.
- Undo reverses the last successful change on this machine, including a previous undo. Recover rolls back an interrupted operation. The private journal under `~/.i18n-studio/skills` stores file contents. Both commands stop on conflicting edits.
- If a managed file was edited or deleted, save your work separately and restore the managed version before retrying. Resolve unowned file conflicts manually. The installer expects regular UTF-8 files of at most 2,000,000 bytes.

## Project discovery

The installer uses the following project locations. Each directory contains a folder named after the skill with a SKILL.md entry point. Detection suggests targets only. A matching directory does not prove which agent is installed. No native agent runtime has been certified yet.

| Target                                                                                    | Preferred project directory | Discovery notes                                                                                                       |
| ----------------------------------------------------------------------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [Codex](https://developers.openai.com/codex/skills/)                                      | `.agents/skills/`           | Searches from the working directory up to the repository root.                                                        |
| [Claude Code](https://code.claude.com/docs/en/skills)                                     | `.claude/skills/`           | Use project skills and preserve existing commands.                                                                    |
| [GitHub Copilot](https://docs.github.com/en/copilot/concepts/customizations/agent-skills) | `.github/skills/`           | Also recognizes `.agents/skills/` and `.claude/skills/`.                                                              |
| [Cursor skills reference](https://cursor.com/docs/context/skills)                         | `.cursor/skills/`           | The linked documentation now redirects to Grok Build. Verify the intended Cursor client before enabling installation. |

Copilot shares the Codex entry when available, otherwise the Claude entry. When both tools are selected, both directories contain a skill that Copilot may discover. Check client behavior before enabling both. A foreign entry with the same name in any of these directories blocks Copilot installation. Never infer permission to edit global settings, AGENTS.md or CLAUDE.md. In a monorepo, keep per-app preferences separate from repository-wide skill discovery.

## Versioned files

The [bundle index](../packages/cli/skills/bundle.json) lists the distributable relative files per skill. Its schema version describes the index format. The bundle version identifies the set of instructions independently of the CLI version. SKILL.md is portable. The optional agents/openai.yaml metadata is specific to Codex.

The following files separate team preferences from installation state. Audit does not create or consume either file.

- `i18n-studio.agents.json` belongs to the application team. Schema version 1 reserves optional key naming, tone and review preferences. Studio configuration owns languages, catalog locations and fallbacks. Read glossary and exclusions from existing project sources. Preferences cannot grant write permissions.
- `.i18n-studio/skills-manifest.json` belongs to the installer at the selected project root. Record schema version 1, bundle version and one entry per managed file with skill name, selected targets, project-relative path and SHA-256 of the installed bytes. Keep shared ownership until the last selected target is removed. Never store original user content or credentials in the manifest.

Generate destinations from supported paths and bundle entries. Reject traversal, symlinks, invalid ownership records and unsupported schemas before writing. A matching hash identifies an unchanged managed file. Flag modified, missing or unowned files for review. Never silently adopt, replace or remove them. Preview the diff and recheck the original bytes at apply time. Updates and removal must preserve user preferences and unrelated files.

## Verification

Run `pnpm test` for issue classification and bundle inventory. The [consumer fixture](../tests/cli/audit.mjs) in `pnpm test:rc` exercises the installed CLI in temporary projects and compares files before and after each audit. Use synthetic data for agent trials. Confirm that an agent reports scope, limitations and regressions without modifying the project or sharing reports externally.
