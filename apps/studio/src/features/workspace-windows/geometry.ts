export type Bounds = { x: number; y: number; width: number; height: number }
export type Viewport = Pick<Bounds, 'width' | 'height'>
export const edges = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const
export type Action = (typeof edges)[number] | 'move'

const MIN_WIDTH = 340
const MIN_HEIGHT = 220

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(n)))
}

export function fit(rect: Bounds, screen: Viewport): Bounds {
  const width = clamp(rect.width, Math.min(MIN_WIDTH, screen.width), screen.width)
  const height = clamp(rect.height, Math.min(MIN_HEIGHT, screen.height), screen.height)
  return {
    width,
    height,
    x: clamp(rect.x, 0, screen.width - width),
    y: clamp(rect.y, 0, screen.height - height),
  }
}

export function transform(
  r: Bounds,
  action: Action,
  dx: number,
  dy: number,
  screen: Viewport,
): Bounds {
  if (action === 'move') return fit({ ...r, x: r.x + dx, y: r.y + dy }, screen)
  const right = r.x + r.width
  const bottom = r.y + r.height
  const x = action.includes('w')
    ? clamp(r.x + dx, 0, right - Math.min(MIN_WIDTH, screen.width))
    : r.x
  const y = action.includes('n')
    ? clamp(r.y + dy, 0, bottom - Math.min(MIN_HEIGHT, screen.height))
    : r.y
  const width = action.includes('e')
    ? clamp(r.width + dx, Math.min(MIN_WIDTH, screen.width), screen.width - x)
    : right - x
  const height = action.includes('s')
    ? clamp(r.height + dy, Math.min(MIN_HEIGHT, screen.height), screen.height - y)
    : bottom - y
  return { x, y, width, height }
}

export function centered(screen: Viewport, preferred: Viewport) {
  const width = Math.min(preferred.width, screen.width * 0.96)
  const height = Math.min(preferred.height, screen.height * 0.9)
  return fit(
    { x: (screen.width - width) / 2, y: (screen.height - height) / 2, width, height },
    screen,
  )
}
