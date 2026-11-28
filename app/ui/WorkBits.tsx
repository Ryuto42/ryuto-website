import { ExternalLink, Globe, Lock } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { inkOn, workColor, type Work } from '../data/works'
import { useHasAlpha } from '../lib/alpha'

export function GitHubMark({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  )
}

function Chip({ href, children, title }: { href?: string; children: ReactNode; title?: string }) {
  const cls = 'inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/60 bg-white/55 px-3 py-1 text-xs font-bold text-mizu-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-white/15 dark:bg-white/10 dark:text-mizu-50'
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" title={title} onClick={(e) => e.stopPropagation()} className={`${cls} fade-hover`}>
      {children}
    </a>
  ) : (
    <span className={cls}>{children}</span>
  )
}

export function WorkChips({ work: w, language = true }: { work: Work; language?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Chip href={w.private ? undefined : (w.url ?? undefined)} title={w.private ? undefined : (w.url ?? undefined)}>
        <GitHubMark size={12} />
        <span className="truncate">{w.repo}</span>
        {w.private && <Lock size={11} aria-label="非公開" />}
      </Chip>
      {w.homepage && (
        <Chip href={w.homepage} title={w.homepage}>
          <Globe size={12} />
          <span className="truncate">{w.homepage.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
          <ExternalLink size={10} />
        </Chip>
      )}
      {language && w.language && (
        <Chip>
          <span className="size-2.5 rounded-full" style={{ background: w.languageColor ?? '#8b949e' }} />
          {w.language}
        </Chip>
      )}
    </div>
  )
}

const isVideoMedia = (m: { src: string; type?: string }) => m.type === 'video' || /\.(webm|mp4|mov)$/i.test(m.src)

function useFadeIn<T extends HTMLImageElement | HTMLVideoElement>() {
  const ref = useRef<T>(null)
  const [state, setState] = useState<'html' | 'wait' | 'done'>('html')
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ready = el instanceof HTMLImageElement ? el.complete && el.naturalWidth > 0 : el.readyState >= 2
    setState(ready ? 'done' : 'wait')
  }, [])
  const done = () => setState('done')
  const style: CSSProperties = state === 'wait' ? { opacity: 0 } : { opacity: 1, transition: 'opacity .5s ease-out' }
  return { ref, style, done }
}

function FadeImg(props: React.ImgHTMLAttributes<HTMLImageElement>) {
  const f = useFadeIn<HTMLImageElement>()
  return <img {...props} ref={f.ref} onLoad={f.done} onError={f.done} style={{ ...props.style, ...f.style }} />
}

function FadeVideo(props: React.VideoHTMLAttributes<HTMLVideoElement>) {
  const f = useFadeIn<HTMLVideoElement>()
  return <video {...props} ref={f.ref} onLoadedData={f.done} onError={f.done} style={{ ...props.style, ...f.style }} />
}

export function WorkMedia({ media: m, alt, className = '' }: { media: { src: string; type?: string; alt?: string }; alt: string; className?: string }) {
  const video = isVideoMedia(m)
  const alpha = useHasAlpha(video ? undefined : m.src)
  if (video) return <FadeVideo src={m.src} controls muted playsInline preload="metadata" className={`rounded-2xl bg-black ${className}`} />
  return <FadeImg src={m.src} alt={m.alt ?? alt} loading="eager" decoding="async" className={`${alpha ? '' : 'rounded-2xl'} ${className}`} />
}

export function WorkThumb({ work: w, className = '' }: { work: Work; className?: string }) {
  const m = w.media?.[0]
  const isVideo = !!m && isVideoMedia(m)
  const alpha = useHasAlpha(m && !isVideo ? m.src : undefined)
  return (
    <div className={`relative overflow-hidden ${alpha ? '' : 'bg-mizu-100'} ${className}`}>
      {m ? (
        isVideo ? (
          <FadeVideo src={m.src} muted playsInline autoPlay loop preload="metadata" className="size-full object-cover" />
        ) : (
          <FadeImg src={m.src} alt={m.alt ?? ''} loading="lazy" decoding="async" className={`size-full ${alpha ? 'object-contain' : 'object-cover'}`} />
        )
      ) : (
        <div className="grid size-full place-items-center text-2xl font-bold" style={{ color: inkOn(workColor(w)), background: `linear-gradient(135deg, ${workColor(w)}, ${workColor(w)}cc)` }}>
          {w.title.slice(0, 1).toUpperCase()}
        </div>
      )}
    </div>
  )
}
