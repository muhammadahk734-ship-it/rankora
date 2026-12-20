import { lazy, Suspense } from 'react'
import { createBrowserRouter, createMemoryRouter, RouterProvider, Link } from 'react-router-dom'
import { STATIC } from './lib/api'
import Home from './pages/site/Home'
import AppLayout from './pages/app/AppLayout'

const Dashboard = lazy(() => import('./pages/app/Dashboard'))
const SiteAudit = lazy(() => import('./pages/app/SiteAudit'))
const KeywordResearch = lazy(() => import('./pages/app/KeywordResearch'))
const ContentOptimizer = lazy(() => import('./pages/app/ContentOptimizer'))
const SerpPreview = lazy(() => import('./pages/app/SerpPreview'))
const Reports = lazy(() => import('./pages/app/Reports'))

const page = (el: React.ReactNode) => <Suspense fallback={<div className="skeleton h-[60vh]" />}>{el}</Suspense>

function NotFound() {
  return (
    <div className="wash grid min-h-screen place-items-center px-6 text-center">
      <div>
        <div className="font-display text-[96px] text-iris">404</div>
        <p className="mt-2 text-slate">This page doesn't rank — because it doesn't exist.</p>
        <Link to="/" className="btn btn-primary mt-8">Back home</Link>
      </div>
    </div>
  )
}

const routes = ([
  { path: '/', element: <Home /> },
  {
    path: '/app',
    element: <AppLayout />,
    children: [
      { index: true, element: page(<Dashboard />) },
      { path: 'audit', element: page(<SiteAudit />) },
      { path: 'keywords', element: page(<KeywordResearch />) },
      { path: 'content', element: page(<ContentOptimizer />) },
      { path: 'serp', element: page(<SerpPreview />) },
      { path: 'reports', element: page(<Reports />) },
    ],
  },
  { path: '*', element: <NotFound /> },
])

const router = STATIC ? createMemoryRouter(routes) : createBrowserRouter(routes)

export default function App() {
  return <RouterProvider router={router} />
}
