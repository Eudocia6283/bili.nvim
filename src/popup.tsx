import { render } from 'preact'
import { read, write } from './config'

read().then((s) =>
  render(
    <main>
      <h2>bili.nvim</h2>
      <label>
        启用 bili.nvim
        <input
          type="checkbox"
          checked={s.enabled}
          onChange={(e) => write({ enabled: e.currentTarget.checked })}
        />
      </label>
      <p>按 / 搜索，按 . 打开设置，按 ? 查看帮助。关闭后恢复原版页面。</p>
      <strong>Vimium C · 排除规则</strong>
      <code>
        ^https://(www\.bilibili\.com/((index\.html)?|video/.*|v/popular/(all/?|rank/.*)|(account/)?history/?|watchlater/(list/?)?)|search\.bilibili\.com/(all|video)/?|t\.bilibili\.com/|space\.bilibili\.com/\d+/(dynamic|favlist)/?)([?#].*)?$
      </code>
      <code>^ f F J K H L t x X o O</code>
    </main>,
    document.body,
  ),
)
