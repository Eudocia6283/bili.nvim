import assert from 'node:assert/strict'

const www = 'https://www.bilibili.com'
const routes = {
  feed: 'https://t.bilibili.com/',
  favorites: 'https://space.bilibili.com/489/favlist?fid=10',
  history: www + '/history',
  later: www + '/watchlater/list',
}

function fixture(type) {
  const video = (i, cls) => `<div data-id="${i}" class="${cls}">
   <a href="https://space.bilibili.com/123">作者 ${i}</a>
   <a href="${www}/video/BV123${i}/?p=3&t=75" class="bili-video-card__title">第 ${i} 课</a>
   <button class="video-card__delete" onclick="document.body.dataset.removed='yes'">移除</button>
 </div>`
  const rows = Array.from({ length: 16 }, (_, i) =>
    video(i + 1, type === 'later' ? 'video-card video-card--grid' : 'bili-video-card'),
  ).join('')
  const sections = [0, 1]
    .map(
      (k) => `<div class="history-timeline-item"><div class="history-timeline-label">日期 ${k}</div>
 <div class="history-section"><div class="section-cards grid-mode">
 ${Array.from({ length: 8 }, (_, i) => video(k * 8 + i + 1, 'history-card grid-mode')).join('')}
 </div></div></div>`,
    )
    .join('')
  const views = {
    history: `<main class="history-record"><div class="main-head">历史记录</div>
     <div class="history-list"><div class="history-timeline">${sections}</div></div>
     <input aria-label="搜索历史"><div class="history-card"><a href="https://example.org/video/BV12345">站外</a></div></main>`,
    favorites: `<div class="space-favlist"><div class="favlist-aside">
     <div class="fav-sidebar-item"><button class="vui_sidebar-item vui_sidebar-item--active">默认收藏夹</button></div>
     <div class="fav-sidebar-item"><button class="vui_sidebar-item" onclick="document.body.dataset.folder='2'">课程</button></div>
     </div><div class="favlist-main"><div class="fav-list-main"><div class="video-list__content">${rows}</div></div></div></div>`,
    later: `<main class="watchlater-list"><div class="watchlater-list-title">稍后再看</div><div class="watchlater-list-grid">${rows}
   <div class="video-card" data-id="17"><div class="bili-cover-card" onclick="document.body.dataset.native='17'">原生入口</div></div>
   <div class="video-card"><button class="video-card__delete" onclick="document.body.dataset.removed='yes'">移除</button></div>
   </div><div class="vui_pagenation"><button onclick="document.body.dataset.page='2'">下一页</button></div></main>`,
    feed: `<div class="bili-dyn-home--member"><main>
   <div class="bili-dyn-list-tabs"><button class="bili-dyn-list-tabs__item active">全部</button><button class="bili-dyn-list-tabs__item" onclick="document.body.dataset.tab='2'">视频</button></div>
   <div class="bili-dyn-list"><div class="bili-dyn-list__items">
   <div class="bili-dyn-list__item" data-id="1" style="height:1450px"><div class="bili-dyn-time" onclick="document.body.dataset.read='yes'">今天</div><div class="bili-rich-text">长动态</div></div>
   <div class="bili-dyn-list__item" data-id="2">${video(2, 'bili-dyn-card-video')}</div>
   </div></div></main></div>`,
  }
  return `<!doctype html><meta charset="utf-8"><style>
 [data-id]{min-height:156px;display:block}a{color:inherit;display:block}
 </style><div id="app"><div class="bili-header"><div class="right-entry"><a href="https://space.bilibili.com/489">头像</a></div></div>${views[type] || ''}</div>`
}

export async function checkLibrary(t, context, popup) {
  const p = await context.newPage()
  await p.route('https://**/*', (r) => {
    const type = Object.keys(routes).find((k) => routes[k] === r.request().url())
    return r.fulfill({ contentType: 'text/html', body: fixture(type) })
  })
  const press = async (keys) => {
    for (const k of keys.split(' ')) await p.keyboard.press(k)
  }
  const start = async (type) => {
    await p.goto(routes[type])
    await p.locator('html[data-bn-page=' + type + ']').waitFor()
    await p.locator('[data-bn-picked]').waitFor()
    await p.waitForTimeout(180)
  }
  const id = async (n) =>
    assert.equal(await p.locator('[data-bn-picked]').getAttribute('data-id'), String(n))
  const flag = (k) => p.locator('body').getAttribute('data-' + k)
  await t.test('history preserves dates and playback position, finder is local', async () => {
    await start('history')
    await id(1)
    await press(']')
    await id(9)
    await press('[')
    await id(1)
    await press('s')
    const q = p.locator('.finder input')
    await q.waitFor()
    await p.keyboard.insertText('作者 12')
    await p.locator('.finder .matches button').first().waitFor()
    await press('Enter')
    await id(12)
    assert.equal(p.url(), routes.history)
    await press('s ArrowDown Escape')
    await id(12)
    await p.locator('input[aria-label=搜索历史]').focus()
    await p.keyboard.type('sjkl./')
    assert.equal(await p.locator('input[aria-label=搜索历史]').inputValue(), 'sjkl./')
    await p.locator('input[aria-label=搜索历史]').blur()
    await press('Enter')
    await p.waitForURL(www + '/video/BV12312/?p=3&t=75')
  })
  await t.test('favorite folder navigation, SPA and density, cleanup', async () => {
    await start('favorites')
    assert.equal(
      await p.locator('bili-pages nav').getByText('个人空间').getAttribute('href'),
      'https://space.bilibili.com/489',
    )
    await press('l j')
    await id(7)
    await press(']')
    assert.equal(await flag('folder'), '2')
    await p.setViewportSize({ width: 520, height: 840 })
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 520)
    await p.setViewportSize({ width: 1360, height: 900 })
    await p.evaluate(() => {
      history.pushState(null, '', '/489/video')
      document.querySelector('#app').append('x')
    })
    await p.locator('bili-pages').waitFor({ state: 'detached' })
    assert.equal(await p.locator('[data-bn-picked]').count(), 0)
    await p.goBack()
    await p.locator('bili-pages footer').waitFor()
    await popup.locator('input').uncheck()
    await p.locator('bili-pages').waitFor({ state: 'detached' })
    await popup.locator('input').check()
    await p.locator('bili-pages footer').waitFor()
  })
  await t.test('later pagination, no destructive shortcut, native targets, added cards', async () => {
    await start('later')
    await press('a ] G Enter')
    assert.equal(await flag('removed'), null)
    assert.equal(await flag('page'), '2')
    assert.equal(await flag('native'), '17')
    await p
      .locator('.watchlater-list-grid')
      .evaluate((n) =>
        n.insertAdjacentHTML(
          'beforeend',
          '<div class="video-card" data-id="18"><a href="/list/watchlater?bvid=BV12318">播放</a></div>',
        ),
      )
    await p.waitForTimeout(150)
    await press('G')
    await id(18)
    await press('Enter')
    await p.waitForURL(www + '/list/watchlater?bvid=BV12318')
    assert.equal(await p.locator('bili-pages').count(), 0)
  })
  await t.test('long posts scroll before moving, native time and video targets', async () => {
    await start('feed')
    await press('j')
    await id(1)
    assert.ok(await p.evaluate(() => scrollY > 0))
    await press('Enter ]')
    assert.equal(await flag('read'), 'yes')
    assert.equal(await flag('tab'), '2')
    await press('G')
    await id(2)
    await press('Enter')
    await p.waitForURL(www + '/video/BV1232/?p=3&t=75')
  })
  await p.close()
}
