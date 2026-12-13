import { render } from 'preact'
import { read, write, type Settings } from './config'
import { scan, profile, type Card } from './feed'
import { UI, type Panel } from './ui'
import css from './ui.css'

const root = document.documentElement
const home = () => location.pathname === '/' || location.pathname === '/index.html'
const host = document.createElement('bili-nvim')
const shadow = host.attachShadow({ mode: 'open' })
let settings: Settings
let grid: HTMLElement | undefined
let cards: Card[] = []
let total = 0
let index = 0,
  side = -1
let panel: Panel = '',
  prefix = '',
  notice = ''
let timer = 0,
  prefixTimer = 0,
  frame = 0,
  waiting = 0,
  scrollFrame = 0
let current: HTMLElement | undefined
let pending: { column: number; from: string } | undefined
let account: ReturnType<typeof profile> = { uid: undefined, avatar: undefined }
const topHeight = () => shadow.querySelector('header')?.getBoundingClientRect().bottom || 0
const bottomY = () => shadow.querySelector('footer')?.getBoundingClientRect().top || innerHeight

function toast(message: string) {
  notice = message
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    notice = ''
    paint()
  }, 2100)
  paint()
}
function login() {
  const button = document.querySelector<HTMLElement>('.bili-header .header-avatar-unlogin-entry')
  if (button) button.click()
  else location.assign('https://space.bilibili.com/')
}
function paint() {
  if (!grid) return
  const next = side === -1 ? cards[index]?.box : undefined
  if (next !== current) {
    current?.removeAttribute('data-bn-current')
    current = next
    current?.setAttribute('data-bn-current', '')
  }
  render(
    <>
      <style>{css}</style>
      <UI
        card={cards[index]}
        settings={settings}
        account={account}
        panel={panel}
        open={open}
        notice={notice}
        prefix={prefix}
        sideIndex={side}
        empty={!cards.length}
        total={total}
        login={login}
      />
    </>,
    shadow,
  )
}
function open(next: Panel) {
  panel = next
  prefix = ''
  cancelLoad()
  root.toggleAttribute('data-bn-panel', !!panel)
  paint()
  if (next === 'search') shadow.querySelector('input')?.focus({ preventScroll: true })
  else if (next) shadow.querySelector<HTMLButtonElement>('.close')?.focus({ preventScroll: true })
  else (document.activeElement as HTMLElement)?.blur()
}
function columns() {
  return grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 1
}
function reveal() {
  const rect = cards[index]?.box.getBoundingClientRect()
  if (!rect) return
  const top = topHeight() + 12,
    bottom = bottomY() - 16
  if (rect.top < top || rect.height > bottom - top) window.scrollBy(0, rect.top - top)
  else if (rect.bottom > bottom) window.scrollBy(0, rect.bottom - bottom)
}
function pick(n: number) {
  side = -1
  index = Math.min(Math.max(n, 0), Math.max(0, cards.length - 1))
  paint()
  reveal()
}
// Scrolling with the wheel or scrollbar must not leave Enter targeting an off-screen video.
function followScroll() {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    if (!grid || !current || side >= 0 || panel || pending) return
    const top = topHeight() + 6,
      bottom = bottomY() - 6
    const r = current.getBoundingClientRect()
    if (r.bottom > top + 24 && r.top < bottom - 24) return
    const cols = columns()
    const col = index % cols
    const down = r.bottom <= top + 24
    // Binary search row tops, even on a long recommendation feed.
    let lo = 0,
      hi = Math.ceil(cards.length / cols)
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      const row = cards[mid * cols].box.getBoundingClientRect()
      if (down ? row.top < top : row.bottom <= bottom) lo = mid + 1
      else hi = mid
    }
    index = Math.min(cards.length - 1, Math.max(0, down ? lo : lo - 1) * cols + col)
    paint()
  })
}

