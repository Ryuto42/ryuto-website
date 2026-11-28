import {
  siApple, siBlender, siCapacitor, siClaude, siCloudflare, siCss, siFirebase, siGit, siGithubactions, siGooglecloud,
  siGooglegemini, siHtml5, siJavascript, siJetpackcompose, siKotlin, siNextdotjs, siNodedotjs, siOpenjdk, siPostgresql,
  siPython, siReact, siSupabase, siSwift, siTailwindcss, siThreedotjs, siTypescript, siVite, siVitest, type SimpleIcon,
} from 'simple-icons'

export const skills: { title: string; items: { name: string; icons?: SimpleIcon[] }[] }[] = [
  {
    title: 'Language',
    items: [
      { name: 'TypeScript / JavaScript', icons: [siTypescript, siJavascript] },
      { name: 'Swift', icons: [siSwift] },
      { name: 'Kotlin', icons: [siKotlin] },
      { name: 'Python', icons: [siPython] },
      { name: 'Java', icons: [siOpenjdk] },
      { name: 'HTML / CSS', icons: [siHtml5, siCss] },
    ],
  },
  {
    title: 'Frontend',
    items: [
      { name: 'React', icons: [siReact] },
      { name: 'Next.js', icons: [siNextdotjs] },
      { name: 'Tailwind CSS', icons: [siTailwindcss] },
      { name: 'Vite', icons: [siVite] },
      { name: 'three.js / React Three Fiber', icons: [siThreedotjs] },
    ],
  },
  {
    title: 'Mobile & Desktop',
    items: [
      { name: 'SwiftUI / UIKit / AppKit', icons: [siSwift, siApple] },
      { name: 'Jetpack Compose', icons: [siJetpackcompose] },
      { name: 'Capacitor', icons: [siCapacitor] },
    ],
  },
  {
    title: 'Backend & Infrastructure',
    items: [
      { name: 'Node.js', icons: [siNodedotjs] },
      { name: 'PostgreSQL', icons: [siPostgresql] },
      { name: 'Supabase / Firebase', icons: [siSupabase, siFirebase] },
      { name: 'Cloudflare (Workers / Pages)', icons: [siCloudflare] },
      { name: 'Google Cloud', icons: [siGooglecloud] },
    ],
  },
  {
    title: 'AI & DevTools',
    items: [
      { name: 'LLM APIs (OpenAI / Claude / Gemini)', icons: [siClaude, siGooglegemini] },
      { name: 'Claude Code', icons: [siClaude] },
      { name: 'Vitest', icons: [siVitest] },
      { name: 'Git / GitHub Actions', icons: [siGit, siGithubactions] },
      { name: 'Blender', icons: [siBlender] },
    ],
  },
]
