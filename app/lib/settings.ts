export type ThemePref = 'auto' | 'light' | 'dark'
export type QualityPref = 'auto' | 'high' | 'medium' | 'low'
export type MotionPref = 'auto' | 'reduce' | 'full'
export type Settings = { theme: ThemePref; quality: QualityPref; motion: MotionPref }

export const SETTINGS_KEY = 'ryuto-settings-v1'
export const DEFAULT_SETTINGS: Settings = { theme: 'auto', quality: 'auto', motion: 'auto' }

const pick = <T extends string>(v: unknown, ok: readonly T[], fallback: T) => (ok.includes(v as T) ? (v as T) : fallback)

export function loadSettings(): Settings {
  try {
    const v = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as Partial<Settings> | null
    return {
      theme: pick(v?.theme, ['auto', 'light', 'dark'], 'auto'),
      quality: pick(v?.quality, ['auto', 'high', 'medium', 'low'], 'auto'),
      motion: pick(v?.motion, ['auto', 'reduce', 'full'], 'auto'),
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

const listeners = new Set<(s: Settings) => void>()

export function saveSettings(next: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
  } catch {
  }
  listeners.forEach((f) => f(next))
}

export function onSettings(f: (s: Settings) => void) {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}

export const THEME_COLOR = { light: '#dff2fb', dark: '#172330' }

export const themeBootScript = `try{var s=JSON.parse(localStorage.getItem('${SETTINGS_KEY}')||'null'),t=s&&s.theme}catch(e){}var q=new URLSearchParams(location.search).get('hour'),h=q===null?new Date().getHours():+q,d=t==='dark'||(t!=='light'&&(h>=19||h<6));d&&document.documentElement.classList.add('dark');var m=document.querySelector('meta[name=theme-color]');m&&m.setAttribute('content',d?'${THEME_COLOR.dark}':'${THEME_COLOR.light}')`
