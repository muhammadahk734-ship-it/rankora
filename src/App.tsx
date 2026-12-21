import { lazy, Suspense } from 'react'
import { createBrowserRouter, createMemoryRouter, RouterProvider, Link, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { STATIC } from './lib/api'
import Home from './pages/site/Home'
import AppLayout from './pages/app/AppLayout'

const Dashboard = lazy(() => import('./pages/app/Dashboard'))
const SiteAudit = lazy(() => import('./pages/app/SiteAudit'))
const KeywordResearch = lazy(() => import('./pages/app/KeywordResearch'))
const ContentOptimizer = lazy(() => import('./pages/app/ContentOptimizer'))
const SerpPreview = lazy(() => import('./pages/app/SerpPreview'))
const Reports = lazy(() => import('./pages/app/Reports'))
const AuthPage = lazy(() => import('./pages/auth/Auth'))
const RankTracker = lazy(() => import('./pages/app/RankTracker'))
const Billing = lazy(() => import('./pages/app/Billing'))
const AiAssistant = lazy(() => import('./pages/app/AiAssistant'))
const Checkout = lazy(() => import('./pages/checkout/Checkout'))

const page = (el: React.ReactNode) => <Suspense fallback={<div className="skeleton h-[60vh]" />}>{el}</Suspense>

function FullLoader() {
  return (
    <div className="wash grid min-h-screen place-items-center">
      <div className="size-10 animate-spin rounded-full border-4 border-mistv border-t-violet" aria-label="Loading" />
    </div>
  )
}

/** Sends signed-out visitors to /login, then back to where they were going. */
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { ready, user } = useAuth()
  const loc = useLocation()
  if (!ready) return <FullLoader />
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return <>{children}</>
}

const auth = (mode: 'login' | 'signup' | 'forgot' | 'reset') => <Suspense fallback={<FullLoader />}><AuthPage mode={mode} /></Suspense>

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
  { path: '/login', element: auth('login') },
  { path: '/signup', element: auth('signup') },
  { path: '/forgot-password', element: auth('forgot') },
  { path: '/reset-password', element: auth('reset') },
  {
    path: '/app',
    element: <RequireAuth><AppLayout /></RequireAuth>,
    children: [
      { index: true, element: page(<Dashboard />) },
      { path: 'audit', element: page(<SiteAudit />) },
      { path: 'keywords', element: page(<KeywordResearch />) },
      { path: 'content', element: page(<ContentOptimizer />) },
      { path: 'serp', element: page(<SerpPreview />) },
      { path: 'reports', element: page(<Reports />) },
      { path: 'rank', element: page(<RankTracker />) },
      { path: 'billing', element: page(<Billing />) },
      { path: 'ai', element: page(<AiAssistant />) },
    ],
  },
  { path: '/checkout', element: <RequireAuth><Suspense fallback={<FullLoader />}><Checkout /></Suspense></RequireAuth> },
  { path: '*', element: <NotFound /> },
])

const router = STATIC ? createMemoryRouter(routes) : createBrowserRouter(routes)

export default function App() {
  return <AuthProvider><RouterProvider router={router} /></AuthProvider>
}