function cancelLoad() {
  pending = undefined
  if (grid && !cards.length && total) grid.setAttribute('data-bn-paused', '')
  clearTimeout(waiting)
}
function more(column: number) {
  if (!grid || pending) return
  pending = { column, from: cards[index]?.id || '' }
  grid.removeAttribute('data-bn-paused')
  window.scrollTo(0, document.documentElement.scrollHeight)
  waiting = window.setTimeout(() => {
    cancelLoad()
    toast('暂时没有更多推荐，可上滑后再试')
  }, 4500)
}
function refresh() {
  if (!grid) return
  const was = cards[index]?.id
  const result = scan(grid, settings)
  // If the filters hide a full batch, leave the native loader dormant until j.
  const grew = result.total > total
  total = result.total
  cards = result.items
  if (grew && pending && !cards.length) {
    cancelLoad()
    toast('本批推荐均被过滤')
  }
  grid.toggleAttribute('data-bn-paused', !!total && !cards.length && !pending)
  account = profile()
  const found = cards.findIndex((c) => c.id === was)
  index = found >= 0 ? found : Math.min(index, Math.max(0, cards.length - 1))
  if (pending && cards.length) {
    const cols = columns()
    const old = cards.findIndex((c) => c.id === pending!.from)
    const start = old < 0 ? 0 : (Math.floor(old / cols) + 1) * cols
    if (start < cards.length) {
      const n = Math.min(start + pending.column, cards.length - 1)
      cancelLoad()
      pick(n)
      return
    }
  }
  paint()
}
function sidebar(n: number) {
  const links = shadow.querySelectorAll<HTMLElement>('[data-side]')
  if (!links[0]?.offsetWidth) return
  side = Math.max(0, Math.min(n, links.length - 1))
  paint()
  links[side]?.scrollIntoView({ block: 'nearest' })
}
function navigate(key: string, count: number) {
  if (side >= 0) {
    if (key === 'l' || key === 'Escape') pick(index)
    else if (key === 'j' || key === 'k') sidebar(side + (key === 'j' ? count : -count))
    else if (key === 'Enter') shadow.querySelector<HTMLElement>('[data-side].selected')?.click()
    else if (key === 'G' || key === 'gg') sidebar(key === 'G' ? Infinity : 0)
    return
  }
  const card = cards[index],
    cols = columns(),
    col = index % cols
  if (key === 'gg') {
    pick(0)
    window.scrollTo(0, 0)
    return
  }
  if (key === 'h' && col === 0) {
    sidebar(0)
    return
  }
  if (!card) {
    if (key === 'j') more(0)
    return
  }
  switch (key) {
    case 'h':
      pick(index - Math.min(count, col))
      break
    case 'l':
      pick(index + Math.min(count, cols - col - 1))
      break
    case 'k':
      pick(Math.max(col, index - count * cols))
      break
    case 'j':
      if (index - col + cols >= cards.length) more(col)
      else pick(index + count * cols)
      break
    case 'G':
      pick(cards.length - 1)
      break
    case 'Enter':
      location.assign(card.link.href)
      break
    case 'newtab':
      window.open(card.link.href, '_blank', 'noopener')
      break
    case 'p':
      open('preview')
      break
    case 'a': {
      const btn = card.box.querySelector<HTMLElement>('.bili-watch-later')
      if (!btn) toast('此视频没有稍后再看入口')
      else if (
        /取消|移除|已添加|已加入/.test(btn.textContent || '') ||
        btn.getAttribute('aria-pressed') === 'true'
      )
        toast('已经在稍后再看中')
      else {
        btn.click()
        const tip = btn.querySelector('.bili-watch-later__tip')
        if (tip) {
          const result = new MutationObserver(() => {
            const message = tip.textContent?.trim()
            if (message) {
              toast(message)
              result.disconnect()
            }
          })
          result.observe(tip, { subtree: true, childList: true, characterData: true })
          window.setTimeout(() => result.disconnect(), 3000)
        }
      }
      break
    }
    case 'b': {
      if (!card.uid || !card.author) {
        toast('无法识别 UP 主')
        break
      }
      const rest = settings.pins.filter((p) => p.id !== card.uid)
      const add = rest.length === settings.pins.length
      write({ pins: add ? [...rest, { id: card.uid, name: card.author }] : rest })
      toast(add ? '已固定 ' + card.author : '已取消固定 ' + card.author)
      break
    }
  }
}
function keydown(e: KeyboardEvent) {
  if (
    !grid ||
    !home() ||
    e.defaultPrevented ||
    e.isComposing ||
    e.keyCode === 229 ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return
  const key = e.key
  const stop = () => {
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  const target = e.composedPath()[0]
  if (
    [
      ...document.querySelectorAll(
        '.bili-mini-mask,.bili-mini-login,.bili-login-popup,[aria-modal=true],dialog[open]',
      ),
    ].some((n) => n.getClientRects().length)
  )
    return
  if (panel) {
    if (key === 'Escape') {
      stop()
      open('')
      return
    }
    if (panel === 'preview' && key === 'Enter' && cards[index]) {
      stop()
      navigate('Enter', 1)
      return
    }
    if (key === 'Tab') {
      const nodes = [...shadow.querySelectorAll<HTMLElement>('[role=dialog] :is(button,input,a)')]
      const i = nodes.indexOf(shadow.activeElement as HTMLElement)
      stop()
      nodes[(i + (e.shiftKey ? -1 : 1) + nodes.length) % nodes.length]?.focus()
    }
    return
  }
  if (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest('textarea,input,select,[role=textbox]'))
  )
    return
  if ((key === 'Enter' || key === ' ') && target instanceof HTMLElement && target.matches('a,button'))
    return
  if (
    !['j', 'k', 'h', 'l', 'g', 'G', 'Enter', 'a', 'p', 'b', '/', '.', '?', ' ', 'Escape'].includes(
      key,
    ) &&
    !(prefix === ' ' && key === 'e') &&
    !/^\d$/.test(key)
  )
    return
  if (key === 'Escape' && !prefix && side === -1 && !pending) return
  stop()
  if (e.repeat && !['h', 'j', 'k', 'l'].includes(key)) return
  if (key !== 'j') cancelLoad()
  if (
    ['h', 'j', 'k', 'l', 'g', 'G'].includes(key) &&
    target instanceof HTMLElement &&
    target.matches('a,button')
  )
    target.blur()
  clearTimeout(prefixTimer)
  const before = prefix
  prefix = ''
  if (key === ' ' || (key === 'g' && before !== 'g') || /^\d$/.test(key)) {
    prefix = /^\d$/.test(key) ? (before.replace(/\D/g, '') + key).slice(-3) : key
    prefixTimer = window.setTimeout(() => {
      prefix = ''
      paint()
    }, 1400)
    paint()
    return
  }
  if (key === 'e' && before === ' ') {
    write({ sidebar: !settings.sidebar })
    return
  }
  if (key === '/' || key === '.' || key === '?') {
    open(key === '/' ? 'search' : key === '.' ? 'settings' : 'help')
    return
  }
  navigate(key === 'Enter' && e.shiftKey ? 'newtab' : key === 'g' ? 'gg' : key, Number(before) || 1)
  if (before) paint()
}
function mouse(e: MouseEvent) {
  if (panel || !grid || !(e.target instanceof Element)) return
  const box = e.target.closest('[data-bn-video]')
  if (!box || box === current) return
  const i = cards.findIndex((c) => c.box === box)
  if (i >= 0) {
    cancelLoad()
    index = i
    side = -1
    paint()
  }
}
function apply() {
  root.setAttribute('data-bn', settings.density)
  root.toggleAttribute('data-bn-fold', !settings.sidebar)
  root.toggleAttribute('data-bn-quiet', !settings.status)
  root.toggleAttribute('data-bn-no-preview', !settings.preview)
  if (!settings.sidebar || innerWidth <= 980) side = -1
  else side = Math.min(side, 4 + settings.pins.length)
}
function disable() {
  if (!grid) return
  cancelLoad()
  panel = ''
  side = -1
  prefix = ''
  notice = ''
  for (const name of ['data-bn', 'data-bn-panel', 'data-bn-quiet', 'data-bn-fold', 'data-bn-no-preview'])
    root.removeAttribute(name)
  grid.removeAttribute('data-bn-grid')
  grid.removeAttribute('data-bn-paused')
  for (const node of grid.querySelectorAll('[data-bn-video],[data-bn-views]')) {
    node.removeAttribute('data-bn-current')
    node.removeAttribute('data-bn-video')
    node.removeAttribute('data-bn-views')
  }
  host.remove()
  render(null, shadow)
  grid = undefined
  cards = []
  current = undefined
  total = 0
  index = 0
  window.removeEventListener('keydown', keydown, true)
  window.removeEventListener('mousemove', mouse)
  window.removeEventListener('wheel', cancelLoad)
  window.removeEventListener('scroll', followScroll)
}
function sync() {
  frame = 0
  const node =
    settings.enabled && home()
      ? document.querySelector<HTMLElement>(
          '.bili-feed4 .feed2 .container, .bili-feed4-layout [class*="recommended-container"] > .container',
        )
      : null
  if (grid !== node) disable()
  if (!node) return
  if (!grid) {
    if (!node.querySelector('.bili-video-card__image--link[href*="/video/BV"]')) return
    grid = node
    grid.setAttribute('data-bn-grid', '')
    document.body.append(host)
    window.addEventListener('keydown', keydown, true)
    window.addEventListener('mousemove', mouse, { passive: true })
    window.addEventListener('wheel', cancelLoad, { passive: true })
    window.addEventListener('scroll', followScroll, { passive: true })
    apply()
  }
  refresh()
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(sync)
}
const observer = new MutationObserver((entries) => {
  if (
    !grid ||
    !grid.isConnected ||
    entries.some(
      (e) =>
        e.target instanceof Element &&
        (e.target.closest('.bili-header .right-entry') ||
          (grid!.contains(e.target) && !e.target.closest('.v-inline-player,.bili-watch-later--wrap'))),
    )
  )
    schedule()
})
function watch() {
  observer.disconnect()
  if (settings.enabled)
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['href'],
    })
  sync()
}
if (home())
  read().then((s) => {
    settings = s
    watch()
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return
      for (const [key, value] of Object.entries(changes))
        Object.assign(settings, { [key]: value.newValue })
      if (grid) apply()
      watch()
      if (grid && side === -1) reveal()
    })
    window.addEventListener('resize', () => {
      if (grid) {
        apply()
        paint()
      }
    })
    window.addEventListener('popstate', schedule)
    window.addEventListener('pageshow', schedule)
  })
