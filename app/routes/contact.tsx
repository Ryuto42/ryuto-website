import { Mail } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { reveal, site } from '../data/site.config'
import { PlacePage } from '../ui/PlacePage'
import { GitHubMark } from '../ui/WorkBits'

export function meta() {
  return [{ title: `Contact — ${site.title}` }, { name: 'description', content: `${site.name} への連絡先` }]
}

function XMark() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  )
}

function InstagramMark() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}

const ICON = { x: <XMark />, instagram: <InstagramMark />, github: <GitHubMark size={20} />, email: <Mail size={20} /> }
const TINT = { x: '#111111', instagram: '#d6249f', github: '#24292f', email: '#2585bd' }

export default function Contact() {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const items = useMemo(() => (ready ? site.contacts.map((c) => ({ ...c, user: reveal(c.user) })) : []), [ready])

  const open = (c: (typeof site.contacts)[number]) => {
    const to = reveal(c.to)
    if (c.kind === 'email') {
      const a = document.createElement('a')
      a.href = `mailto:${to}?subject=${encodeURIComponent('ポートフォリオを見てのご連絡')}`
      a.click()
    } else window.open(to, '_blank', 'noopener,noreferrer')
  }
  const block = (e: React.SyntheticEvent) => e.preventDefault()

  return (
    <PlacePage title="Contact" lead="犬が手紙を持ってきてくれました。">
      <div
        onCopy={block}
        onCut={block}
        onContextMenu={block}
        onDragStart={block}
        className="space-y-2 select-none [-webkit-touch-callout:none]"
      >
        {!ready && <p className="text-sm text-mizu-700">読み込んでいます…</p>}
        {items.map((c) => (
          <button
            key={c.kind}
            type="button"
            onClick={() => open(c)}
            aria-label={`${c.label}: ${c.user}`}
            className="flex w-full items-center gap-3 rounded-2xl border border-white/55 bg-white/45 px-4 py-2.5 text-left fade-hover sm:py-3 dark:border-white/10 dark:bg-white/5"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl sm:size-10 text-white shadow-sm" style={{ background: c.kind === 'instagram' ? 'linear-gradient(135deg,#feda75,#fa7e1e 30%,#d62976 60%,#962fbf 85%,#4f5bd5)' : TINT[c.kind] }}>
              {ICON[c.kind]}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-mizu-700 dark:text-mizu-300">{c.label}</span>
              <span className={`block font-bold ${c.kind === 'email' ? '' : 'truncate'}`}>{c.kind === 'email' ? c.user.replace('@', '\u200b@') : `@${c.user}`}</span>
            </span>
          </button>
        ))}
      </div>
    </PlacePage>
  )
}
