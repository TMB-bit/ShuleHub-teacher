import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { isSupabaseConfigured } from './lib/supabase.js'
import { teacherApi } from './services/teacherApi.js'
import { teacherHasElectiveSubject } from './lib/electiveSubjects.js'
import logoImg from './assets/logo.png'
import Payments from './pages/Payments.jsx'

// Pages & Layout
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Welcome from './pages/Welcome.jsx'
import Requests from './pages/Requests.jsx'
import Notifications from './pages/Notifications.jsx'
import Profile from './pages/Profile.jsx'
import Settings from './pages/Settings.jsx'
import SubjectApprovals from './pages/SubjectApprovals.jsx'
import TeacherPerformance from './pages/TeacherPerformance.jsx'
import SubjectRoster from './pages/SubjectRoster.jsx'
import Chat from './pages/Chat.jsx'
import AcademicHub from './pages/AcademicHub.jsx'

const SESSION_KEY = 'mwiseco_teacher_session'
const TEACHER_IDENTITY_KEY = 'mwiseco_teacher_notification_identity'
const TIMEOUT_MS = 30 * 60 * 1000

function rememberTeacherIdentity(teacher) {
  if (!teacher?.id) return
  // Store only non-secret identity metadata; never persist the PIN or session token here.
  localStorage.setItem(TEACHER_IDENTITY_KEY, JSON.stringify({
    profileId: String(teacher.id),
    fullName: String(teacher.full_name || 'Mwalimu'),
    savedAt: Date.now(),
  }))
}

