export const TECH: { group: string; items: string[] }[] = [
  { group: '画面', items: ['React 19.3（React Compiler）', 'React Router 8（事前生成）', 'Tailwind CSS 4', 'View Transitions', 'lucide-react', 'Simple Icons', 'LINE Seed JP'] },
  { group: '3D', items: ['three.js r187', 'React Three Fiber 9', 'drei 10', '毛の層を重ねる描き方（シェル法）', 'glTF（meshopt 圧縮・WebP テクスチャ）'] },
  { group: '制作', items: ['Blender（Python スクリプトでモデルとアニメーションを作成）', 'glTF Transform', 'TypeScript', 'Vite 8'] },
  { group: 'データと配信', items: ['GitHub GraphQL API（Works をビルド時に取得）', 'Cloudflare Pages', 'GitHub Actions'] },
]

export const CREDITS: { what: string; who: string; license?: string; url?: string }[] = [
  { what: '部屋・犬・住人の 3D モデル', who: 'サイトの作者（Blender で制作）' },
  { what: 'フォント LINE Seed JP', who: 'LY Corporation', license: 'SIL Open Font License 1.1', url: 'https://seed.line.me/' },
  {
    what: '本と名刺のフォント（Zen Old Mincho・Zen Kaku Gothic New・Playfair Display・Cormorant Garamond・DM Serif Display・Oswald・Bebas Neue・Archivo Black・Space Mono）',
    who: '各書体の制作者（Google Fonts・Fontsource 経由）',
    license: 'SIL Open Font License 1.1',
    url: 'https://fontsource.org/',
  },
  { what: 'アイコン', who: 'Lucide', license: 'ISC', url: 'https://lucide.dev/' },
  { what: 'スキルのロゴ', who: 'Simple Icons（各ロゴの商標はそれぞれの持ち主のもの）', license: 'CC0 1.0', url: 'https://simpleicons.org/' },
]

export const CHANGELOG: { date: string; text: string }[] = [{ date: '2026-11-28', text: 'サイトを公開しました。' }]
