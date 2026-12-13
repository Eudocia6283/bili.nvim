import { useState, useMemo } from 'preact/hooks'
import { libraryLabel } from './library'
import type { Entry } from './catalog'

export function Finder({ entries, jump }: { entries: Entry[]; jump: (entry: Entry) => void }) {
  const [term, setTerm] = useState('')
  const [at, setAt] = useState(0)
  const results = useMemo(() => {
    const words = term.toLowerCase().trim().split(/\s+/)
    return entries.filter((x) => {
      const label = (x.box.textContent || '').toLowerCase()
      return words.every((w) => label.includes(w))
    })
  }, [entries, term])
  const pos = Math.min(at, results.length - 1)
  const start = Math.max(0, Math.min(pos - 3, results.length - 7))
  return (
    <div class="finder">
      <input
        type="search"
        placeholder="在已加载的内容里查找"
        aria-label="本页查找"
        autoComplete="off"
        value={term}
        onInput={(e) => {
          setTerm(e.currentTarget.value)
          setAt(0)
        }}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.isComposing || e.keyCode === 229) return
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setAt(Math.max(0, Math.min(results.length - 1, pos + (e.key === 'ArrowDown' ? 1 : -1))))
          } else if (e.key === 'Enter' && results[pos]) {
            e.preventDefault()
            jump(results[pos])
          }
        }}
      />
      <div class="matches">
        {results.slice(start, start + 7).map((entry, i) => (
          <button aria-current={pos === start + i ? 'true' : 'false'} onClick={() => jump(entry)}>
            <small>{entries.indexOf(entry) + 1}</small>
            <span>{libraryLabel(entry.box) || '查看动态'}</span>
          </button>
        ))}
      </div>
      <div class="found">
        {results.length ? '匹配 ' + results.length + ' 条' : '没有匹配项'}　 ↑ ↓ 选择　Enter 定位
      </div>
    </div>
  )
}
