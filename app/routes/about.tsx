import { site } from '../data/site.config'

export function meta() {
  return [{ title: `このサイトについて — ${site.title}` }, { name: 'description', content: 'このサイトの仕組み・使っている技術・ライセンス・クレジット' }]
}

export default function About() {
  return null
}
