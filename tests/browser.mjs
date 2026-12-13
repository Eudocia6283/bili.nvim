import { chromium } from 'playwright-core'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export async function launch(extensions = [resolve('dist')], live = false) {
  const tmp = await mkdtemp(join(tmpdir(), 'bili-test-'))
  const context = await chromium.launchPersistentContext(join(tmp, 'profile'), {
    headless: true,
    executablePath: process.env.BROWSER_PATH || '/opt/helium-browser-bin/helium',
    env: { ...process.env, HOME: tmp, XDG_CONFIG_HOME: tmp, XDG_CACHE_HOME: tmp },
    ignoreDefaultArgs: ['--disable-extensions'],
    viewport: { width: 1360, height: 900 },
    args: [
      '--no-proxy-server',
      '--disable-background-networking',
      ...(live ? [] : ['--host-resolver-rules=MAP * ~NOTFOUND']),
      '--disable-extensions-except=' + extensions.join(','),
      '--load-extension=' + extensions.join(','),
    ],
  })
  return {
    context,
    async close() {
      await context.close()
      await rm(tmp, { recursive: true, force: true })
    },
  }
}
