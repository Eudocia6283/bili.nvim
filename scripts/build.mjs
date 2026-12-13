import { build } from 'esbuild'
import { cp, readFile, writeFile, mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Only copy validated colour literals. Do not expose file paths or shell config.
const path =
  process.env.BILI_NVIM_THEME ||
  join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'kitty/themes/noctalia.conf')
const colors = {
  background: '#161311',
  foreground: '#eee6e2',
  selection_background: '#4b423d',
  selection_foreground: '#cfc1ba',
  color8: '#9a8b84',
  color1: '#ffb4ab',
  color3: '#d2b2a2',
  color4: '#accfae',
  active_tab_background: '#f1d2c2',
  active_tab_foreground: '#45291d',
}
const roles = ['bg', 'fg', 'select', 'sub', 'muted', 'error', 'alt', 'green', 'accent', 'on-accent']
try {
  const text = await readFile(path, 'utf8')
  const entries = Object.fromEntries(
    [...text.matchAll(/^\s*(\w+)\s+(#[\da-f]{6})\s*$/gim)].map((m) => [m[1], m[2]]),
  )
  for (const key of Object.keys(colors)) {
    if (!entries[key]) throw new Error('Missing kitty colour: ' + key)
    colors[key] = entries[key]
  }
  console.log('Using local Kitty theme')
} catch (error) {
  if (process.env.BILI_NVIM_THEME || error.code !== 'ENOENT') throw error
  console.warn('Using built-in Noctalia palette')
}
await mkdir('dist', { recursive: true })
await cp('static', 'dist', { recursive: true })
await cp('node_modules/preact/LICENSE', 'dist/PREACT-LICENSE.txt')
const vars = Object.values(colors)
  .map((color, i) => '  --bn-' + roles[i] + ': ' + color + ';')
  .join('\n')
await writeFile('dist/theme.css', 'html[data-bn],html[data-bn-page],html.bn-popup {\n' + vars + '\n}\n')
await build({
  entryPoints: ['src/content.tsx', 'src/pages.tsx', 'src/popup.tsx'],
  bundle: true,
  outdir: 'dist',
  format: 'iife',
  target: 'chrome120',
  loader: { '.css': 'text' },
  define: { 'process.env.NODE_ENV': '"production"' },
})
