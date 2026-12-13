import { checkLibrary } from './library.mjs'
import { checkPages } from './pages.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolve, join } from 'node:path'
import { homedir } from 'node:os'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { launch } from './browser.mjs'
import { fixture, card } from './fixture.mjs'

const vimium =
  process.env.VIMIUM_PATH ??
  join(
    homedir(),
    '.config/net.imput.helium/Default/Extensions/hfjbmagddngcpeloejdejnfgbamkjaeg/2.13.1_0',
  )
const useVimium = existsSync(vimium)
const url = 'https://www.bilibili.com/'
async function setup(context) {
  const p = context.pages()[0]
  await p.waitForTimeout(1000)
  await p.goto('chrome://extensions/')
  const id = await p
    .locator('extensions-item')
    .filter({ hasText: 'bili.nvim' })
    .first()
    .getAttribute('id')
  const popup = 'chrome-extension://' + id + '/popup.html'
  await p.goto(popup)
  if (useVimium) {
    const [pattern, keys] = await p.locator('code').allTextContents()
    assert.ok(new RegExp(pattern).test(url + '?a=1'))
    assert.ok(new RegExp(pattern).test(url + 'video/BV123'))
    for (const location of [
      url + 'account/history',
      url + 'history',
      url + 'watchlater/list',
      'https://space.bilibili.com/789/favlist?fid=12',
      'https://t.bilibili.com/',
    ])
      assert.ok(new RegExp(pattern).test(location))
    for (const location of [
      'https://space.bilibili.com/789/video',
      'https://t.bilibili.com/123',
      url + 'list/watchlater?bvid=BV111',
    ])
      assert.ok(!new RegExp(pattern).test(location))
    assert.ok(!new RegExp(pattern).test(url + 'v/popular/weekly'))
    assert.ok(new RegExp(pattern).test('https://search.bilibili.com/video?keyword=Linux'))
    const worker =
      context.serviceWorkers().find((w) => w.url().endsWith('background/worker.js')) ||
      (await context.waitForEvent('serviceworker', {
        predicate: (w) => w.url().endsWith('background/worker.js'),
      }))
    await p.goto(new URL('/pages/options.html', worker.url()).href)
    await p.locator('#exclusionRules .pattern').first().waitFor()
    await p.locator('#exclusionAddButton').evaluate((b) => b.click())
    await p.locator('#exclusionRules .pattern').last().fill(pattern)
    await p.locator('#exclusionRules .passKeys').last().fill(keys)
    await p.locator('#saveOptions').click()
    await p.waitForTimeout(600)
    await p.goto(popup)
  }
  return p
}
test('scope and packaging', async () => {
  const manifest = JSON.parse(await readFile('dist/manifest.json', 'utf8'))
  assert.deepEqual(manifest.permissions, ['storage'])
  assert.deepEqual(manifest.content_scripts[0].matches, [url + '*'])
  assert.equal(manifest.background, undefined)
  assert.deepEqual(manifest.content_scripts[1].matches, [
    url + 'video/*',
    url + 'v/popular/*',
    'https://search.bilibili.com/*',
    url + 'history*',
    url + 'account/history*',
    url + 'watchlater/*',
    'https://t.bilibili.com/*',
    'https://space.bilibili.com/*',
  ])
  for (const script of ['content.js', 'pages.js'])
    assert.doesNotMatch(
      await readFile('dist/' + script, 'utf8'),
      /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|document\.cookie)\b/,
    )
})
test('Helium MV3' + (useVimium ? ' + Vimium C' : ''), async (t) => {
  const { context, close } = await launch([resolve('dist'), ...(useVimium ? [vimium] : [])])
  context.setDefaultTimeout(5500)
  try {
    const popup = await setup(context)
    const errors = []
    context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
    await context.route('https://**/*', (r) => r.fulfill({ contentType: 'text/html', body: fixture() }))
    const p = await context.newPage()
    const press = async (keys) => {
      for (const key of keys.split(' ')) await p.keyboard.press(key)
    }
    const current = p.locator('[data-bn-current]')
    const id = async (n) =>
      assert.equal(
        await current.locator('.bili-video-card__image--link').getAttribute('href'),
        '/video/BV1000' + n,
      )
    const startup = async (path = '') => {
      await p.goto(url + path)
      await current.waitFor()
      await p.waitForTimeout(400)
    }
    await t.test('Kitty background covers the page, shadow UI and popup', async () => {
      await startup()
      const expected = await p.evaluate(() => {
        const probe = document.createElement('div')
        probe.style.backgroundColor = 'var(--bn-bg)'
        document.body.append(probe)
        const color = getComputedStyle(probe).backgroundColor
        probe.remove()
        return color
      })
      assert.match(expected, /^rgb\(/)
      const background = (node) => getComputedStyle(node).backgroundColor
      for (const selector of [
        'html',
        'body',
        '#app',
        '[data-bn-grid]',
        '[data-bn-current]',
        '.bili-video-card__wrap',
        'bili-nvim aside',
        'bili-nvim header',
        'bili-nvim footer',
      ]) {
        assert.equal(await p.locator(selector).first().evaluate(background), expected, selector)
      }
      for (const key of ['/', '.']) {
        await press(key)
        assert.equal(await p.locator('bili-nvim [role=dialog]').evaluate(background), expected)
        await press('Escape')
      }
      assert.equal(await popup.locator('body').evaluate(background), expected)
    })
    await t.test('query strings, duplicate filtering, width and Vimium pass keys', async () => {
      await startup('?spm_id_from=test')
      await id(1)
      assert.equal(await p.locator('[data-bn-video]').count(), 26)
      assert.equal(await p.locator('bili-nvim input').count(), 0)
      assert.equal(await p.locator('.recommended-swipe').isVisible(), false)
      if (useVimium) {
        const created = context.waitForEvent('page')
        await press('t')
        await (await created).close()
        await p.bringToFront()
      }
      await press('l 2 j')
      await id(10)
      await press('k h')
      await id(5)
      await press('g g h j')
      await p.locator('aside .selected').filter({ hasText: '动态' }).waitFor()
      await press('l Space e')
      await p.waitForFunction(() => document.documentElement.hasAttribute('data-bn-fold'))
      assert.equal(await p.locator('bili-nvim aside').isVisible(), false)
      await press('Space e')
      await p.waitForFunction(() => !document.documentElement.hasAttribute('data-bn-fold'))
      await press('a')
      assert.equal(await p.locator('body').getAttribute('data-saved'), '1')
      await press('b')
      await p.locator('bili-nvim .pin').waitFor()
      await press('p')
      await p.locator('.preview h3').waitFor()
      await press('Escape')
    })
    await t.test(
      'wheel and keyboard share a visible cursor, native dialog and IME retain their keys',
      async () => {
        await startup()
        await p.mouse.move(3, 3)
        await p.mouse.wheel(0, 850)
        await p.waitForFunction(
          () =>
            scrollY > 500 && document.querySelector('[data-bn-current]').getBoundingClientRect().top > 0,
        )
        const before = await current.locator('a').first().getAttribute('href')
        await press('j')
        assert.notEqual(await current.locator('a').first().getAttribute('href'), before)
        await press('k')
        assert.equal(await current.locator('a').first().getAttribute('href'), before)
        await p.evaluate(() => {
          document.body.appendChild(document.createElement('div')).className = 'bili-mini-mask'
        })
        await press('. / j')
        assert.equal(await p.locator('[role=dialog]').count(), 0)
        await p.evaluate(() => {
          document.querySelector('.bili-mini-mask').remove()
          document.body.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'j', isComposing: true, bubbles: true }),
          )
        })
        assert.equal(await current.locator('a').first().getAttribute('href'), before)
      },
    )
    await t.test('keyboard load, search, dialog focus and editing', async () => {
      await startup()
      await press('G j')
      await p
        .locator('.load-more-anchor')
        .evaluate(
          (n, html) => n.insertAdjacentHTML('beforebegin', html),
          [28, 29, 30, 31, 32].map((i) => card(i)).join(''),
        )
      await p.locator('[data-bn-current] a[href="/video/BV100031"]').first().waitFor()
      const y = await p.evaluate(() => scrollY)
      assert.ok(y > 0)
      await press('/')
      const q = p.locator('bili-nvim input')
      await q.waitFor()
      await p.keyboard.type('jk / .')
      await p.keyboard.insertText(' 中文')
      assert.equal(await q.inputValue(), 'jk / . 中文')
      await press('Escape')
      await id(31)
      assert.equal(await p.evaluate(() => scrollY), y)
      await press('.')
      await p.locator('.prefs').waitFor()
      await press('Escape')
      assert.equal(await p.evaluate(() => scrollY), y)
      await press('Shift+?')
      await p.locator('.help').waitFor()
      await press('Escape')
      await p.evaluate(() => {
        const input = document.body.appendChild(document.createElement('textarea'))
        input.focus()
      })
      await p.keyboard.type('j.b/k')
      assert.equal(await p.locator('textarea').inputValue(), 'j.b/k')
    })
    await t.test('filters, preferences, narrow layout, restore original page', async () => {
      await startup()
      await press('.')
      await p.getByText('紧凑', { exact: true }).click()
      await p.locator('.prefs input[type=number]').fill('60')
      await p.locator('.prefs input[type=text]').first().fill('视频2, 视频3')
      await p.locator('.prefs input[type=text]').last().fill('作者5，6')
      await p.locator('.prefs input[type=checkbox]').last().check()
      await p.getByText('保存', { exact: true }).click()
      await p.locator('html[data-bn=compact]').waitFor()
      const visible = await p.locator('[data-bn-video] .bili-video-card__info--tit').allTextContents()
      assert.deepEqual(visible, [
        '视频1',
        '视频4',
        ...Array.from({ length: 13 }, (_, i) => '视频' + (i + 7)),
      ])
      await press('j')
      await id(10)
      await p.setViewportSize({ width: 440, height: 840 })
      await press('j')
      await id(11)
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 440)
      await popup.locator('input').uncheck()
      await p.locator('bili-nvim').waitFor({ state: 'detached' })
      assert.equal(await p.locator('[data-bn-video],[data-bn-current],[data-bn-views]').count(), 0)
      assert.equal(await p.locator('.recommended-swipe').isVisible(), true)
      await popup.locator('input').check()
      await current.waitFor()
      assert.equal(await p.locator('[data-bn-video]').count(), 15)
      await p.setViewportSize({ width: 1360, height: 900 })
    })
    await t.test('full filtering pauses the feed until a manual request', async () => {
      await startup()
      await press('.')
      await p.locator('.prefs input[type=text]').first().fill('视频')
      await p.getByText('保存', { exact: true }).click()
      await p.locator('[data-bn-paused]').waitFor()
      assert.equal(await p.locator('.load-more-anchor').isVisible(), false)
      await press('j')
      await p.locator('.load-more-anchor').waitFor()
      await p
        .locator('.load-more-anchor')
        .evaluate((n, html) => n.insertAdjacentHTML('beforebegin', html), card(50))
      await p.locator('[data-bn-paused]').waitFor()
      await press('.')
      await p.locator('.prefs input[type=text]').first().fill('')
      await p.getByText('保存', { exact: true }).click()
      await current.waitFor()
    })
    await t.test('new tab, same tab, video page isolation and search URL', async () => {
      await startup()
      const tab = context.waitForEvent('page')
      await press('Shift+Enter')
      const video = await tab
      await video.waitForURL(url + 'video/BV10001')
      await video.close()
      await p.bringToFront()
      await press('Enter')
      await p.waitForURL(url + 'video/BV10001')
      assert.equal(await p.locator('bili-nvim').count(), 0)
      await startup()
      await press('/')
      await p.keyboard.insertText('键盘 & tea')
      await press('Enter')
      await p.waitForURL('https://search.bilibili.com/**')
      assert.equal(new URL(p.url()).searchParams.get('keyword'), '键盘 & tea')
    })
    await checkPages(t, context, popup)
    await checkLibrary(t, context, popup)
    assert.deepEqual(errors, [])
  } finally {
    await close()
  }
})
