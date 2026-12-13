import type { Settings } from './config'

export type Card = {
  id: string
  box: HTMLElement
  link: HTMLAnchorElement
  title: string
  author: string
  uid: string
  duration: number
  views: string
}
const text = (node: Element, sel: string) => node.querySelector(sel)?.textContent?.trim() || ''
const terms = (s: string) =>
  s
    .split(/[,，\n]/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean)

function parse(box: HTMLElement): Card | undefined {
  const link = box.querySelector<HTMLAnchorElement>(
    '.bili-video-card__image--link[href],.bili-video-card__info--tit a[href]',
  )
  if (!link || link.origin !== location.origin) return
  const id = link.pathname.match(/^\/video\/(BV[a-zA-Z0-9]+)\/?$/)?.[1]
  if (!id) return
  const owner = box.querySelector<HTMLAnchorElement>('.bili-video-card__info--owner[href]')
  const uid = owner?.hostname === 'space.bilibili.com' ? owner.pathname.match(/^\/(\d+)/)?.[1] || '' : ''
  const author = text(box, '.bili-video-card__info--author') || owner?.getAttribute('title') || ''
  const title = text(box, '.bili-video-card__info--tit') || link.title
  const duration = text(box, '.bili-video-card__stats__duration')
    .split(':')
    .reduce((s, v) => s * 60 + Number(v), 0)
  return {
    id,
    box,
    link,
    author,
    uid,
    title,
    duration,
    views: text(box, '.bili-video-card__stats--text'),
  }
}

export function scan(grid: HTMLElement, settings: Settings) {
  const ids = new Set<string>(),
    authors = new Set<string>()
  const keywords = terms(settings.keywords),
    blocked = terms(settings.authors)
  const items: Card[] = []
  for (const box of grid.children) {
    if (!(box instanceof HTMLElement)) continue
    const card = parse(box)
    let show = false
    if (card && !ids.has(card.id)) {
      ids.add(card.id)
      const name = card.author.toLowerCase()
      const authorId = card.uid || name
      if (
        !keywords.some((k) => card.title.toLowerCase().includes(k)) &&
        !blocked.includes(name) &&
        !blocked.includes(card.uid) &&
        !(card.duration > 0 && card.duration < settings.minSeconds) &&
        !(settings.uniqueAuthor && authorId && authors.has(authorId))
      ) {
        authors.add(authorId)
        items.push(card)
        show = true
        const line = box.querySelector('.bili-video-card__info--bottom')
        const views = card.views ? (name ? ' · ' : '') + card.views + '播放' : ''
        if (line && line.getAttribute('data-bn-views') !== views)
          line.setAttribute('data-bn-views', views)
      }
    }
    box.toggleAttribute('data-bn-video', show)
    if (!show) box.removeAttribute('data-bn-current')
  }
  return { items, total: ids.size }
}

export function profile() {
  const avatar = document.querySelector<HTMLImageElement>(
    '.bili-header .header-avatar-wrap img, .bili-header .header-entry-mini img, .bili-header .right-entry a[href*="space.bilibili.com"] img',
  )
  const link =
    avatar?.closest('a') ||
    document.querySelector<HTMLAnchorElement>('.bili-header .right-entry a[href*="space.bilibili.com"]')
  const uid = link?.hostname === 'space.bilibili.com' ? link.pathname.match(/^\/(\d+)/)?.[1] : ''
  return { uid, avatar: avatar?.src }
}
