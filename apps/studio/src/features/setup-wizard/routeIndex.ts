export function pattern(segment: string) {
  if (segment.startsWith('[[...')) return '[[...]]'
  if (segment.startsWith('[...')) return '[...]'
  return segment.startsWith('[') ? '[]' : segment
}

// Index the remaining segments after a possible language prefix.
// A sample address lets a catch-all report a conflict without walking the subtree.
export class RouteIndex {
  private children = new Map<string, RouteIndex>()
  private terminal?: string
  private sample?: string
  private catchAll?: string

  add(segments: string[], address: string, index = 0) {
    this.sample ??= address
    const segment = segments[index]
    if (segment === undefined) {
      this.terminal ??= address
      return
    }
    const key = pattern(segment)
    if (key === '[[...]]' || key === '[...]') {
      this.catchAll ??= address
      if (key === '[[...]]') this.terminal ??= address
      return
    }
    const child = this.children.get(key) ?? new RouteIndex()
    this.children.set(key, child)
    child.add(segments, address, index + 1)
  }

  overlap(segments: string[], index = 0): string | undefined {
    const segment = segments[index]
    if (segment === undefined) return this.terminal
    if (this.catchAll) return this.catchAll
    const key = pattern(segment)
    if (key === '[[...]]') return this.sample
    if (key === '[...]') return this.children.values().next().value?.sample
    if (key === '[]') {
      for (const child of this.children.values()) {
        const match = child.overlap(segments, index + 1)
        if (match) return match
      }
      return
    }
    return (
      this.children.get(key)?.overlap(segments, index + 1) ??
      this.children.get('[]')?.overlap(segments, index + 1)
    )
  }
}
