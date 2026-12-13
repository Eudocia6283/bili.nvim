import { useState } from 'preact/hooks'
import { type Settings, write } from './config'
import type { Card } from './feed'
export type Panel = '' | 'search' | 'settings' | 'help' | 'preview'
type Props = {
  card?: Card
  settings: Settings
  account: { uid?: string; avatar?: string }
  panel: Panel
  open: (panel: Panel) => void
  notice: string
  prefix: string
  sideIndex: number
  empty: boolean
  total: number
  login: () => void
}
const icons = {
  logo: 'M8 6 5 2m11 4 3-4M5 6h14q3 0 3 3v9q0 3-3 3H5q-3 0-3-3V9q0-3 3-3M8 12v2m8-2v2m-6 2q2 2 4 0',
  home: 'M3 10 12 3l9 7v10H15v-6H9v6H3Z',
  dynamic:
    'M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M12 11a1 1 0 1 0 .01 0',
  clock: 'M12 2a10 10 0 1 0 .01 0M12 6v6l4 2',
  star: 'M12 2 15 9l7 .5-5 5 1 7-6-3.5L6 21l1-7-5-5L9 9Z',
  history: 'M3 11a9 9 0 1 1 2 7M2 5v6h6m4-4v5l3 2',
  mail: 'M2 5h20v14H2Z M2 6l10 8L22 6',
  bell: 'M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4ZM10 21h4',
  search: 'M10 3a7 7 0 1 0 .01 0m5 12 6 6',
  close: 'M5 5l14 14M5 19 19 5',
}
export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.65"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  )
}
const dynamic = 'https://t.bilibili.com/'
const links = [
  ['home', '首页', '/'],
  ['dynamic', '动态', dynamic],
  ['clock', '稍后再看', '/watchlater/list'],
  ['star', '收藏', 'https://space.bilibili.com/'],
  ['history', '历史', '/history'],
] as const
export function UI({
  settings: s,
  account,
  card,
  panel,
  open,
  notice,
  prefix,
  sideIndex,
  empty,
  total,
  login,
}: Props) {
  const space = 'https://space.bilibili.com/'
  const close = () => open('')
  return (
    <>
      <aside>
        <a class="logo" href="/">
          <Icon name="logo" />
          bili.nvim
        </a>
        <nav>
          {links.map(([icon, name, url], i) => (
            <a
              key={name}
              data-side
              class={(i === 0 ? 'home ' : '') + (i === sideIndex ? 'selected' : '')}
              href={i === 3 && account.uid ? space + account.uid + '/favlist' : url}
              onClick={(e) => {
                if (i === 3 && !account.uid) {
                  e.preventDefault()
                  login()
                }
              }}
            >
              <Icon name={icon} />
              {name}
            </a>
          ))}
        </nav>
        <div class="group">常看 UP 主</div>
        {s.pins.map(({ id, name }, i) => (
          <a
            data-side
            key={id}
            class={'pin ' + (sideIndex === i + links.length ? 'selected' : '')}
            href={space + id}
          >
            <b>{Array.from(name)[0]}</b>
            <span>{name}</span>
          </a>
        ))}
        {!s.pins.length && (
          <p class="hint">
            选中视频，按 <kbd>b</kbd>
            <br />
            固定 UP 主到这里
          </p>
        )}
      </aside>
      <header>
        <a class="active" href="/">
          推荐
        </a>
        <a href={dynamic}>关注</a>
        <a href="/v/popular/all/">热门</a>
        <a href="/v/popular/rank/all">排行榜</a>
        <div class="account">
          <a href="https://message.bilibili.com/#/reply" title="通知" aria-label="通知">
            <Icon name="bell" />
          </a>
          <a href="https://message.bilibili.com/#/whisper" title="私信" aria-label="私信">
            <Icon name="mail" />
          </a>
          {account.uid ? (
            <a href={space + account.uid} class="avatar" aria-label="个人空间">
              {account.avatar ? <img src={account.avatar} alt="个人空间" /> : '我'}
            </a>
          ) : (
            <button class="login" onClick={login}>
              登录
            </button>
          )}
        </div>
      </header>
      {empty && (
        <section class="empty">
          当前推荐已被过滤，按 j 再加载一批
          <div>
            <button onClick={() => open('settings')}>调整过滤条件</button>
          </div>
        </section>
      )}
      {s.status && (
        <footer>
          <b>
            {panel === 'search'
              ? 'INSERT'
              : panel === 'settings'
                ? '设置'
                : panel === 'help'
                  ? '帮助'
                  : panel === 'preview'
                    ? '预览'
                    : sideIndex >= 0
                      ? '侧栏'
                      : 'NORMAL'}
          </b>
          <span>{prefix}</span>
          {panel ? (
            <span>
              <kbd>Esc</kbd> 返回
            </span>
          ) : sideIndex >= 0 ? (
            <span>
              <kbd>j</kbd>
              <kbd>k</kbd> 移动　<kbd>Enter</kbd> 打开　<kbd>Esc</kbd> 返回
            </span>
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
                <kbd>a</kbd> 稍后再看
              </span>
            </>
          )}
          <button onClick={() => open('help')}>
            <kbd>?</kbd> 帮助
          </button>
        </footer>
      )}
      {notice && <output role="status">{notice}</output>}
      {panel && (
        <div
          class={'overlay ' + panel}
          onClick={(e) => {
            if (e.target === e.currentTarget) close()
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={{ search: '搜索', settings: '设置', help: '帮助', preview: '预览' }[panel]}
          >
            <button class="close" aria-label="关闭" onClick={close}>
              <Icon name="close" />
            </button>
            {panel === 'search' && <SearchForm />}
            {panel === 'settings' && <SettingsPage settings={s} close={close} total={total} />}
            {panel === 'help' && (
              <>
                <h2>首页快捷键</h2>
                <dl>
                  {[
                    ['h j k l', '左下上右移动，支持数字前缀'],
                    ['gg / G', '首项 / 已加载的末项'],
                    ['Enter / Shift Enter', '当前 / 新标签页打开'],
                    ['a / p', '稍后再看 / 预览封面'],
                    ['b', '固定或取消固定 UP 主'],
                    ['Space e', '收起或展开侧栏'],
                    ['h / l', '在最左列进入侧栏 / 返回网格'],
                    ['/', '搜索全站'],
                    ['.', '布局和推荐过滤'],
                    ['? / Esc', '显示帮助 / 返回'],
                  ].map(([k, v]) => (
                    <>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </>
                  ))}
                </dl>
              </>
            )}
            {panel === 'preview' && card && (
              <>
                <img
                  class="cover"
                  src={
                    card.box.querySelector<HTMLImageElement>('.bili-video-card__cover img')
                      ?.currentSrc || card.box.querySelector('img')?.src
                  }
                  alt="视频封面"
                />
                <h3>
                  <a href={card.link.href}>{card.title}</a>
                </h3>
                <small>
                  {card.author}　{card.views && card.views + '播放'}
                </small>
              </>
            )}
          </section>
        </div>
      )}
    </>
  )
}

function SettingsPage({
  settings,
  close,
  total,
}: {
  settings: Settings
  close: () => void
  total: number
}) {
  const [s, set] = useState(settings)
  const change = (patch: Partial<Settings>) => set({ ...s, ...patch })
  return (
    <div class="prefs">
      <h2>首页设置</h2>
      <h4>布局</h4>
      <div class="choices">
        {(
          [
            ['wide', '舒适'],
            ['standard', '标准'],
            ['compact', '紧凑'],
          ] as const
        ).map(([value, name]) => (
          <button aria-pressed={s.density === value} onClick={() => change({ density: value })}>
            {name}
          </button>
        ))}
      </div>
      {(
        [
          ['sidebar', '显示侧栏'],
          ['status', '显示底部状态栏'],
          ['preview', '显示原生悬停预览'],
        ] as const
      ).map(([key, title]) => (
        <label>
          {title}
          <input
            type="checkbox"
            checked={s[key]}
            onChange={(e) => change({ [key]: e.currentTarget.checked })}
          />
        </label>
      ))}
      <h4>
        推荐过滤 <small>本页共 {total} 个视频</small>
      </h4>
      <label>
        每位 UP 主只保留一条
        <input
          type="checkbox"
          checked={s.uniqueAuthor}
          onChange={(e) => change({ uniqueAuthor: e.currentTarget.checked })}
        />
      </label>
      <label>
        最短时长（秒）
        <input
          type="number"
          min="0"
          max="86400"
          value={s.minSeconds}
          onInput={(e) =>
            change({ minSeconds: Math.max(0, Math.min(86400, Number(e.currentTarget.value))) })
          }
        />
      </label>
      {(
        [
          ['keywords', '标题关键词'],
          ['authors', 'UP 主全名或 UID'],
        ] as const
      ).map(([key, title]) => (
        <label>
          {title}
          <input
            type="text"
            value={s[key]}
            placeholder="用逗号分隔"
            onInput={(e) => change({ [key]: e.currentTarget.value })}
          />
        </label>
      ))}
      {!!s.pins.length && (
        <>
          <h4>常看 UP 主</h4>
          {s.pins.map((p) => (
            <label>
              {p.name}
              <button onClick={() => change({ pins: s.pins.filter((x) => x.id !== p.id) })}>移除</button>
            </label>
          ))}
        </>
      )}
      <div class="actions">
        <button onClick={close}>取消</button>
        <button
          class="primary"
          onClick={() => {
            write(s)
            close()
          }}
        >
          保存
        </button>
      </div>
    </div>
  )
}

export function SearchForm() {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const q = e.currentTarget.querySelector('input')!.value.trim()
        if (q) location.assign('https://search.bilibili.com/all?keyword=' + encodeURIComponent(q))
      }}
    >
      <Icon name="search" />
      <input type="search" placeholder="搜索视频、UP 主、番剧…" aria-label="搜索" autocomplete="off" />
    </form>
  )
}
