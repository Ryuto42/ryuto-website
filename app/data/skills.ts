import {
  siAndroid, siApple, siBlender, siCapacitor, siClaude, siCloudflare, siCss, siFirebase, siGit,
  siGithubactions, siGooglecloud, siGooglegemini, siHtml5, siJavascript, siJetpackcompose, siKotlin,
  siNextdotjs, siNodedotjs, siPostgresql, siPython, siReact, siSupabase, siSwift, siTailwindcss,
  siTypescript, siVite, siVitest, siXcode, type SimpleIcon,
} from 'simple-icons'

export const skills: { title: string; items: { name: string; icon?: SimpleIcon }[] }[] = [
  {
    title: 'Language',
    items: [
      { name: 'HTML', icon: siHtml5 },
      { name: 'CSS', icon: siCss },
      { name: 'JavaScript', icon: siJavascript },
      { name: 'TypeScript', icon: siTypescript },
      { name: 'Python', icon: siPython },
      { name: 'Java'},
      { name: 'Swift', icon: siSwift },
      { name: 'Kotlin', icon: siKotlin },
    ],
  },
  {
    title: 'Frontend',
    items: [
      { name: 'React', icon: siReact },
      { name: 'Next.js', icon: siNextdotjs },
      { name: 'Tailwind CSS', icon: siTailwindcss },
      { name: 'Vite', icon: siVite },
    ],
  },
  {
    title: 'Mobile',
    items: [
      { name: 'SwiftUI', icon: siSwift },
      { name: 'UIKit', icon: siApple },
      { name: 'AppKit', icon: siApple },
      { name: 'Jetpack Compose', icon: siJetpackcompose },
      { name: 'Android', icon: siAndroid },
      { name: 'Capacitor', icon: siCapacitor },
    ],
  },
  {
    title: 'Backend & Data',
    items: [
      { name: 'Node.js', icon: siNodedotjs },
      { name: 'Cloudflare', icon: siCloudflare },
      { name: 'Supabase', icon: siSupabase },
      { name: 'PostgreSQL', icon: siPostgresql },
      { name: 'Firebase', icon: siFirebase },
      { name: 'Google Cloud', icon: siGooglecloud },
    ],
  },
  {
    title: 'AI & Tools',
    items: [
      { name: 'Claude', icon: siClaude },
      { name: 'Claude Code', icon: siClaude },
      { name: 'Gemini', icon: siGooglegemini },
      { name: 'OpenAI' },
      { name: 'Git', icon: siGit },
      { name: 'GitHub Actions', icon: siGithubactions },
      { name: 'Vitest', icon: siVitest },
      { name: 'Xcode', icon: siXcode },
      { name: 'Blender', icon: siBlender },
    ],
  },
]
