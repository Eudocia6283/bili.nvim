export function card(i, id = i, author = i, duration = '12:30') {
  return `<div class="${i % 2 ? 'feed-card' : 'bili-feed-card'}"><div class="bili-video-card">
 <div class="bili-video-card__wrap">
 <a class="bili-video-card__image--link" href="/video/BV1000${id}">
 <div class="bili-video-card__image">
 <div class="bili-video-card__image--wrap">
 <picture class="bili-video-card__cover"><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="/></picture>
 <div class="bili-watch-later" onclick="event.preventDefault();document.body.dataset.saved='${id}'"></div></div>
 <span class="bili-video-card__stats--text">2万</span><span class="bili-video-card__stats__duration">${duration}</span>
 </div></a>
 <div class="bili-video-card__info"><h3 class="bili-video-card__info--tit"><a href="/video/BV1000${id}">视频${i}</a></h3>
 <div class="bili-video-card__info--bottom"><a href="https://space.bilibili.com/${author}" class="bili-video-card__info--owner"><span class="bili-video-card__info--author">作者${author}</span></a></div>
 </div></div></div></div>`
}
export function fixture() {
  return `<!doctype html><meta charset="utf-8"><div id="app"><div class="bili-feed4"><div class="bili-header">原版</div>
 <main class="bili-feed4-layout"><div class="feed2"><div class="recommended-container_floor-aside"><div class="container">
 <div class="recommended-swipe">banner</div><div class="feed-card"><a class="bili-video-card__image--link" href="https://example.com/video/BV123">广告</a></div>
 ${Array.from({ length: 24 }, (_, i) => card(i + 1)).join('')}${card(25, 1)}${card(26, 26, 1)}${card(27, 27, 27, '00:30')}
 <div class="load-more-anchor"></div></div></div></div></main></div></div>`
}
