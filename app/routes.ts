import { index, route, type RouteConfig } from '@react-router/dev/routes'

export default [
  index('routes/home.tsx'),
  route('profile', 'routes/profile.tsx'),
  route('works', 'routes/works.tsx'),
  route('works/:slug', 'routes/work.tsx'),
  route('about', 'routes/about.tsx'),
  route('about/models', 'routes/about.tsx', { id: 'about-models' }),
  route('contact', 'routes/contact.tsx'),
  route('card', 'routes/card.tsx'),
  ...(process.env.NODE_ENV !== 'production' ? [route('lab', 'routes/lab.tsx'), route('lab/dog', 'routes/lab-dog.tsx'), route('lab/pages', 'routes/lab-pages.tsx')] : []),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig
