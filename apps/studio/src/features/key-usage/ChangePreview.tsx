import { FileReview } from '../file-review'
import type { KeyPreview } from '../../../server/keyUsage/changes'
import { ResultPages } from '../../shared/ResultPages'
import { UsageLocation } from './Split'
import { contextText } from './Merge'

export function ChangePreview({
  preview,
  back,
  apply,
}: {
  preview: KeyPreview
  back: () => void
  apply: () => void
}) {
  return (
    <>
      <p>
        {preview.target
          ? (preview.splitting ? 'Split into ' : preview.merging ? 'Merge into ' : 'Move to ') +
            preview.target
          : 'Permanently delete this key and its metadata'}{' '}
        · {preview.uses.length} direct references
      </p>
      <FileReview token={preview.token} />
      {preview.splitting && (
        <>
          <p>
            {preview.remaining} remaining on <strong>{preview.key}</strong>. The new key starts
            without context or review history.
          </p>
          <details>
            <summary>Selected usages</summary>
            <div className="repeat-list split-list">
              <ResultPages rows={preview.uses} label="usages">
                {(use) => (
                  <UsageLocation key={use.path + ':' + use.line + ':' + use.column} use={use} />
                )}
              </ResultPages>
            </div>
          </details>
        </>
      )}
      {preview.merging && (
        <>
          <p>
            The original key will be removed. The following translations will also serve{' '}
            {preview.destinationUses.length} existing destination references.
          </p>
          {preview.context && (
            <p className="merge-context">
              <strong>Message context</strong>
              {contextText(preview.context)}
            </p>
          )}
          {preview.destinationUses.length > 0 && (
            <details>
              <summary>Destination references</summary>
              <div className="repeat-list">
                <ResultPages rows={preview.destinationUses} label="references">
                  {(use) => (
                    <code key={use.path + ':' + use.line + ':' + use.column}>
                      {use.component} · {use.path}:{use.line}:{use.column}
                    </code>
                  )}
                </ResultPages>
              </div>
            </details>
          )}
        </>
      )}
      {Object.entries(preview.values).map(([code, text]) => (
        <p key={code}>
          <strong>{code}</strong> · {text}
        </p>
      ))}
      <h4>Files to update ({preview.files.length})</h4>
      <div className="repeat-list">
        <ResultPages rows={preview.files} label="files">
          {(file) => <code key={file}>{file}</code>}
        </ResultPages>
      </div>
      {preview.replacements.length > 0 && (
        <>
          <h4>Source changes ({preview.replacements.length})</h4>
          <div className="repeat-list">
            <ResultPages rows={preview.replacements} label="changes">
              {(edit) => (
                <article
                  key={edit.path + ':' + edit.line + ':' + preview.replacements.indexOf(edit)}
                >
                  {edit.path}:{edit.line}
                  <code>
                    <del>{edit.before}</del> →{' '}
                    {edit.after ? <ins>{edit.after}</ins> : 'Remove namespace'}
                  </code>
                </article>
              )}
            </ResultPages>
          </div>
        </>
      )}
      <p>
        Check custom wrappers, hand-written references and external consumers. Use File history to
        undo this batch during the current session.
      </p>
      <div className="repeat-actions">
        <button onClick={back}>Back to editing</button>
        <button className={preview.target ? 'primary' : 'danger'} onClick={apply}>
          {preview.splitting
            ? 'Apply split'
            : preview.merging
              ? 'Apply merge'
              : preview.target
                ? 'Apply move'
                : 'Delete key'}
        </button>
      </div>
    </>
  )
}
