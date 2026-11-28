export type Timeline = { when?: string; what: string; note?: string; links?: { label: string; url: string }[] }

export const site = {
  name: 'Ryuto Kobayashi',
  title: 'Ryuto Kobayashi - Portfolio',
  affiliation: ['上智大学 理工学部', '情報理工学科'],
  profile: {
    tagline: '小林 琉斗',
    intro: [
      '上智大学 理工学部 情報理工学科の{grade}生です。アプリと Web を中心に、作りたいものを企画から実装まで自分で作っています。',
    ] as string[],
    history: [
      { when: '2024年8月〜2026年5月', what: '株式会社viviON', note: '新規事業として、Z 世代向けのアプリやメディアの企画・運営' },
      { when: '2025年8月〜', what: 'N Code Labo プログラミング講師', note: '学校法人角川ドワンゴ学園が運営する、小学生から高校生向けのプログラミング教室' },
      { when: '2026年4月〜', what: '大手営業会社', note: 'ホームページ・アプリの制作、DX 支援' },
    ] as Timeline[],
    education: [
      { when: '2021年3月', what: '東京学芸大学附属小金井中学校 卒業' },
      { when: '2021年4月', what: '中央大学杉並高等学校 入学' },
      { when: '2024年3月', what: '中央大学杉並高等学校 卒業' },
      { when: '2024年4月', what: '上智大学 理工学部 情報理工学科 入学', note: '在学中（{grade}）' },
    ] as Timeline[],
    awards: [
      { when: '2017年8月', what: 'International STEAM Athlete Contest 2017 Straw Maker Champion', note: '東京ビッグサイトにて受賞', links: [{ label: 'iSTAC について（PR TIMES）', url: 'https://prtimes.jp/main/html/rd/p/000001759.000002535.html' }] },
      { when: '2023年10月', what: '3大学（関西・中央・法政）共催 データサイエンス・アイデアコンテスト アイデア賞', note: '唯一高校生として最終選考会に進み受賞', links: [{ label: '開催報告', url: 'https://www.chuo-u.ac.jp/aboutus/efforts/ai_and_ds/news/2023/10/68515/' }] },
      { when: '2026年9月', what: '第2回 AI HACK 優秀賞', note: '生徒に問い返す学習エージェント「トイノワ」', links: [{ label: 'AI HACK', url: 'https://aihackathon.jp/past/vol2/' }] },
      { when: '2026年11月', what: '全日本AIハッカソン 2026 ファイナリスト', links: [{ label: '全日本AIハッカソン', url: 'https://www.aifestival.jp/hackathon' }] },
      { when: '2026年11月', what: 'DevFest GDGoC Japan Hackathon 2026 — Tokyo Region 1st Place, Finals 3rd Place, GDG DevFest Tokyo Award', note: '撮るだけで、身の回りが教科書になる「モノシリ」', links: [{ label: 'DevFest GDGoC Japan Hackathon 2026', url: 'https://df-hack26.gdgs.jp/' }] },
    ] as Timeline[],
    certifications: [
      { when: '2021年2月', what: 'スキーバッジテスト 1級', note: '公益財団法人全日本スキー連盟（SAJ）' },
      { when: '2022年10月', what: '基本情報技術者試験 合格', note: '情報処理推進機構（IPA）' },
    ] as Timeline[],
    born: { when: '2005年4月2日', what: '誕生' } as Timeline,
    extra: [] as { title: string; items: string[] }[],
  },
  contacts: [
    { kind: 'x', label: 'X', user: 'a19vb3R1eVI=', to: 'a19vb3R1eVIvbW9jLngvLzpzcHR0aA==' },
    { kind: 'instagram', label: 'Instagram', user: 'a19vb3R1eVI=', to: 'L2tfb290dXlSL21vYy5tYXJnYXRzbmkud3d3Ly86c3B0dGg=' },
    { kind: 'github', label: 'GitHub', user: 'MjRvdHV5Ug==', to: 'MjRvdHV5Ui9tb2MuYnVodGlnLy86c3B0dGg=' },
    { kind: 'email', label: 'メール', user: 'bW9jLmxpYW1nQDIwNDB1eXIuYWJvaw==', to: 'bW9jLmxpYW1nQDIwNDB1eXIuYWJvaw==' },
  ] as { kind: 'x' | 'instagram' | 'github' | 'email'; label: string; user: string; to: string }[],
}

const ENTERED = 2024
const GRADE_MAX = 4

export function gradeNow(now = new Date()) {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'numeric' }).formatToParts(now).filter((p) => p.type !== 'literal').map((p) => Number(p.value))
  const grade = y - ENTERED + (m >= 4 ? 1 : 0)
  return Math.min(GRADE_MAX, Math.max(1, grade))
}

export const withGrade = (text: string) => text.replaceAll('{grade}', `${gradeNow()}年`)

export function reveal(s: string) {
  const bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
  return [...new TextDecoder().decode(bytes)].reverse().join('')
}
