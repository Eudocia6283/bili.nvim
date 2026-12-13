import { launch } from './browser.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { context, close } = await launch(undefined, true)
try {
  await mkdir('test-results', { recursive: true })
  for (const [type, url] of Object.entries({
    feed: 'https://t.bilibili.com/',
    history: 'https://www.bilibili.com/account/history',
    later: 'https://www.bilibili.com/watchlater/',
  })) {
    const p = await context.newPage()
    p.on('pageerror', (e) => {
      if (e.stack?.includes('chrome-extension:')) console.log(e.message)
    })
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 28000 })
    await p.locator('html[data-bn-page=' + type + ']').waitFor({ timeout: 18000 })
    await p.waitForTimeout(2800)
    const closeDialog = p
      .locator('.bili-mini-mask .bili-mini-close-icon, .bili-mini-mask .icon-close')
      .first()
    if (await closeDialog.isVisible()) await closeDialog.click()
    await p.waitForTimeout(450)
    for (const [width, tag] of [
      [1360, ''],
      [520, '-narrow'],
    ]) {
      await p.setViewportSize({ width, height: 880 })
      await p.waitForTimeout(320)
      console.log(
        type,
        await p.evaluate(() => [
          location.pathname,
          innerWidth,
          document.documentElement.scrollWidth,
          document.querySelector('bili-pages').shadowRoot.querySelector('header').innerText,
        ]),
      )
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
      if (
        type === 'feed' &&
        (await p.locator('.bili-dyn-home--visitor .bili-dyn-login-register__login-btn').count())
      ) {
        assert.equal(await p.locator('bili-pages .feed-login').isVisible(), width < 900)
      }
      await p.screenshot({ path: 'test-results/' + type + tag + '.png' })
    }
    if (type === 'feed') {
      await p.setViewportSize({ width: 1360, height: 900 })
      const picked = () =>
        p.evaluate(() =>
          Array.from(document.querySelectorAll('.bili-dyn-list__item')).findIndex((n) =>
            n.hasAttribute('data-bn-picked'),
          ),
        )
      assert.equal(await picked(), 0)
      await p.keyboard.press('j')
      assert.equal(await picked(), 1)
      await p.keyboard.press('s')
      await p.locator('.finder input').waitFor({ timeout: 2500 })
      await p.screenshot({ path: 'test-results/finder.png' })
      await p.keyboard.press('Escape')
      assert.equal(await picked(), 1)
    }
    await p.close()
  }
} finally {
  await close()
}
