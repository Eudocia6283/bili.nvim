import type { Entry } from './catalog'

export const libraryNames = { feed: '动态', later: '稍后再看', favorites: '收藏', history: '历史记录' }
export type Library = keyof typeof libraryNames
export function isLibrary(page?: string): page is Library {
  return !!page && Object.hasOwn(libraryNames, page)
}
export function libraryRoute(): Library | undefined {
  const { hostname, pathname } = location
  if (hostname === 't.bilibili.com' && pathname === '/') return 'feed'
  if (hostname === 'space.bilibili.com') {
    if (/^\/\d+\/favlist\/?$/.test(pathname)) return 'favorites'
    if (/^\/\d+\/dynamic\/?$/.test(pathname)) return 'feed'
  }
  if (hostname !== 'www.bilibili.com') return
  if (/^\/(?:account\/)?history\/?$/.test(pathname)) return 'history'
  if (/^\/watchlater(?:\/list)?\/?$/.test(pathname)) return 'later'
}

export const libraryRoots = {
  feed: '.bili-dyn-home--member, .bili-dyn-home--visitor, #app .bili-dyn-list',
  later: '.watchlater-list, .watch-later-list',
  history: '.history-record, .history-wrap',
  favorites: '.space-favlist, #app .fav-list-main, #space-app .favlist-main',
}

const boxes = {
  feed: '.bili-dyn-list__item',
  history: '.history-card,.history-section .bili-video-card,.history-list .history-item',
  later: '.video-card,.bili-video-card,.watch-later-item',
  favorites:
    '.fav-list-main .bili-video-card,.fav-list-main .upload-video-card,.favlist-main .bili-video-card,.favlist-main .upload-video-card,.fav-list-main .small-item',
}
const main = 'https://www.bilibili.com'
function playable(a: HTMLAnchorElement) {
  return (
    a.origin === main &&
    /^\/(video\/(BV[\da-z]+|av\d+)|bangumi\/play\/(ss|ep)\d+|list\/(watchlater|ml\d+|\d+)|medialist\/play\/[\w-]+|cheese\/play\/(ss|ep)\d+)\/?$/i.test(
      a.pathname,
    )
  )
}
function readable(a: HTMLAnchorElement) {
  return (
    (a.origin === main && /^\/(opus\/\d+|read\/cv\d+)\/?$/.test(a.pathname)) ||
    (a.origin === 'https://t.bilibili.com' && /^\/\d+\/?$/.test(a.pathname)) ||
    (a.origin === 'https://live.bilibili.com' && /^\/\d+\/?$/.test(a.pathname))
  )
}

// Only activate known content targets. Never click an entire account card, checkbox or delete menu.
export function libraryItems(page: Library, parent: HTMLElement): Entry[] {
  const entries: Entry[] = []
  const selector = boxes[page]
  for (const box of parent.querySelectorAll<HTMLElement>(selector)) {
    if (box.parentElement?.closest(selector) || !box.getClientRects().length) continue
    if (box.closest('.bili-dyn-comment,.bili-header,.vui_modal, [role=dialog]')) continue
    const links = Array.from(box.querySelectorAll<HTMLAnchorElement>('a[href]'))
    if (box instanceof HTMLAnchorElement) links.unshift(box)
    const link = links.find(playable) || links.find(readable)
    const target =
      page === 'feed'
        ? box.querySelector<HTMLElement>('.bili-dyn-time,.bili-dyn-card-video')
        : box.querySelector<HTMLElement>(
            '.bili-video-card__title,.history-card__right .title,.bili-cover-card,.bili-video-card__cover,.history-card__main',
          )
    if (link) entries.push({ box, link })
    else if (
      target &&
      !target.closest('a,button,[role=button],.delete-btn,.video-card__delete,.checkbox-mask')
    )
      entries.push({ box, target })
    else if (page === 'feed') entries.push({ box })
  }
  return entries
}

export function libraryLabel(box: HTMLElement) {
  const pick = (sel: string) => box.querySelector(sel)?.textContent?.trim() || ''
  return (
    pick(
      '.bili-dyn-card-video__title,.bili-video-card__title,.info__top .title,.title,.bili-rich-text',
    ) ||
    pick('.bili-dyn-item__body') ||
    box.querySelector('img')?.alt ||
    box.textContent ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160)
}

export function sections(page: Library, parent: HTMLElement) {
  const selector = {
    favorites: '.fav-sidebar-item .vui_sidebar-item, .favlist-aside a[href*="/favlist"]',
    later: '.vui_pagenation button, .vui_pagination button',
    history: '.history-timeline-item',
    feed: '.bili-dyn-list-tabs__item',
  }[page]
  return [...parent.querySelectorAll<HTMLElement>(selector)].filter(
    (n) => n.getClientRects().length && !n.parentElement?.closest(selector),
  )
}
export function changeSection(
  page: Library,
  parent: HTMLElement,
  box: HTMLElement | undefined,
  step: number,
) {
  const nodes = sections(page, parent)
  if (page === 'later') {
    const button = nodes.find((n) => n.textContent?.trim() === (step > 0 ? '下一页' : '上一页'))
    if (!button || button.matches(':disabled,.vui_button--disabled')) return false
    button.click()
    return true
  }
  const i = nodes.findIndex((n) =>
    page === 'history'
      ? !!box && n.contains(box)
      : n.matches(
          '.vui_sidebar-item--active,.active,.selected,.router-link-active,[aria-current=page],[aria-selected=true],.bili-dyn-list-tabs__item--active',
        ) || !!n.querySelector('.vui_sidebar-item--active,.active'),
  )
  const next = nodes[i + step]
  if (!next) return false
  if (page === 'history') return next
  next.click()
  return true
}
