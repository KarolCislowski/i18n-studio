import { screenshots, section, type Article } from './guide'

const shot = screenshots('agents')
export const agents: Article = {
  path: '/docs/agents/review/',
  group: 'AI agents',
  title: 'Review agent translations',
  icon: 'ListTree',
  description:
    'Delegate a batch of checkout messages and choose which translations reach your app. Available in Studio 1.4.',
  keywords:
    'AI Agent Integration Settings Codex Claude Code GitHub Copilot skills init audit doctor Agent Review feedback',
  sections: [
    section(
      'install',
      'Choose project skills',
      'In a new app, run dev-i18n-studio init and open Review → AI Agent Integration. Select the clients you use or skip this step. In an existing app, open Settings → AI Agents and choose Preview installation. Inspect the proposed files, then choose Apply skill changes. Installing or upgrading the npm package alone leaves agent files untouched. You can also exchange proposals without installing skills.',
    ),
    {
      id: 'context',
      title: 'Check the app before delegating',
      text: 'In Studio 1.7, run this read-only command from the application workspace, even before installing skills. Look for react-vite with use-intl or next-app with next-intl. If integration is null, check the reported reason and confirm the runtime before asking an agent to edit code.',
      code: 'dev-i18n-studio skills context',
    },
    {
      id: 'verify',
      title: 'Check discovery in your client',
      text: 'Run the local CLI from the app directory. The first command checks managed files. Open your agent in that directory and look for i18n-studio-translate. We verified discovery of all eight skills with Codex CLI 0.179.0. For Claude Code and GitHub Copilot we verified file placement only. Check for duplicate entries when clients share skills. Cursor has no installation target. The optional second command exports the instructions for manual use.',
      code: 'dev-i18n-studio skills doctor\ndev-i18n-studio skills export',
    },
    section(
      'template',
      'Prepare the checkout messages',
      'Open Agent Review. Choose Polish under Target language and enter views.checkout in Key prefix. Choose Download template. The first configured language supplies the source. Inspect the JSON before sharing it with an agent. It contains source and current target text. Use one target per file, up to 500 distinct keys and 1 MiB. Narrow the prefix for larger catalogs.',
    ),
    {
      id: 'prompt',
      title: 'Ask for a separate file',
      text: 'Give the agent the template and your approved terminology. For example, ask it to clarify the discount hint while preserving the currency variable in the price. Leave after set to null for skipped keys.',
      code: 'Use $i18n-studio-translate to propose Polish checkout text.\nKeep all ICU arguments and tags. Fill only agent and after.\nReturn a new JSON file. Leave the project unchanged.',
    },
    section(
      'review',
      'Compare proposals and issues',
      'Load the JSON under Proposal file. The file declares its author. Compare source, current text and proposal alongside the glossary. Select views to include eligible keys, then clear any you want to skip. Here the hint is safe to select. Replacing {currency} with zł drops an argument and blocks the price. Existing issues predate the change. New issues come from the proposal. Resolved issues would disappear. These checks cover the listed messages only.',
    ),
    section(
      'apply',
      'Save decisions and feedback',
      'Choose Apply selected to write one reversible batch. Translation approval status is separate. Add comments and choose Export feedback before closing. The download includes identifiers, decisions, issue counts and notes. Review notes for private information. Selected means pending, applied means saved. Use File history → Undo batch to reverse the latest change.',
    ),
    section(
      'fix',
      'Recover after edits or upgrades',
      'If originals no longer match, download a fresh template and request a new proposal. Never overwrite another editor’s changes to make a review pass. For skill updates, open Settings → AI Agents → Preview update. Back up conflicting edits before reconciling them. For the last standalone skill change, preview dev-i18n-studio skills undo. For an interrupted write use skills recover. Inspect the plan before repeating the command with --apply REVISION. For setup changes use Undo changes in the wizard before choosing Keep changes.',
    ),
  ],
  figure: shot(
    'install',
    'install',
    700,
    740,
    'Codex selected in the AI Agents settings before installation.',
    'Check which clients will receive project instructions before previewing the files.',
  ),
  additionalFigures: [
    shot(
      'review',
      'review',
      820,
      996,
      'Agent Review selects the Polish discount hint and blocks a price missing the currency variable.',
      'Keep the improved hint. Ask the agent to restore {currency} in the price.',
    ),
  ],
}
