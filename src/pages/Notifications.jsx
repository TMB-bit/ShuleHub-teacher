import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { teacherApi } from '../services/teacherApi.js'
import './TeacherInsights.css'

const filters = [
  { id: 'all', label: 'Zote' },
  { id: 'unread', label: 'Hazijasomwa' },
  { id: 'read', label: 'Zilizosomwa' },
]

function formatDate(value) {
  if (!value) return 'Muda haujaainishwa'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('sw-TZ', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(date)
}

export default function Notifications() {
  const { data, token, refresh, teacher } = useOutletContext()
  const notifications = Array.isArray(data?.notifications) ? data.notifications : []
  const [filter, setFilter] = useState('all')
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const unread = useMemo(() => notifications.filter(item => !item.read_at).length, [notifications])
  const readCount = notifications.length - unread
  const visible = useMemo(() => notifications.filter(item => {
    if (filter === 'unread') return !item.read_at
    if (filter === 'read') return Boolean(item.read_at)
    return true
  }), [notifications, filter])

  async function markRead(item) {
    if (item.read_at || busyId) return
    const key = item.source + ':' + item.id
    setBusyId(key)
    setError('')
    try {
      await teacherApi.readNotification(token, item.id, item.source)
      await refresh()
    } catch (e) {
      setError(e.message || 'Imeshindikana kusasisha taarifa.')
    } finally {
      setBusyId('')
    }
  }

  async function deleteRead(item) {
    if (!item.read_at || busyId) return
    const confirmed = window.confirm('Una uhakika unataka kufuta taarifa hii uliyokwisha soma? Itafutwa moja kwa moja kwenye Supabase na haitaweza kurejeshwa.')
    if (!confirmed) return
    const key = item.source + ':' + item.id
    setBusyId(key)
    setError('')
    try {
      await teacherApi.deleteReadNotification(token, item.id, item.source)
      await refresh()
    } catch (e) {
      setError(e.message || 'Imeshindikana kufuta taarifa.')
    } finally {
      setBusyId('')
    }
  }

  async function deleteAllRead() {
    if (!readCount || busyId) return
    const confirmed = window.confirm(`Una uhakika unataka kufuta taarifa zote ${readCount} ulizokwisha soma? Taarifa hizi zitafutwa moja kwa moja Supabase na haitawezekana kuzirejesha. Zisizosomwa hazitaguswa.`)
    if (!confirmed) return
    setBusyId('bulk-delete')
    setError('')
    try {
      await teacherApi.deleteAllReadNotifications(token)
      await refresh()
      setFilter('all')
    } catch (e) {
      setError(e.message || 'Imeshindikana kufuta taarifa zote zilizosomwa.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <main className="teacher-inbox-page">
      <header className="inbox-masthead">
        <div className="inbox-masthead-copy">
          <span className="inbox-overline"><i /> {teacher?.school?.name || teacher?.school_name || 'ShuleHub'} · COMMUNICATION HUB</span>
          <h1>Kituo cha <em>taarifa</em></h1>
          <p>Ujumbe muhimu kutoka uongozi wa shule, sehemu moja na kwa mpangilio.</p>
        </div>
        <div className="inbox-masthead-bubble" aria-hidden="true"><span>✉</span><i>{unread}</i></div>
      </header>

      {error && <div className="inbox-alert" role="alert">{error}</div>}

      <section className="inbox-overview">
        <div className="inbox-overview-title"><span className="inbox-label">MUHTASARI WA INBOX</span><strong>{notifications.length.toString().padStart(2, '0')} <small>jumla ya taarifa</small></strong></div>
        <div className="inbox-overview-stats">
          <div className="inbox-stat inbox-stat-new"><span className="inbox-stat-mark">●</span><strong>{unread}</strong><small>Mpya</small></div>
          <div className="inbox-stat inbox-stat-read"><span className="inbox-stat-mark">✓</span><strong>{readCount}</strong><small>Zimesomwa</small></div>
          <div className="inbox-stat inbox-stat-all"><span className="inbox-stat-mark">▤</span><strong>{notifications.length}</strong><small>Zote</small></div>
        </div>
      </section>

      <section className="inbox-board">
        <div className="inbox-board-heading">
          <div><span className="inbox-label">MESSAGE DESK</span><h2>Sanduku lako la ujumbe</h2><p>Fungua taarifa kwa kuisoma, au futa taarifa ambayo tayari umesoma.</p></div>
          <span className="inbox-live-mark"><i /> INBOX</span>
        </div>
        <div className="inbox-controls">
          <div className="inbox-filter-tabs" role="group" aria-label="Chuja taarifa">
            {filters.map(item => <button key={item.id} type="button" className={filter === item.id ? 'selected' : ''} onClick={() => setFilter(item.id)} aria-pressed={filter === item.id}>{item.label}<span>{item.id === 'all' ? notifications.length : item.id === 'unread' ? unread : readCount}</span></button>)}
          </div>
          <div className="inbox-controls-actions">
            <span className="inbox-result-count">{visible.length} taarifa</span>
            {readCount > 0 && <button type="button" className="inbox-delete-all-action" disabled={Boolean(busyId)} onClick={deleteAllRead}>{busyId === 'bulk-delete' ? 'Inafuta zote…' : `Futa zote zilizosomwa · ${readCount}`}</button>}
          </div>
        </div>

        {!visible.length ? (
          <div className="inbox-empty"><span>✉</span><strong>{notifications.length ? 'Hakuna taarifa hapa' : 'Sanduku lako bado liko tupu'}</strong><p>{notifications.length ? 'Badili kichujio ili kuona taarifa nyingine.' : 'Taarifa mpya kutoka uongozi wa shule zitaonekana hapa.'}</p></div>
        ) : (
          <div className="inbox-message-list">
            {visible.map((item, index) => {
              const isRead = Boolean(item.read_at)
              const key = item.source + ':' + item.id
              const busy = busyId === key
              return (
                <article key={key} className={`inbox-message ${isRead ? 'is-read' : 'is-new'}`}>
                  <div className="inbox-message-rail"><span>{String(index + 1).padStart(2, '0')}</span><i /></div>
                  <div className="inbox-message-main">
                    <div className="inbox-message-top">
                      <span className={`inbox-message-state ${isRead ? 'read' : 'new'}`}><i />{isRead ? 'IMESOMEWA' : 'TAARIFA MPYA'}</span>
                      <time dateTime={item.created_at || undefined}>{formatDate(item.created_at)}</time>
                    </div>
                    <h3>{item.title || 'Taarifa ya shule'}</h3>
                    <p>{item.message || 'Hakuna maelezo ya ziada yaliyotolewa.'}</p>
                    <div className="inbox-message-actions">
                      {!isRead && <button type="button" className="inbox-read-action" disabled={busy} onClick={() => markRead(item)}>{busy ? 'Inasasisha…' : 'Weka kuwa imesomwa'} <span>→</span></button>}
                      {isRead && <button type="button" className="inbox-delete-action" disabled={busy} onClick={() => deleteRead(item)}>{busy ? 'Inafuta…' : 'Futa taarifa'} <span>⌫</span></button>}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
      <footer className="inbox-footnote"><span>i</span><p>Taarifa iliyosomwa ikifutwa, rekodi yake hufutwa moja kwa moja kwenye Supabase. Taarifa ambazo hazijasomwa zinalindwa dhidi ya kufutwa.</p></footer>
    </main>
  )
}
