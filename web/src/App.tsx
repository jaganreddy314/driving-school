import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthGate, Centered } from './components/Auth'
import { ErrorBox, Loading } from './components/ui'
import { Layout } from './components/Layout'
import { isConfigured, supabase } from './lib/supabase'
import { useProfile } from './lib/api'
import { MeContext, useMe } from './lib/me'
import Pending from './pages/Pending'
import MyLessons from './pages/MyLessons'
import Book from './pages/Book'
import Instructors from './pages/Instructors'
import AdminHome from './pages/AdminHome'
import People from './pages/People'
import Schedule from './pages/Schedule'
import Settings from './pages/Settings'
import Account from './pages/Account'
import Landing from './pages/Landing'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 1 } },
})

export default function App() {
  if (!isConfigured)
    return (
      <Centered>
        <h1 className="mb-2 text-lg font-semibold">Almost there</h1>
        <p className="text-sm text-ink-2">Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>web/.env</code> and restart.</p>
      </Centered>
    )
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AuthGate>{(session) => <MeGate userId={session.user.id} />}</AuthGate>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

/** Loads the signed-in person's profile; only approved people (and admins) get into the app. */
function MeGate({ userId }: { userId: string }) {
  const { data: me, error, isLoading } = useProfile(userId)
  if (isLoading) return <Loading />
  if (error || !me)
    return (
      <Centered>
        <ErrorBox error={error ?? new Error('Your profile could not be found.')} />
        <button className="btn w-full" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </Centered>
    )
  return (
    <MeContext.Provider value={me}>
      {me.role === 'admin' || me.status === 'approved' ? <AppRoutes /> : <Pending />}
    </MeContext.Provider>
  )
}

function AppRoutes() {
  const { isAdmin } = useMe()
  return (
    <Routes>
      <Route path="site" element={<Landing signedIn />} />
      <Route path="login" element={<Navigate to="/" replace />} />
      <Route path="request" element={<Navigate to="/" replace />} />
      <Route element={<Layout />}>
        <Route index element={isAdmin ? <AdminHome /> : <MyLessons />} />
        <Route path="book" element={<Book />} />
        <Route path="instructors" element={<Instructors />} />
        <Route path="account" element={<Account />} />
        {isAdmin && (
          <>
            <Route path="schedule" element={<Schedule />} />
            <Route path="requests" element={<People mode="requests" />} />
            <Route path="students" element={<People mode="students" />} />
            <Route path="settings" element={<Settings />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
