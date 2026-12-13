import assert from 'node:assert/strict'
const site = 'https://www.bilibili.com'
const href = (i) => site + '/video/BV2000' + i + '/'
function card(i, type) {
  const tag = type === 'rank' ? 'li' : 'div'
  const cls = {
    video: 'video-page-card-small',
    rank: 'rank-item',
    popular: 'video-card',
    search: 'bili-video-card',
  }[type]
  const html = `<${tag} class="${cls}"><a href="${href(i)}" style="display:block;height:100px">视频 ${i}</a></${tag}>`
  return type === 'search' ? `<div class="col_3">${html}</div>` : html
}
export function pageFixture(request) {
  const { pathname, hostname } = new URL(request)
  const type =
    hostname === 'search.bilibili.com'
      ? 'search'
      : pathname.startsWith('/video/')
        ? 'video'
        : pathname.includes('rank')
          ? 'rank'
          : 'popular'
  const rows = Array.from({ length: 24 }, (_, i) => card(i + 1, type)).join('')
  const video = `<div class="video-container-v1">
 <div class="left-container">
 <div class="video-info-container">标题</div>
 <div class="player-wrap"><div id="bilibili-player"><div class="bpx-player-container" data-screen="normal">
 <div class="bpx-player-video-area"><video preload="auto" src="/tone.wav"></video></div>
 <div class="bpx-player-ctrl-play" onclick="document.body.dataset.play='1'"></div>
 <div class="bpx-player-ctrl-web" onclick="this.parentElement.dataset.screen=this.parentElement.dataset.screen==='web'?'normal':'web'"></div>
 <div class="bpx-player-ctrl-full" onclick="document.body.dataset.full='1'"></div>
 <div class="bpx-player-dm-switch"><input type="checkbox" checked></div>
 </div></div></div>
 <div id="commentapp"><textarea></textarea><div style="height:2500px"></div></div>
 </div>
 <div class="right-container"><div class="right-container-inner">
 <div class="up-panel-container">UP</div>
 <div class="video-pod-above-modules"><div id="danmukuBox">弹幕</div></div>
 <div class="rcmd-tab"><div class="video-pod"><div class="video-pod__body">
 <div class="video-pod__item active">P1</div>
 <div class="video-pod__item" onclick="document.body.dataset.p='2'">P2</div>
 </div></div><div class="recommend-list-v1">${rows}</div></div>
 </div></div></div>
`
  const other = {
    search: `<div class="search-layout"><div class="search-page"><div class="video-list row">${rows}</div><div class="vui_pagenation"><button onclick="document.body.dataset.next='1'">下一页</button></div></div></div>`,
    popular: `<div class="popular-container"><div class="popular-video-container"><div class="card-list">${rows}</div></div></div>`,
    rank: `<div class="popular-container"><div class="rank-container"><ul class="rank-list">${rows}</ul></div></div>`,
  }
  return (
    '<!doctype html><meta charset="utf-8"><div id="app">' +
    (type === 'video' ? video : other[type]) +
    '</div>'
  )
}
export async function checkPages(t, context, popup) {
  const p = await context.newPage()
  await p.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: pageFixture(r.request().url()) }),
  )
  // A real media timeline is shared by the extension and webpage isolated worlds.
  const wave = Buffer.alloc(44 + 8000 * 200, 128)
  wave.write('RIFF', 0)
  wave.writeUInt32LE(wave.length - 8, 4)
  wave.write('WAVEfmt ', 8)
  wave.writeUInt32LE(16, 16)
  wave.writeUInt16LE(1, 20)
  wave.writeUInt16LE(1, 22)
  wave.writeUInt32LE(8000, 24)
  wave.writeUInt32LE(8000, 28)
  wave.writeUInt16LE(1, 32)
  wave.writeUInt16LE(8, 34)
  wave.write('data', 36)
  wave.writeUInt32LE(wave.length - 44, 40)
  await p.route('**/tone.wav', (r) => {
    const start = Number(
      r
        .request()
        .headers()
        .range?.match(/bytes=(\d+)-/)?.[1] || 0,
    )
    return r.fulfill({
      status: 206,
      headers: {
        'Accept-Ranges': 'bytes',
        'Content-Range': 'bytes ' + start + '-' + (wave.length - 1) + '/' + wave.length,
      },
      contentType: 'audio/wav',
      body: wave.subarray(start),
    })
  })
  const press = async (keys) => {
    for (const key of keys.split(' ')) await p.keyboard.press(key)
  }
  const start = async (url) => {
    await p.goto(url)
    await p.locator('bili-pages footer').waitFor()
    await p.waitForTimeout(200)
  }
  const id = async (i) =>
    assert.equal(await p.locator('[data-bn-picked] a').getAttribute('href'), href(i))
  const mode = async (name) => assert.equal(await p.locator('bili-pages footer b').innerText(), name)
  await t.test('video keyboard controls, mode boundaries, web fullscreen and focus', async () => {
    await start(href(0))
    await mode('NORMAL')
    await id(1)
    await press('j')
    await id(2)
    await p.waitForFunction(() => document.querySelector('video').duration === 200)
    await p.locator('video').evaluate((v) => (v.currentTime = 20))
    await p.waitForFunction(() => document.querySelector('video').currentTime === 20)
    await press('i l k j m d ]')
    await mode('PLAYER')
    assert.deepEqual(
      await p.locator('video').evaluate((v) => [v.currentTime, v.volume, v.muted, v.playbackRate]),
      [25, 0.95, true, 1.25],
    )
    assert.equal(await p.locator('.bpx-player-dm-switch input').isChecked(), false)
    await press('6 h Space Enter')
    assert.equal(await p.locator('video').evaluate((v) => v.currentTime), 115)
    assert.equal(await p.locator('body').getAttribute('data-play'), '1')
    assert.equal(await p.locator('body').getAttribute('data-full'), '1')
    const width = (await p.locator('.player-wrap').boundingBox()).width
    await press('z')
    assert.ok((await p.locator('.player-wrap').boundingBox()).width > width)
    assert.equal(await p.locator('.rcmd-tab').isVisible(), false)
    await press('w')
    await p.locator('.bpx-player-container[data-screen=web]').waitFor({ state: 'attached' })
    await press('Escape Escape')
    await mode('NORMAL')
    assert.equal(await p.locator('.rcmd-tab').isVisible(), true)
  })
  await t.test(
    'episodes, independent comments, typing, navigation updates, disable and restore',
    async () => {
      await start(href(0))
      assert.equal(await p.locator('.video-pod').isVisible(), false)
      await press('l')
      assert.equal(await p.locator('.video-pod').isVisible(), true)
      assert.equal(await p.locator('.recommend-list-v1').isVisible(), false)
      await press('j Enter')
      assert.equal(await p.locator('body').getAttribute('data-p'), '2')
      await press('l j')
      assert.ok(await p.locator('#commentapp').evaluate((n) => n.scrollTop > 0))
      assert.equal(await p.evaluate(() => scrollY), 0)
      await p.locator('textarea').focus()
      await p.keyboard.type('jiw.z/ ')
      assert.equal(await p.locator('textarea').inputValue(), 'jiw.z/ ')
      await p.locator('textarea').blur()
      await press('l')
      assert.equal(await p.locator('#danmukuBox').isVisible(), true)
      await press('i')
      await p.evaluate(() => {
        history.pushState(null, '', '/video/BV30000/')
        document.querySelector('.video-info-container').textContent = '新视频'
      })
      await p.locator('html[data-bn-tab=recommend]').waitFor()
      await mode('NORMAL')
      await press('.')
      await p.locator('bili-pages .prefs').waitFor()
      await press('Escape')
      await popup.locator('input').uncheck()
      await p.locator('bili-pages').waitFor({ state: 'detached' })
      assert.equal(await p.locator('[data-bn-page],[data-bn-picked]').count(), 0)
      assert.equal(
        await p.evaluate(() => document.documentElement.style.getPropertyValue('--bp-player-height')),
        '',
      )
      await popup.locator('input').check()
      await p.locator('bili-pages footer').waitFor()
    },
  )
  for (const [name, url] of Object.entries({
    search: 'https://search.bilibili.com/all?keyword=Linux',
    popular: site + '/v/popular/all/',
    rank: site + '/v/popular/rank/all',
  })) {
    await t.test(name + ' grid, Vim keys, navigation and search', async () => {
      await start(url)
      await id(1)
      await press('l j')
      await id(7)
      await press('g g G')
      await id(24)
      await press('g g')
      if (name === 'search') {
        await press(']')
        assert.equal(await p.locator('body').getAttribute('data-next'), '1')
      }
      await press('/')
      assert.equal(await p.locator('bili-pages input').inputValue(), name === 'search' ? 'Linux' : '')
      await p.keyboard.type('jk.')
      await press('Escape')
      await id(1)
      await press('l Enter')
      await p.waitForURL(href(2))
      await p.locator('html[data-bn-page=video]').waitFor()
      await mode('NORMAL')
    })
  }
  await p.close()
}
