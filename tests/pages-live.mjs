import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const { context, close } = await launch(undefined, true)
try {
  await mkdir('test-results', { recursive: true })
  const p = await context.newPage()
  p.setDefaultTimeout(6500)
  const dismiss = async () => {
    const x = p.locator('.bili-mini-mask .bili-mini-close-icon,.bili-mini-mask .icon-close').first()
    if (await x.isVisible()) await x.click()
  }
  const screenshot = async (name) => {
    await p.waitForTimeout(400)
    await p.screenshot({ path: 'test-results/' + name + '.png' })
  }
  const go = async (url) => {
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 24000 })
    await p.locator('bili-pages header').waitFor()
    await p.waitForTimeout(4000)
    await dismiss()
  }
  const press = async (key) => {
    await p.keyboard.press(key)
    await p.waitForTimeout(100)
  }
  for (const [name, url] of Object.entries({
    popular: 'https://www.bilibili.com/v/popular/all/',
    rank: 'https://www.bilibili.com/v/popular/rank/all',
    results: 'https://search.bilibili.com/all?keyword=Linux',
  })) {
    await go(url)
    const cursor = p.locator('[data-bn-picked]')
    const first = await cursor.boundingBox()
    await screenshot(name)
    await press('l')
    assert.ok((await cursor.boundingBox()).x > first.x)
    await press('j')
    assert.ok((await cursor.boundingBox()).y > first.y)
    await p.setViewportSize({ width: 620, height: 850 })
    await p.waitForTimeout(400)
    await screenshot(name + '-narrow')
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 620)
    if (name === 'results') {
      assert.ok(
        await p.evaluate(() => {
          const x = document.querySelector('.search-condition-row').getBoundingClientRect()
          const y = document.querySelector('.i_button_more').getBoundingClientRect()
          return x.right <= y.left || x.bottom <= y.top
        }),
      )
    }
    console.log(name, 'grid + narrow passed')
    await p.setViewportSize({ width: 1360, height: 900 })
  }
  await go('https://www.bilibili.com/video/BV1nJ411V7bd/')
  await p.locator('.rcmd-tab').waitFor()
  const v = p.locator('#bilibili-player video').first()
  await v.waitFor()
  const start = await v.boundingBox()
  assert.ok(start.x + start.width < (await p.locator('.rcmd-tab').boundingBox()).x)
  await screenshot('video')
  await press('l')
  await p.locator('.video-pod__item[data-bn-picked]').waitFor()
  await press('j')
  assert.equal(
    await p.locator('.video-pod__item[data-bn-picked]').evaluate((n) => n.classList.contains('active')),
    false,
  )
  await screenshot('episodes')
  await press('Enter')
  await p.waitForURL(/\bp=2\b/)
  await p.waitForTimeout(2300)
  await dismiss()
  console.log('episode 2', await p.evaluate(() => document.documentElement.dataset.bnTab))
  await p.locator('bili-pages .tabs button').filter({ hasText: '评论' }).click()
  await p.locator('#commentapp').waitFor()
  await p.waitForTimeout(1500)
  await press('j')
  assert.ok(await p.locator('#commentapp').evaluate((n) => n.scrollTop > 0))
  console.log(
    'comment scroll',
    await p.locator('#commentapp').evaluate((n) => [n.scrollHeight, n.clientHeight, n.scrollTop]),
  )
  await screenshot('comments')
  await press('i')
  assert.equal(await p.locator('bili-pages footer b').innerText(), 'PLAYER')
  await press('z')
  await screenshot('focus')
  assert.ok((await v.boundingBox()).width > start.width)
  await press('w')
  await p.locator('[data-screen=web]').waitFor()
  await screenshot('webscreen')
  await press('Escape')
  await p.locator('[data-screen=normal]').waitFor()
  await press('Escape')
  assert.equal(await p.locator('bili-pages footer b').innerText(), 'NORMAL')
  await p.setViewportSize({ width: 620, height: 850 })
  await p.evaluate(() => scrollTo(0, 0))
  await screenshot('video-narrow')
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 620)
  console.log('video layout and modes passed')
} finally {
  await close()
}
