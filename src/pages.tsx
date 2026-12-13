import { isLibrary, libraryNames, changeSection, type Library } from './library'
import { Finder } from './finder'
import { profile } from './feed'
import { render } from 'preact'
import { read, write, type Settings } from './config'
import { Icon, SearchForm } from './ui'
import { pageType, container, items, move, openItem, type Page, type Entry } from './catalog'
import { control, panelNode, panels, screen, selectPanel, tabs, type Tab } from './player'
import base from './ui.css'
import pageCSS from './pages.css'

const root = document.documentElement
const host = document.createElement('bili-pages')
const shadow = host.attachShadow({ mode: 'open' })
const site = 'https://www.bilibili.com'
const query = () => new URLSearchParams(location.search).get('keyword') || ''
type Dialog = '' | 'finder-panel' | 'search' | 'help' | 'settings'
let page: Page | undefined, settings: Settings
let dialog: Dialog = '',
  tab: Tab = 'recommend',
  playing = false,
  focus = false
let selected: Entry | undefined
let list: Entry[] = [],
  index = 0,
  available: Tab[] = []
let path = '',
  message = '',
  lastG = 0,
  timer = 0,
  frame = 0
let pageNode: HTMLElement | null = null
const compact = () => innerWidth <= 980
const playerMode = () => page === 'video' && (playing || screen() !== 'normal')
function toast(text: string) {
  clearTimeout(timer)
  message = text
  timer = window.setTimeout(() => {
    message = ''
    paint()
  }, 1200)
  paint()
}
function toggleFocus() {
  focus = !focus
  root.toggleAttribute('data-bn-focus', focus)
  playing = focus
  window.scrollTo(0, 0)
  paint()
}
function switchPanel(next: Tab) {
  if (focus) toggleFocus()
  playing = false
  tab = next
  selectPanel(next)
  index =
    next === 'episode'
      ? Math.max(
          0,
          items('video', tab).findIndex((x) => x.box.matches('.active,.on,.current')),
        )
      : 0
  selected?.box.removeAttribute('data-bn-picked')
  selected = undefined
  updateList()
  if (next === 'episode' && !compact()) list[index]?.box.scrollIntoView({ block: 'nearest' })
  if (compact()) requestAnimationFrame(() => panelNode(next)?.scrollIntoView({ block: 'start' }))
}
function open(next: Dialog) {
  dialog = next
  root.toggleAttribute('data-bn-modal', !!next)
  paint()
  const ctrl = shadow.querySelector<HTMLInputElement>('input[type=search]')
  if (ctrl) {
    if (page === 'search') ctrl.value = query()
    ctrl.focus()
    ctrl.select()
  } else if (next) shadow.querySelector<HTMLButtonElement>('.close')?.focus()
  else (document.activeElement as HTMLElement)?.blur()
}
function help() {
  if (isLibrary(page)) {
    const section = {
      history: '跳转到前后日期',
      later: '原生分页（如有）',
      feed: '切换动态分类',
      favorites: '切换收藏夹',
    }
    return (
      <>
        <h2>{libraryNames[page]}快捷键</h2>
        <dl>
          {[
            [page === 'feed' ? 'j k' : 'h j k l', page === 'feed' ? '逐条浏览长动态' : '在条目间移动'],
            ['gg / G', '第一项或最后一项'],
            ['[ / ]', section[page]],
            ['Enter', '打开当前项'],
            ['Shift Enter', '新标签打开链接'],
            ['s', '查找本页已加载的内容'],
            ['/', '搜索全站'],
            ['. · ? · Esc', '设置、帮助、返回'],
          ].map(([k, v]) => (
            <>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </>
          ))}
        </dl>
      </>
    )
  }
  const common = [
    ['/ · . · ?', '搜索、设置、帮助'],
    ['Esc', '退出当前操作'],
  ]
  const keys =
    page === 'video'
      ? [
          ['i · 空格', '进入播放器 · 播放或暂停'],
          ['h / l', '浏览时切换侧栏标签'],
          ['j / k', '浏览列表或滚动评论'],
          ['Enter', '打开选中项，播放器内全屏'],
          ['z · w', '专注模式 · 网页全屏'],
          ['PLAYER', '按 Esc 回到浏览模式'],
          ['h / l · j / k', '前后 5 秒 · 调节音量'],
          ['d · m', '弹幕 · 静音'],
          ['[ / ] · 0–9', '调整倍速 · 定位进度'],
        ]
      : [
          ['h j k l', '左下上右移动'],
          ['gg / G', '首项或当前末项'],
          ['Enter', '打开选中视频'],
          ['Shift Enter', '新标签页打开'],
          ['a', '原生稍后再看'],
          ...(page === 'search' ? [['[ / ]', '上一页或下一页']] : []),
        ]
  return (
    <>
      <h2>快捷键</h2>
      <dl>
        {[...keys, ...common].map(([k, v]) => (
          <>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </>
        ))}
      </dl>
    </>
  )
}

