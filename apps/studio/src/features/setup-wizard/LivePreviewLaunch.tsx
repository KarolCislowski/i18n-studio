import { CopyCommand } from './DependencyReview'
import { defaultLaunch, launchCommand, type Launch } from './launch'

export default function LivePreviewLaunch({
  manager,
  launch = defaultLaunch,
}: {
  manager: string
  launch: Launch | undefined
}) {
  const command = launchCommand(manager, launch)
  return (
    <section className="catalog-link live-launch" aria-label="Live preview">
      <strong>Preview your app in Studio</strong>
      <p>
        Make sure ports {launch.appPort} and {launch.studioPort} are free. Run this command in a
        second terminal from the app directory, then open the preview. Keep setup changes before
        editing translations.
      </p>
      <code>{command}</code>
      <CopyCommand command={command} />{' '}
      <a href={'http://localhost:' + launch.studioPort}>Open live preview</a>
    </section>
  )
}
