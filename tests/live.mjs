import { launch } from './browser.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { context, close } = await launch(undefined, true)
try {
  await mkdir('test-results', { recursive: true })
  const p = await context.newPage()
  p.on('pageerror', (e) => {
    if (e.stack?.includes('chrome-extension:')) console.log(e.message)
  })
  let requests = 0
  p.on('response', (r) => {
    if (new URL(r.url()).pathname.endsWith('/feed/rcmd')) requests++
  })
  await p.setViewportSize({ width: 1585, height: 992 })
  await p.goto('https://www.bilibili.com/', { waitUntil: 'domcontentloaded' })
  const snapshot = async () =>
    console.log(
      await p.evaluate(() => ({
        live: !!document.querySelector('bili-nvim'),
        count: document.querySelectorAll('[data-bn-video]').length,
        scroll: scrollY,
        height: document.documentElement.scrollHeight,
        width: document.documentElement.scrollWidth,
        loaded: [...document.querySelectorAll('[data-bn-video] picture img')].filter(
          (x) => x.naturalWidth,
        ).length,
        pos: [...document.querySelectorAll('[data-bn-video]')].findIndex((e) =>
          e.hasAttribute('data-bn-current'),
        ),
        anchor: Math.round(
          document.querySelector('.load-more-anchor')?.getBoundingClientRect().top || 0,
        ),
      })),
      requests,
    )
  await p.waitForTimeout(4300)
  // Dismiss a voluntary sign-in dialog in this disposable logged-out profile only.
  const dismiss = async () => {
    const x = p.locator('.bili-mini-mask .bili-mini-close-icon, .bili-mini-mask .icon-close').first()
    if (await x.isVisible()) await x.click()
  }
  await dismiss()
  await snapshot()
  await p.screenshot({ path: 'test-results/home.png' })
  await p.locator('[data-bn-current]').waitFor({ timeout: 3000 })
  const ids = () =>
    p
      .locator('[data-bn-video]')
      .evaluateAll((xs) => xs.map((x) => x.querySelector('.bili-video-card__image--link').pathname))
  let old = await ids()
  for (let i = 0; i < 3; i++) {
    await dismiss()
    if (i === 1) await p.mouse.wheel(0, 6000)
    else {
      await p.keyboard.press('G')
      await p.keyboard.press('j')
    }
    await p.waitForTimeout(3200)
    await snapshot()
    const now = await ids()
    assert.deepEqual(now.slice(0, old.length), old)
    assert.equal(now.length, new Set(now).size)
    assert.ok(now.length > old.length, 'recommendations did not grow')
    old = now
  }
  await p.screenshot({ path: 'test-results/scroll.png' })
  await dismiss()
  await p.keyboard.press('/')
  await p.locator('bili-nvim input[type=search]').waitFor({ timeout: 2500 })
  await p.screenshot({ path: 'test-results/search.png' })
  await p.keyboard.press('Escape')
  await p.keyboard.press('.')
  await p.locator('bili-nvim .prefs').waitFor({ timeout: 2500 })
  await p.waitForTimeout(400)
  await p.screenshot({ path: 'test-results/settings.png' })
} finally {
  await close()
}