function LibraryNav({ current }: { current: Library }) {
  const uid = profile().uid
  const space =
    location.hostname === 'space.bilibili.com'
      ? location.origin + '/' + location.pathname.split('/')[1]
      : ''
  const login =
    current === 'feed' &&
    document.querySelector<HTMLElement>('.bili-dyn-home--visitor .bili-dyn-login-register__login-btn')
  const links = {
    feed: 'https://t.bilibili.com/',
    later: site + '/watchlater/list',
    favorites: uid
      ? 'https://space.bilibili.com/' + uid + '/favlist'
      : current === 'favorites'
        ? location.href
        : '',
    history: site + '/history',
  }
  return (
    <>
      <nav class="library-nav">
        <a href={site + '/'}>推荐</a>
        {(Object.keys(links) as Library[]).map(
          (k) =>
            links[k] && (
              <a
                href={links[k]}
                class={current === k ? 'current' : ''}
                aria-current={current === k ? 'page' : undefined}
              >
                {libraryNames[k]}
              </a>
            ),
        )}
        {space && <a href={space}>个人空间</a>}
      </nav>
      {login && (
        <button class="feed-login" onClick={() => login.click()}>
          登录
        </button>
      )}
      {!!list.length && (
        <span class="library-count">
          <strong>{index + 1}</strong> / {list.length}
        </span>
      )}
    </>
  )
}
function jump(entry: Entry) {
  const n = list.findIndex((x) => x.box === entry.box)
  if (n < 0) return
  index = n
  open('')
  entry.box.scrollIntoView({ block: entry.box.offsetHeight > innerHeight - 150 ? 'start' : 'center' })
}
function Shell() {
  const video = page === 'video'
  const player = playerMode()
  const hidden = video && screen() !== 'normal'
  const visible = video && !focus && !hidden
  const mode = dialog === 'search' || dialog === 'finder-panel' ? 'INSERT' : player ? 'PLAYER' : 'NORMAL'
  return (
    <>
      <style>{base + pageCSS}</style>
      {!hidden && (
        <>
          <header>
            <a href={site + '/'} class="brand">
              <Icon name="logo" />
              <strong>bili.nvim</strong>
            </a>
            {isLibrary(page) ? (
              <LibraryNav current={page} />
            ) : (
              <nav>
                <a href={site + '/'}>推荐</a>
                <a href={site + '/v/popular/all/'} class={page === 'popular' ? 'active' : ''}>
                  热门
                </a>
                <a href={site + '/v/popular/rank/all'} class={page === 'rank' ? 'active' : ''}>
                  排行榜
                </a>
              </nav>
            )}
            {video && (
              <button
                class="focus"
                onClick={(e) => {
                  e.currentTarget.blur()
                  toggleFocus()
                }}
                aria-pressed={focus}
              >
                {focus ? '退出专注' : '专注'} <kbd>z</kbd>
              </button>
            )}
            {page === 'search' && (
              <button class="keyword" onClick={() => open('search')}>
                {query()}
              </button>
            )}
            {visible && (
              <div class="tabs">
                {available.map((t) => (
                  <button
                    key={t}
                    aria-pressed={tab === t}
                    onClick={(e) => {
                      e.currentTarget.blur()
                      switchPanel(t)
                    }}
                  >
                    {panels[t].name}
                  </button>
                ))}
              </div>
            )}
          </header>
          {visible && tab === 'comments' && !panelNode('comments') && (
            <div class="waiting">评论暂未加载</div>
          )}
          {settings.status && (
            <footer>
              <b>{mode}</b>
              {dialog ? (
                <span>
                  <kbd>Esc</kbd> 返回
                </span>
              ) : isLibrary(page) ? (
                <>
                  <span>
                    <kbd>j</kbd>
                    <kbd>k</kbd> 浏览
                  </span>
                  <span>
                    <kbd>Enter</kbd> 打开
                  </span>
                  <span>
                    <kbd>s</kbd> 本页查找
                  </span>
                  <span>
                    <kbd>/</kbd> 全站搜索
                  </span>
                </>
              ) : video ? (
                player ? (
                  <>
                    <span>
                      <kbd>h</kbd>
                      <kbd>l</kbd> 进度
                    </span>
                    <span>
                      <kbd>j</kbd>
                      <kbd>k</kbd> 音量
                    </span>
                    <span>
                      <kbd>d</kbd> 弹幕
                    </span>
                    <span>
                      <kbd>Esc</kbd> 浏览
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      <kbd>i</kbd> 播放器
                    </span>
                    <span>
                      <kbd>h</kbd>
                      <kbd>l</kbd> 切换面板
                    </span>
                    <span>
                      <kbd>j</kbd>
                      <kbd>k</kbd> 浏览
                    </span>
                    <span>
                      <kbd>Space</kbd> 播放
                    </span>
                  </>
                )
              ) : (
                <>
                  <span>
                    <kbd>h</kbd>
                    <kbd>j</kbd>
                    <kbd>k</kbd>
                    <kbd>l</kbd> 移动
                  </span>
                  <span>
                    <kbd>Enter</kbd> 播放
                  </span>
                  <span>
                    <kbd>/</kbd> 搜索
                  </span>
                </>
              )}
              <button onClick={() => open('help')}>
                <kbd>?</kbd> 帮助
              </button>
            </footer>
          )}
        </>
      )}
      {message && <output>{message}</output>}
      {dialog && (
        <div
          class={'overlay ' + dialog}
          onClick={(e) => {
            if (e.target === e.currentTarget) open('')
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={
              { 'finder-panel': '本页查找', search: '搜索', help: '帮助', settings: '设置' }[dialog]
            }
          >
            <button class="close" aria-label="关闭" onClick={() => open('')}>
              <Icon name="close" />
            </button>
            {dialog === 'finder-panel' ? (
              <Finder entries={list} jump={jump} />
            ) : dialog === 'search' ? (
              <SearchForm />
            ) : dialog === 'help' ? (
              help()
            ) : (
              <div class="prefs">
                <h2>{video ? '播放页' : '列表'}设置</h2>
                {video ? (
                  <label>
                    下次进入视频时默认专注
                    <input
                      type="checkbox"
                      checked={settings.focusVideo}
                      onChange={(e) => write({ focusVideo: e.currentTarget.checked })}
                    />
                  </label>
                ) : page === 'feed' ? null : (
                  <>
                    <h4>网格密度 · 与首页共用</h4>
                    <div class="choices">
                      {['wide', 'standard', 'compact'].map((value, i) => (
                        <button
                          aria-pressed={settings.density === value}
                          onClick={() => write({ density: value })}
                        >
                          {['舒适', '标准', '紧凑'][i]}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <label>
                  显示底部状态栏
                  <input
                    type="checkbox"
                    checked={settings.status}
                    onChange={(e) => write({ status: e.currentTarget.checked })}
                  />
                </label>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  )
}
function paint() {
  if (!page) return
  const next = page === 'video' && playerMode() ? undefined : list[index]
  if (next?.box !== selected?.box) {
    selected?.box.removeAttribute('data-bn-picked')
    next?.box.setAttribute('data-bn-picked', '')
  }
  selected = next
  render(<Shell />, shadow)
}
function updateList() {
  if (!page) return
  list = items(page, tab)
  const old = selected
    ? list.findIndex((x) => x.box === selected!.box)
    : tab === 'episode'
      ? list.findIndex((x) => x.box.matches('.active,.on,.current'))
      : -1
  index = old >= 0 ? old : Math.max(0, Math.min(index, list.length - 1))
  paint()
}
function walk(key: string) {
  if (!page) return
  const node = page === 'video' ? panelNode(tab) : null
  if (!list.length) {
    const area = node?.querySelector<HTMLElement>('.bui-long-list-wrap,.bui-collapse-body') || node
    const scroll = area && area.scrollHeight > area.clientHeight ? area : window
    if (key === 'G' || key === 'gg') scroll.scrollTo(0, key === 'G' ? 1e7 : 0)
    else if (key === 'j' || key === 'k') scroll.scrollBy(0, key === 'j' ? 138 : -138)
    return
  }
  if (page === 'feed' && (key === 'j' || key === 'k')) {
    const rect = list[index].box.getBoundingClientRect()
    const top = (shadow.querySelector('header')?.getBoundingClientRect().bottom ?? 0) + 12
    const bottom = (shadow.querySelector('footer')?.getBoundingClientRect().top ?? innerHeight) - 12
    const height = bottom - top
    if (
      rect.height > height &&
      ((key === 'j' && rect.bottom > bottom + 2) || (key === 'k' && rect.top < top - 2))
    ) {
      window.scrollBy(
        0,
        key === 'j'
          ? Math.min(height * 0.7, rect.bottom - bottom)
          : Math.max(-height * 0.7, rect.top - top),
      )
      return
    }
  }
  const previous = index
  index = move(list, index, key)
  paint()
  const box = list[index].box
  if (node && !compact()) {
    const rail = box.closest<HTMLElement>('.rec-list-scroll, .video-pod__body, .list-box') || node
    const viewport = rail.scrollHeight > rail.clientHeight ? rail : node
    const r = box.getBoundingClientRect(),
      b = viewport.getBoundingClientRect()
    if (r.top < b.top + 8) viewport.scrollBy(0, r.top - b.top - 8)
    else if (r.bottom > b.bottom - 8) viewport.scrollBy(0, r.bottom - b.bottom + 8)
  } else {
    const tall = page === 'feed' && box.offsetHeight > innerHeight - 150
    box.scrollIntoView({ block: tall ? (key === 'k' ? 'end' : 'start') : 'nearest' })
    if (
      previous === index &&
      key === 'j' &&
      (page === 'popular' || page === 'feed' || page === 'history')
    )
      window.scrollTo(0, document.documentElement.scrollHeight)
  }
}

// Reconcile the keyboard cursor when a wheel or scrollbar moves the selection out of view.
let scrollFrame = 0
function followScroll(event: Event) {
  if (scrollFrame || dialog || !page || !selected || playerMode()) return
  const panel = page === 'video' ? panelNode(tab) : null
  if (panel && !compact() && !(event.target instanceof Element && panel.contains(event.target))) return
  if (!panel && event.target !== document) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    if (!page || !selected || dialog || playerMode()) return
    const bounds =
      panel && !compact()
        ? (tab === 'episode'
            ? panel.querySelector('.video-pod__body') || panel
            : panel
          ).getBoundingClientRect()
        : null
    const top = bounds?.top ?? shadow.querySelector('header')?.getBoundingClientRect().bottom ?? 0
    const bottom =
      bounds?.bottom ?? shadow.querySelector('footer')?.getBoundingClientRect().top ?? innerHeight
    const cursor = selected.box.getBoundingClientRect()
    if (cursor.bottom > top && cursor.top < bottom) return
    const forward = cursor.bottom <= top
    let best = Infinity,
      next = index
    for (let i = 0; i < list.length; i++) {
      const r = list[i].box.getBoundingClientRect()
      if (!r.height || r.bottom <= top || r.top >= bottom) continue
      const dy = forward ? r.top - top : bottom - r.bottom
      const score = (dy < 0 ? innerHeight : dy) * 10 + Math.abs(cursor.left - r.left)
      if (score < best) {
        best = score
        next = i
      }
    }
    if (next !== index) {
      index = next
      paint()
    }
  })
}

function keydown(e: KeyboardEvent) {
  if (
    !page ||
    pageType() !== page ||
    e.isComposing ||
    e.keyCode === 229 ||
    e.defaultPrevented ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return
  const key = e.key
  const target = e.composedPath()[0]
  const stop = () => {
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  if (dialog) {
    if (key === 'Escape') {
      stop()
      open('')
    } else if (key === 'Tab') {
      const nodes = [...shadow.querySelectorAll<HTMLElement>('[role=dialog] :is(button,input)')]
      const i = nodes.indexOf(shadow.activeElement as HTMLElement)
      stop()
      nodes[(i + (e.shiftKey ? -1 : 1) + nodes.length) % nodes.length]?.focus()
    } else if (dialog !== 'finder-panel') e.stopPropagation()
    return
  }
  if (
    e
      .composedPath()
      .some(
        (n) =>
          n instanceof HTMLElement &&
          (n.isContentEditable ||
            n.matches(
              'input:not([type=checkbox]):not([type=range]), textarea, select, [role=textbox],bili-comment-box',
            )),
      )
  )
    return
  if (
    [
      ...document.querySelectorAll(
        '.bili-mini-mask,.bili-mini-login,.bili-login-popup,.bili-dialog-m,.vui_modal,.vui_dialog,.history-confirm-modal,[aria-modal=true],dialog[open]',
      ),
    ].some((n) => n.getClientRects().length)
  )
    return
  if (
    (key === 'Enter' || key === ' ') &&
    target instanceof HTMLElement &&
    target.matches('a,button') &&
    target.matches(':focus-visible')
  )
    return
  if (isLibrary(page) && pageNode) {
    if (key === 's') {
      stop()
      if (!e.repeat) open('finder-panel')
      return
    }
    if (key === '[' || key === ']') {
      stop()
      if (e.repeat) return
      const section = changeSection(page, pageNode, selected?.box, key === '[' ? -1 : 1)
      if (section instanceof Element) {
        const entry = list.find((x) => section.contains(x.box))
        if (entry) jump(entry)
      } else if (!section) toast('这个方向没有可切换的内容')
      return
    }
    if (key === 'a') return
  }
  const video = page === 'video'
  if (video && screen() !== 'normal') {
    if (key === 'Escape') {
      if (screen() === 'web') {
        stop()
        control('w', toast)
      }
      return
    }
    if (['?', '/', '.', 'z'].includes(key)) return
  }
  if (['?', '/', '.'].includes(key)) {
    stop()
    if (!e.repeat) open(key === '?' ? 'help' : key === '/' ? 'search' : 'settings')
    return
  }
  if (video) {
    if (key === 'Escape') {
      if (playing || focus) {
        stop()
        if (focus) toggleFocus()
        playing = false
        paint()
      }
      return
    }
    if (key === 'z') {
      stop()
      if (!e.repeat) toggleFocus()
      return
    }
    if (key === 'i') {
      stop()
      playing = true
      window.scrollTo(0, 0)
      paint()
      return
    }
    if (
      ['w', ' ', 'd', 'm', '[', ']'].includes(key) ||
      /^\d$/.test(key) ||
      (playerMode() && ['Enter', 'h', 'j', 'k', 'l'].includes(key))
    ) {
      stop()
      if (e.repeat && !['h', 'j', 'k', 'l'].includes(key)) return
      playing = true
      control(key, toast)
      paint()
      return
    }
    if ((key === 'h' || key === 'l') && available.length) {
      stop()
      switchPanel(
        available[
          (available.indexOf(tab) + (key === 'h' ? -1 : 1) + available.length) % available.length
        ],
      )
      return
    }
  }
  if (key === 'g') {
    stop()
    const now = performance.now()
    if (lastG && now - lastG < 1200) {
      lastG = 0
      walk('gg')
    } else lastG = now
    return
  }
  lastG = 0
  if (['j', 'k', 'h', 'l', 'G'].includes(key)) {
    stop()
    if (target instanceof HTMLElement && target.matches('button,a')) target.blur()
    walk(key)
  } else if (key === 'Enter' && selected) {
    stop()
    if (e.repeat) return
    if (isLibrary(page) && !selected.link && (!selected.target || e.shiftKey)) {
      toast('此条目没有可直接打开的链接')
      return
    }
    openItem(selected, e.shiftKey)
  } else if (key === 'a' && selected) {
    const btn = selected.box.querySelector<HTMLElement>('.bili-watch-later,.van-watchlater')
    if (btn) {
      stop()
      if (!e.repeat) {
        if (
          /取消|移除|已添加|已加入/.test(btn.textContent || '') ||
          btn.getAttribute('aria-pressed') === 'true'
        )
          toast('已经在稍后再看中')
        else btn.click()
      }
    }
  } else if (page === 'search' && (key === '[' || key === ']')) {
    const match = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '.vui_pagenation button,.vui_pagination button,.vui_pagenation--btn',
      ),
    ].find((n) => n.textContent?.trim() === (key === '[' ? '上一页' : '下一页'))
    if (match && !match.disabled) {
      stop()
      match.click()
    }
  }
}
function pointer(e: MouseEvent) {
  if (dialog || !(e.target instanceof Element)) return
  if (e.type === 'click' && page === 'video' && e.target.closest('.bpx-player-video-area')) {
    playing = true
    paint()
    return
  }
  if (isLibrary(page)) {
    const target = e.target
    if (selected?.box.contains(target)) return
    const i = list.findIndex((x) => x.box.contains(target))
    if (i >= 0) {
      index = i
      paint()
    }
    return
  }
  const box = e.target.closest(
    '.video-page-card-small,.video-pod__item,.episode-item,.rank-item,.video-card,.bili-video-card',
  )
  if (!box || box === selected?.box) return
  const i = list.findIndex((x) => x.box === box)
  if (i !== -1) {
    index = i
    playing = false
    paint()
  }
}
const geometry = new ResizeObserver((entries) => {
  const entry = entries[0]
  if (page === 'video' && entry?.target === pageNode && entry.contentRect.width > 0)
    root.style.setProperty(
      '--bp-player-height',
      Math.round((entry.contentRect.width * 9) / 16) + 46 + 'px',
    )
})
function clear() {
  geometry.disconnect()
  root.style.removeProperty('--bp-player-height')
  if (!page) return
  selected?.box.removeAttribute('data-bn-picked')
  for (const key of ['page', 'tab', 'focus', 'density', 'quiet', 'modal'])
    root.removeAttribute('data-bn-' + key)
  host.remove()
  render(null, shadow)
  window.removeEventListener('keydown', keydown, true)
  window.removeEventListener('mousemove', pointer)
  window.removeEventListener('scroll', followScroll, true)
  window.removeEventListener('click', pointer, true)
  page = undefined
  pageNode = null
  selected = undefined
  list = []
  dialog = ''
  message = ''
  path = ''
}
function sync() {
  frame = 0
  const type = settings.enabled ? pageType() : undefined
  const node = type && container(type)
  if (!type || !node) {
    clear()
    path = location.pathname + location.search
    return
  }
  const sameVideo = page === 'video' && type === 'video' && path.split('?')[0] === location.pathname
  const changed = page !== type || node !== pageNode || path !== location.pathname + location.search
  if (!page) {
    document.body.append(host)
    window.addEventListener('keydown', keydown, true)
    window.addEventListener('mousemove', pointer, { passive: true })
    window.addEventListener('scroll', followScroll, { passive: true, capture: true })
    window.addEventListener('click', pointer, true)
  }
  page = type
  pageNode = node
  if (changed) {
    geometry.disconnect()
    if (type === 'video') geometry.observe(node)
    path = location.pathname + location.search
    selected?.box.removeAttribute('data-bn-picked')
    selected = undefined
    index = 0
    playing = false
    dialog = ''
    if (!sameVideo) {
      tab = 'recommend'
      focus = type === 'video' && settings.focusVideo
    }
    if (focus) playing = true
    root.removeAttribute('data-bn-modal')
  }
  root.dataset.bnPage = page
  root.dataset.bnDensity = settings.density
  root.toggleAttribute('data-bn-focus', focus)
  root.toggleAttribute('data-bn-quiet', !settings.status)
  if (page === 'video') {
    available = tabs()
    if (!available.includes('recommend')) available.unshift('recommend')
    if (!available.includes(tab)) tab = 'recommend'
    root.dataset.bnTab = tab
  }
  updateList()
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(sync)
}
// Ignore per-frame danmaku, progress and tooltip mutations in the native player.
const observer = new MutationObserver((records) => {
  if (
    path !== location.pathname + location.search ||
    (pageNode && !pageNode.isConnected) ||
    records.some((record) => {
      const el = record.target
      if (!(el instanceof Element)) return false
      if (record.attributeName === 'data-screen') return true
      if (isLibrary(page) && el.closest('.right-entry')) return true
      if (
        el.closest(
          '.bpx-player-container,.bili-header,.v-inline-player,.v-recommend-inline-player,.danmaku-box',
        )
      )
        return false
      if (!page) return !!pageType()
      if (isLibrary(page)) return !!pageNode && pageNode.contains(el)
      return (
        !!el.closest('.right-container,.left-container,.popular-container,.search-layout,#app') ||
        el === document.body
      )
    })
  )
    schedule()
})
read().then((s) => {
  settings = s
  const watch = () => {
    observer.disconnect()
    if (settings.enabled)
      observer.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-screen', 'href'],
      })
    sync()
  }
  watch()
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return
    for (const [key, v] of Object.entries(changes)) Object.assign(settings, { [key]: v.newValue })
    watch()
  })
  window.addEventListener('popstate', schedule)
  window.addEventListener('pageshow', schedule)
  document.addEventListener('fullscreenchange', schedule)
})
