import { libraryRoots, libraryItems, libraryRoute, isLibrary, type Library } from './library'
import { panelNode, type Tab } from './player'

export type Page = Library | 'video' | 'search' | 'popular' | 'rank'
export function pageType(): Page | undefined {
  const { hostname, pathname } = location
  const library = libraryRoute()
  if (library) return library
  if (hostname === 'search.bilibili.com')
    return /^\/(all|video)\/?$/.test(pathname) ? 'search' : undefined
  if (hostname !== 'www.bilibili.com') return
  if (/^\/video\/(BV[0-9a-z]+|av\d+)\/?$/i.test(pathname)) return 'video'
  if (/^\/v\/popular\/all\/?$/.test(pathname)) return 'popular'
  if (pathname.startsWith('/v/popular/rank/')) return 'rank'
}

const selectors = {
  ...libraryRoots,
  video: '.video-container-v1 .player-wrap',
  search: '.search-layout .search-page',
  popular: '.popular-container .popular-video-container',
  rank: '.popular-container .rank-container',
}

export const container = (page: Page) => document.querySelector<HTMLElement>(selectors[page])

export type Entry = { box: HTMLElement; link?: HTMLAnchorElement; target?: HTMLElement }
export function items(page: Page, tab: Tab): Entry[] {
  const parent = page === 'video' ? panelNode(tab) : container(page)
  if (!parent) return []
  if (isLibrary(page)) return libraryItems(page, parent)
  const selector =
    page === 'search'
      ? '.video-list .bili-video-card'
      : page === 'popular'
        ? '.card-list .video-card'
        : page === 'rank'
          ? '.rank-list .rank-item'
          : tab === 'recommend'
            ? '.video-page-card-small'
            : tab === 'episode'
              ? '.video-pod__item,.video-episode-card__info,.list-box li,.episode-item,.simple-base-item'
              : ''
  if (!selector) return []
  const entries: Entry[] = []
  for (const box of parent.querySelectorAll<HTMLElement>(selector)) {
    const link = box.querySelector<HTMLAnchorElement>('a[href*="/video/"],a[href*="/bangumi/play/"]')
    if (
      link &&
      link.origin === 'https://www.bilibili.com' &&
      /^\/(video\/(BV[\da-z]+|av\d+)|bangumi\/play\/(ss|ep)\d+)\/?$/i.test(link.pathname)
    )
      entries.push({ box, link })
    else if (page === 'video' && tab === 'episode') entries.push({ box, target: box })
  }
  return entries
}

export function openItem(entry: Entry, newTab: boolean) {
  if (!entry.box.isConnected) return
  if (!entry.link) entry.target?.click()
  else if (newTab) window.open(entry.link.href, '_blank', 'noopener')
  else location.assign(entry.link.href)
}

// Keep vertical movement in the current column even when the site wraps or resizes cards.
export function move(list: Entry[], i: number, key: string) {
  if (!list[i]) return 0
  if (key === 'gg') return 0
  if (key === 'G') return list.length - 1
  const origin = list[i].box.getBoundingClientRect()
  const step = key === 'k' || key === 'h' ? -1 : 1
  const horizontal = key === 'h' || key === 'l'
  let nearest = i,
    dist = Infinity,
    row: number | undefined
  for (let j = i + step; list[j]; j += step) {
    const r = list[j].box.getBoundingClientRect()
    if (horizontal) return Math.abs(origin.top - r.top) < 4 ? j : i
    if (Math.abs(origin.top - r.top) < 4) continue
    if (row !== undefined && Math.abs(row - r.top) > 4) break
    row = r.top
    if (Math.abs(r.left - origin.left) < dist) {
      nearest = j
      dist = Math.abs(r.left - origin.left)
    }
  }
  return nearest
}
