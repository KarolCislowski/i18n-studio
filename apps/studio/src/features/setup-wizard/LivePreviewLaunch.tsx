import { CopyCommand } from './DependencyReview'

export default function LivePreviewLaunch({ manager }: { manager: string }) {
  const runner = manager === 'Yarn' ? 'yarn' : manager === 'pnpm' ? 'pnpm exec' : 'npx --no-install'
  const command = runner + ' dev-i18n-studio dev -- next dev --hostname localhost --port 3000'
  return (
    <section className="catalog-link live-launch" aria-label="Live preview">
      <strong>Preview your app in Studio</strong>
      <p>
        Stop any server using port 3000. Run this command in a second terminal from the app
        directory, then open the preview. Keep setup changes before editing translations.
      </p>
      <code>{command}</code>
      <CopyCommand command={command} /> <a href="http://localhost:4400">Open live preview</a>
    </section>
  )
}
