type FileProposal = { action: string; before?: string; content: string; summary?: boolean }

function lines(source: string) {
  return source ? source.replace(/\r?\n$/, '').split(/\r?\n/) : []
}

export default function FileDiff({ file }: { file: FileProposal }) {
  if (file.action === 'Review') return <pre>{file.content}</pre>
  if (file.summary)
    return (
      <pre className="diff">
        {lines(file.content).map((text, index) =>
          text.startsWith('+ ') ? (
            <ins key={index}>{text}</ins>
          ) : text.startsWith('- ') ? (
            <del key={index}>{text}</del>
          ) : (
            <span key={index}>{text}</span>
          ),
        )}
      </pre>
    )
  const before = lines(file.before ?? '')
  const after = lines(file.content)
  let start = 0
  while (start < before.length && before[start] === after[start]) start++
  let end = 0
  while (
    end < Math.min(before.length, after.length) - start &&
    before.at(-end - 1) === after.at(-end - 1)
  )
    end++
  const removed = before.slice(start, before.length - end)
  const added = after.slice(start, after.length - end)
  return (
    <pre className="diff">
      {before.slice(0, start).map((text, index) => (
        <span key={index}> {text}</span>
      ))}
      {removed.length > 0 && <del>{removed.map((line) => '- ' + line).join('\n')}</del>}
      {added.length > 0 && <ins>{added.map((line) => '+ ' + line).join('\n')}</ins>}
      {after.slice(after.length - end).map((text, index) => (
        <span key={index}> {text}</span>
      ))}
    </pre>
  )
}
