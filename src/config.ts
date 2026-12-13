export const defaults = {
  enabled: true,
  focusVideo: false,
  density: 'standard',
  sidebar: true,
  status: true,
  keywords: '',
  authors: '',
  minSeconds: 0,
  uniqueAuthor: false,
  preview: true,
  pins: [] as { id: string; name: string }[],
}
export type Settings = typeof defaults
export const read = async () => (await chrome.storage.local.get(defaults)) as Settings
export const write = (changes: Partial<Settings>) => chrome.storage.local.set(changes)
