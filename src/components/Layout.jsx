import { useState, useEffect, useCallback } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'
import { teacherApi } from '../services/teacherApi.js'
import { supabase } from '../lib/supabase.js'
import { useTheme } from '../context/ThemeContext.jsx'

const SESSION_KEY = 'mwiseco_teacher_session'

export default function Layout({ teacher, token, onLogout }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [currentTeacher, setCurrentTeacher] = useState(teacher)
  const [avatarImageFailed, setAvatarImageFailed] = useState(false)
  const [data, setData] = useState({ requests: [], notifications: [] })
  const [loading, setLoading] = useState(true)
  const { activeTheme, toggleTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const result = await teacherApi.dashboard(token)
      setData(result)
      if (result?.teacher) setCurrentTeacher(prev => ({ ...prev, ...result.teacher, forms: result.teacher.forms ?? prev?.forms }))
    }
    catch (e) { console.error(e) }
    finally { setLoading(false) }
  }, [token])

  useEffect(() => {
    if (teacher) setCurrentTeacher(teacher)
  }, [teacher])

  useEffect(() => {
    setAvatarImageFailed(false)
  }, [currentTeacher?.image_url])

  useEffect(() => { refresh() }, [refresh])

  // Usajili ukiisha, ruhusu dashibodi na ukurasa wa malipo pekee.
  useEffect(() => {
    if (loading || data?.subscription_active !== false) return
    if (!['/dashboard', '/malipo'].includes(location.pathname)) navigate('/dashboard', { replace: true })
  }, [loading, data?.subscription_active, location.pathname, navigate])

  // Refresh notification data as soon as the server broadcasts a new inbox event.
  useEffect(() => {
    if (!supabase || !teacher?.id) return
    const channel = supabase
      .channel(`teacher-inbox:${teacher.id}`)
      .on('broadcast', { event: 'chat_update' }, () => {
        refresh().catch(err => console.warn('Realtime notification refresh failed', err))
      })
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('Teacher notification realtime connection:', status)
        }
      })
    const fallback = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh().catch(() => {})
    }, 30000)
    return () => {
      window.clearInterval(fallback)
      supabase.removeChannel(channel)
    }
  }, [teacher?.id, refresh])

  // Rekodi shughuli za kweli za mtumiaji; usiongeze muda kwa timer ya nyuma.
  useEffect(() => {
    let lastSavedAt = 0
    const updateActivity = () => {
      const now = Date.now()
      // Zuia localStorage kuandikwa mara nyingi sana wakati wa scroll/mouse movement.
      if (now - lastSavedAt < 5000) return
      lastSavedAt = now
      try {
        const saved = localStorage.getItem(SESSION_KEY)
        if (!saved) return
        const parsed = JSON.parse(saved)
        if (parsed?.data?.token) {
          localStorage.setItem(SESSION_KEY, JSON.stringify({ ...parsed, lastActive: now }))
        }
      } catch {
        localStorage.removeItem(SESSION_KEY)
      }
    }

    window.addEventListener('pointerdown', updateActivity, { passive: true })
    window.addEventListener('keydown', updateActivity)
    window.addEventListener('touchstart', updateActivity, { passive: true })
    window.addEventListener('scroll', updateActivity, { passive: true })

    return () => {
      window.removeEventListener('pointerdown', updateActivity)
      window.removeEventListener('keydown', updateActivity)
      window.removeEventListener('touchstart', updateActivity)
      window.removeEventListener('scroll', updateActivity)
    }
  }, [])

  return (
    <div className="app-layout">
      <Sidebar isOpen={isSidebarOpen} closeSidebar={() => setIsSidebarOpen(false)} onLogout={onLogout} teacher={currentTeacher} subscriptionActive={data?.subscription_active !== false} />

      <div className="main-wrapper">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setIsSidebarOpen(true)}>☰</button>
          <div className="topbar-right">
             <button className="theme-quick-toggle" type="button" onClick={toggleTheme} aria-label={activeTheme === 'dark' ? 'Badili kwenda mwonekano mwepesi' : 'Badili kwenda mwonekano wa giza'} title={activeTheme === 'dark' ? 'Washa Light Mode' : 'Washa Dark Mode'}>
               <span aria-hidden="true">{activeTheme === 'dark' ? '☀' : '☾'}</span>
               <span className="theme-quick-label">{activeTheme === 'dark' ? 'Light' : 'Dark'}</span>
             </button>
             <div className="avatar" key={currentTeacher?.image_url || currentTeacher?.id || "teacher-avatar"}>
               {currentTeacher?.image_url && !avatarImageFailed
                 ? <img
                     src={currentTeacher.image_url}
                     alt={currentTeacher?.full_name || "Picha ya mwalimu"}
                     onError={() => setAvatarImageFailed(true)}
                     style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center", display: "block", borderRadius: "50%" }}
                   />
                 : (currentTeacher?.full_name?.charAt(0) || "M")}
             </div>
          </div>
        </header>

        <main className="content">
          <Outlet context={{ teacher: currentTeacher, setTeacher: setCurrentTeacher, token, data, loading, refresh }} />
        </main>
      </div>
    </div>
  )
}
