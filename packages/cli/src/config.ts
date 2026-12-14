export type StudioView = { name: string; path: string }
export type ClientConfig = {
  appOrigin: string
  languages: Record<string, string>
  views: [StudioView, ...StudioView[]]
  groups: Record<string, string[]>
}
export type StudioConfig = ClientConfig & { messages: string; studioPort?: number }
export function defineConfig(config: StudioConfig): StudioConfig {
  return config
}
