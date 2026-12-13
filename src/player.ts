const root = document.documentElement
const find = (selector: string) => document.querySelector<HTMLElement>(selector)
const player = () => find('#bilibili-player .bpx-player-container, .player-wrap .bpx-player-container')
export function screen() {
  const kind = player()?.dataset.screen
  return document.fullscreenElement || kind === 'full'
    ? 'full'
    : kind === 'web' || document.body.classList.contains('webscreen-fix')
      ? 'web'
      : 'normal'
}

export const panels = {
  recommend: {
    name: '推荐',
    selector: '.right-container .rcmd-tab, .right-container .recommend-list-v1',
  },
  episode: {
    name: '选集',
    selector:
      '.right-container :is(.video-pod,.video-pod__body,.base-video-sections,.video-episode-card,#multi_page,.multi-page)',
  },
  comments: { name: '评论', selector: '#commentapp, #comment, .comment-container' },
  danmaku: { name: '弹幕', selector: '#danmukuBox,.right-container .danmaku-box' },
}
export type Tab = keyof typeof panels
export const panelNode = (tab: Tab) => find(panels[tab].selector)
export const tabs = () =>
  (Object.keys(panels) as Tab[]).filter((t) => t === 'comments' || !!panelNode(t))

export function selectPanel(tab: Tab) {
  root.dataset.bnTab = tab
  const node = panelNode(tab)
  if (node) {
    node.scrollTop = 0
    if (tab === 'danmaku') {
      const toggle = node.querySelector<HTMLElement>(
        '.bui-collapse-header, .bpx-player-dm-wrap-header, .bpx-player-dm-wrap-title',
      )
      if (toggle && node.offsetHeight < 65 && !node.classList.contains('login-required')) toggle.click()
    }
  }
}

export function control(key: string, notice: (msg: string) => void) {
  const holder = player() || find('.player-wrap')
  if (!holder) return
  const video = holder.querySelector<HTMLVideoElement>('video')
  function click(selector: string) {
    const button = holder?.querySelector<HTMLElement>(selector)
    if (!button) return false
    button.click()
    return true
  }
  const unavailable = () => notice('当前播放器没有可用的控件')
  if (key === 'w') {
    if (!click('.bpx-player-ctrl-web')) unavailable()
    return
  }
  if (key === 'Enter') {
    if (!click('.bpx-player-ctrl-full')) {
      const promise = document.fullscreenElement ? document.exitFullscreen() : holder.requestFullscreen()
      promise.catch(unavailable)
    }
    return
  }
  if (key === 'd') {
    if (
      !click(
        '.bpx-player-dm-switch input, .bpx-player-dm-switch label, .bpx-player-dm-switch:not(:has(input,label))',
      )
    )
      unavailable()
    return
  }
  if (key === ' ' && click('.bpx-player-ctrl-play')) return
  if (!video) {
    unavailable()
    return
  }
  if (key === ' ') {
    if (video.paused) video.play().catch(unavailable)
    else video.pause()
  } else if (key === 'm') {
    video.muted = !video.muted
    notice(video.muted ? '已静音' : '已取消静音')
  } else if (key === 'j' || key === 'k') {
    const value = Math.min(1, Math.max(0, video.volume + (key === 'j' ? -0.05 : 0.05)))
    video.volume = value
    video.muted = value === 0
    notice('音量 ' + Math.round(value * 100) + '%')
  } else if (key === '[' || key === ']') {
    const options = [
      ...holder.querySelectorAll<HTMLElement>('.bpx-player-ctrl-playbackrate-menu-item[data-value]'),
    ].sort((a, b) => Number(a.dataset.value) - Number(b.dataset.value))
    const rates = options.length
      ? options.map((n) => Number(n.dataset.value))
      : [0.5, 0.75, 1, 1.25, 1.5, 2]
    const i =
      key === '['
        ? rates.findLastIndex((r) => r < video.playbackRate)
        : rates.findIndex((r) => r > video.playbackRate)
    if (i < 0) return notice('已到倍速边界')
    if (options.length) options[i].click()
    else video.playbackRate = rates[i]
    notice(rates[i] + ' ×')
  } else if (key === 'h' || key === 'l' || /^\d$/.test(key)) {
    if (!Number.isFinite(video.duration)) return notice('视频加载中')
    const target = /^\d$/.test(key)
      ? (Number(key) * video.duration) / 10
      : video.currentTime + (key === 'h' ? -5 : 5)
    video.currentTime = Math.min(video.duration, Math.max(0, target))
    notice(
      Math.floor(video.currentTime / 60) +
        ':' +
        String(Math.floor(video.currentTime % 60)).padStart(2, '0'),
    )
  }
}