function Login({ onLogin }) {
  const [schoolCode, setSchoolCode] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy || !schoolCode.trim() || !username.trim() || !password) return
    setBusy(true)
    setError('')
    try {
      await onLogin(schoolCode.trim().toLowerCase(), username.trim().toLowerCase(), password)
    } catch (err) {
      setError(err.message || 'Imeshindikana kuingia. Hakiki school code, username na password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-shell">
      <section className="login-card">
        <img src={logoImg} alt="ShuleHub" className="brand-logo" />
        <h1>ShuleHub Teacher</h1>
        <p className="muted">Ingia kwenye shule yako ili kuona madarasa na majukumu uliyopangiwa.</p>
        <form onSubmit={submit} className="stack login-pin-form">
          <label htmlFor="teacher-school-code">School code</label>
          <input id="teacher-school-code" name="school_code" autoCapitalize="none" autoCorrect="off"
            value={schoolCode} onChange={event => setSchoolCode(event.target.value.toLowerCase())}
            autoComplete="organization" placeholder="Mfano: shule-yako-secondary" required
            style={{ width:'100%', boxSizing:'border-box', padding:'14px 16px', borderRadius:12, border:'1px solid var(--border, #cbd5e1)', background:'var(--card, #fff)', color:'var(--text-primary, #0f172a)' }} />
          <label htmlFor="teacher-username">Username</label>
          <input id="teacher-username" name="username" autoCapitalize="none" autoCorrect="off"
            value={username} onChange={event => setUsername(event.target.value.toLowerCase())}
            autoComplete="username" placeholder="Username yako" required
            style={{ width:'100%', boxSizing:'border-box', padding:'14px 16px', borderRadius:12, border:'1px solid var(--border, #cbd5e1)', background:'var(--card, #fff)', color:'var(--text-primary, #0f172a)' }} />
          <label htmlFor="teacher-password">Password</label>
          <input id="teacher-password" name="password" value={password}
            onChange={event => setPassword(event.target.value)} type="password"
            autoComplete="current-password" required placeholder="Weka password yako"
            style={{ width:'100%', boxSizing:'border-box', padding:'14px 16px', borderRadius:12, border:'1px solid var(--border, #cbd5e1)', background:'var(--card, #fff)', color:'var(--text-primary, #0f172a)' }} />
          {error && <p className="alert error" role="alert">{error}</p>}
          {!isSupabaseConfigured && <p className="alert warning">Weka mipangilio ya Supabase kwenye .env.local</p>}
          <button type="submit" disabled={busy || !isSupabaseConfigured || !schoolCode.trim() || !username.trim() || !password}
            className="gateway-enter-button" style={{ width:'100%', border:0, cursor: busy?'wait':'pointer', opacity:busy?0.7:1 }}>
            {busy ? 'Inathibitisha akaunti…' : 'INGIA KWENYE MFUMO'}
          </button>
        </form>
        <p className="login-footer">Tumia school code, username na password ulizopewa na mmiliki wa shule.</p>
      </section>
    </main>
  )
}
export default function App() {
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let active = true
    const restoreSession = async () => {
      try {
        const saved = localStorage.getItem(SESSION_KEY)
        if (!saved) return
        const parsed = JSON.parse(saved)
        const lastActive = Number(parsed?.lastActive)
        const age = Date.now() - lastActive
        const validSession = typeof parsed?.data?.token === 'string'
          && parsed.data.token.length > 0
          && Number.isFinite(lastActive)
          && age >= 0
          && age < TIMEOUT_MS
        if (!validSession) {
          localStorage.removeItem(SESSION_KEY)
          return
        }
        const verified = await teacherApi.session(parsed.data.token)
        if (!active) return
        const next = { token: parsed.data.token, teacher: verified.teacher }
        setSession(next)
        localStorage.setItem(SESSION_KEY, JSON.stringify({ data: next, lastActive }))
        rememberTeacherIdentity(next.teacher)
      } catch {
        localStorage.removeItem(SESSION_KEY)
      } finally {
        if (active) setChecking(false)
      }
    }
    void restoreSession()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!session) return
    const interval = setInterval(() => {
      try {
        const saved = localStorage.getItem(SESSION_KEY)
        if (!saved) { expireSession(); return }
        const parsed = JSON.parse(saved)
        const lastActive = Number(parsed?.lastActive)
        const age = Date.now() - lastActive
        if (!Number.isFinite(lastActive) || age < 0 || age >= TIMEOUT_MS) expireSession()
      } catch { expireSession() }
    }, 1000)
    return () => clearInterval(interval)
  }, [session])

  function expireSession() {
    // Expiry ends access but deliberately preserves the remembered teacher identity
    // so the device remains associated with that teacher's push subscription.
    localStorage.removeItem(SESSION_KEY)
    setSession(null)
  }

  async function login(schoolCode, username, password) {
    const result = await teacherApi.login(schoolCode, username, password)
    const next = { token: result.token, teacher: result.teacher }
    localStorage.setItem(SESSION_KEY, JSON.stringify({ data: next, lastActive: Date.now() }))
    rememberTeacherIdentity(result.teacher)
    window.history.replaceState(null, '', '/')
    setSession(next)
  }

  async function logout() {
    try {
      if (session?.token) await teacherApi.logout(session.token)
    } finally {
      localStorage.removeItem(SESSION_KEY)
      localStorage.removeItem(TEACHER_IDENTITY_KEY)
      setSession(null)
    }
  }

  if (checking) return <div style={{display:'flex',height:'100vh',justifyContent:'center',alignItems:'center',background:'#000',color:'#fff'}}>Inapakia…</div>
  if (!session?.token) return <Login onLogin={login} />

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<ProtectedRoute session={session} />}>
          <Route path="/" element={<Welcome teacher={session.teacher} token={session.token} />} />
          <Route element={<Layout teacher={session.teacher} token={session.token} onLogout={logout} />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/malipo" element={<Payments />} />
            <Route path="/maombi" element={<Requests />} />
            <Route path="/wanafunzi-wa-somo" element={<SubjectRoster />} />
            <Route path="/utendaji" element={<TeacherPerformance />} />
            <Route path="/uhakiki-masomo" element={teacherHasElectiveSubject(session.teacher) ? <SubjectApprovals /> : <Navigate to="/dashboard" replace />} />
            <Route path="/taarifa" element={<Notifications />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/academic-hub" element={<AcademicHub />} />
            <Route path="/wasifu" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
