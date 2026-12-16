export function safePage(path: string) {
  return (
    /^(?:src\/)?app\/(?:[A-Za-z0-9_()[\].-]+\/)*page\.tsx$/.test(path) &&
    !path.split('/').some((part) => part.startsWith('.'))
  )
}
