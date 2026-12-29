import { useMemo } from 'react'
import { useOutletContext, Link } from 'react-router-dom'
import './Dashboard.css'

function initials(name) {
  return String(name || 'M').trim().split(/\s+/).filter(Boolean).slice(0,2).map(part => part[0]).join('').toUpperCase()
}

export default function Dashboard() {
  const { teacher, data, loading } = useOutletContext()
  const requests = data?.requests || []
  const activeRequests = useMemo(() => requests.filter(item => item.progress?.status !== 'completed'), [requests])
  const completedRequests = useMemo(() => requests.filter(item => item.progress?.status === 'completed'), [requests])
  const nextAction = activeRequests[0]
  const totalStudents = requests.reduce((sum, item) => sum + Number(item.progress?.students_total || 0), 0)
  const enteredStudents = requests.reduce((sum, item) => sum + Number(item.progress?.students_entered || 0), 0)
  const completion = totalStudents ? Math.min(100, Math.round(enteredStudents / totalStudents * 100)) : 0
  const today = new Intl.DateTimeFormat('sw-TZ', { weekday:'long', day:'numeric', month:'long', year:'numeric' }).format(new Date())
  const subjectCount = String(teacher?.subject || '').split(/[,;|]/).map(x => x.trim()).filter(Boolean).length
  const schoolName = teacher?.school_name || teacher?.school?.name || 'ShuleHub'

  if (!loading && data?.subscription_active === false) {
    return (
      <main className="pro-dashboard" style={{ minHeight: '70vh', display: 'grid', placeItems: 'center' }}>
        <section style={{ width: 'min(100%, 680px)', padding: 'clamp(24px, 5vw, 42px)', borderRadius: 24, border: '1px solid rgba(239,68,68,.28)', background: 'var(--card, #fff)', textAlign: 'center', boxShadow: '0 18px 55px rgba(15,23,42,.12)' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }} aria-hidden="true">🔒</div>
          <span style={{ color: '#dc2626', fontWeight: 800, letterSpacing: 1.5, fontSize: 12 }}>{schoolName} · TEACHER PORTAL</span>
          <h1 style={{ fontSize: 'clamp(26px, 5vw, 38px)', fontWeight: 900, margin: '10px 0', color: 'var(--text-primary, #0f172a)' }}>AKAUNTI YAKO IMEFUNGWA</h1>
          <p style={{ color: 'var(--text-secondary, #64748b)', lineHeight: 1.7, maxWidth: 520, margin: '0 auto 22px' }}>Muda wa usajili umeisha au bado hujalipia kifurushi. Unaweza kufungua dashibodi hii na ukurasa wa malipo pekee mpaka malipo yatakapothibitishwa.</p>
          <Link to="/malipo" className="pro-btn-light" style={{ display: 'inline-flex', justifyContent: 'center', background: '#2563eb', color: '#fff', padding: '13px 24px', borderRadius: 12, fontWeight: 800 }}>LIPIA SASA <span>→</span></Link>
          <p style={{ marginTop: 18, fontSize: 12, color: 'var(--text-secondary, #64748b)' }}>Akaunti itafunguliwa moja kwa moja baada ya uthibitisho salama wa malipo.</p>
        </section>
      </main>
    )
  }

  return (
    <main className="pro-dashboard">
      <header className="pro-dash-header">
        <div className="pro-dash-title"><span className="pro-eyebrow">{schoolName} · TEACHER PORTAL</span><h1>Kituo cha kazi</h1><p>Fuatilia majukumu yako na maendeleo ya kitaaluma kwa muhtasari mmoja.</p></div>
        <div className="pro-dash-user"><div className="pro-user-avatar">{initials(teacher?.full_name)}</div><div><strong>{teacher?.full_name || 'Mwalimu'}</strong><span>{teacher?.subject || 'Mwalimu'}</span></div></div>
      </header>

      <section className="pro-dash-banner">
        <div className="pro-banner-copy"><span className="pro-banner-tag"><i /> MUHTASARI WA AKAUNTI</span><h2>Majukumu yako.<br/><em>Udhibiti wako.</em></h2><p>Sehemu moja ya kusimamia kazi ulizopangiwa, kuangalia maendeleo na kuwasiliana na walimu wenzako.</p><div className="pro-banner-actions"><Link to="/maombi" className="pro-btn-light">Angalia kazi zangu <span>↗</span></Link><Link to="/chat" className="pro-btn-ghost">Fungua Teachers Chat</Link></div></div>
        <div className="pro-banner-side"><div className="pro-date-card"><span>TAREHE YA LEO</span><strong>{today}</strong></div><div className="pro-progress-orb" style={{'--progress':`${completion}%`}}><div><strong>{loading ? '—' : `${completion}%`}</strong><span>MAENDELEO</span></div></div><small className="pro-orb-caption">Ujazaji wa wanafunzi kwenye kazi zako</small></div>
        <div className="pro-banner-decoration" />
      </section>

      <section className="pro-stats-section"><div className="pro-section-heading"><div><span>TAKWIMU ZAKO</span><h2>Muhtasari wa utendaji</h2></div><small>Husasisishwa kulingana na taarifa za akaunti yako</small></div>
        <div className="pro-stats-grid">
          <article className="pro-stat-card"><div className="pro-stat-top"><span className="pro-stat-icon icon-blue">▤</span><span className="pro-stat-caption">JUMLA YA KAZI</span></div><strong>{loading ? '—' : requests.length}</strong><small>Maombi yote uliyopangiwa</small><div className="pro-stat-bottom"><span className="stat-dot blue-dot"/> Kazi zilizosajiliwa</div></article>
          <article className="pro-stat-card"><div className="pro-stat-top"><span className="pro-stat-icon icon-orange">◷</span><span className="pro-stat-caption">ZINAZOENDELEA</span></div><strong>{loading ? '—' : activeRequests.length}</strong><small>Kazi zinazosubiri kukamilika</small><div className="pro-stat-bottom"><span className="stat-dot orange-dot"/> Zinahitaji ufuatiliaji</div></article>
          <article className="pro-stat-card"><div className="pro-stat-top"><span className="pro-stat-icon icon-green">✓</span><span className="pro-stat-caption">ZILIZOKAMILIKA</span></div><strong>{loading ? '—' : completedRequests.length}</strong><small>Kazi zilizofungwa kikamilifu</small><div className="pro-stat-bottom"><span className="stat-dot green-dot"/> Zimekamilika</div></article>
          <article className="pro-stat-card"><div className="pro-stat-top"><span className="pro-stat-icon icon-purple">▦</span><span className="pro-stat-caption">MASOMO YAKO</span></div><strong>{loading ? '—' : subjectCount}</strong><small>Masomo yanayohusishwa nawe</small><div className="pro-stat-bottom"><span className="stat-dot purple-dot"/> Mgawanyo wa ufundishaji</div></article>
        </div>
      </section>

      <section className="pro-dash-content">
        <article className="pro-content-card pro-next-task"><div className="pro-card-heading"><div><span className="pro-eyebrow">KINACHOHITAJI UMakini</span><h2>Kazi ya kuendelea nayo</h2></div><span className="pro-heading-icon">↗</span></div>
          {loading ? <div className="pro-empty-state">Inapakia taarifa za kazi…</div> : nextAction ? <><div className="pro-task-chip">{nextAction.subject_name || 'Somo'}</div><h3>{nextAction.request?.title || 'Kuingiza matokeo'}</h3><p className="pro-task-description">Kidato cha {nextAction.request?.form || '—'} <span>•</span> {nextAction.progress?.students_entered ?? 0} kati ya {nextAction.progress?.students_total ?? '—'} wanafunzi</p><div className="pro-task-track"><span style={{width:`${nextAction.progress?.students_total ? Math.min(100, Math.round(Number(nextAction.progress.students_entered || 0) / Number(nextAction.progress.students_total) * 100)) : 0}%`}}/></div><div className="pro-task-track-meta"><span>Maendeleo ya kazi</span><strong>{nextAction.progress?.students_total ? Math.round(Number(nextAction.progress.students_entered || 0) / Number(nextAction.progress.students_total) * 100) : 0}%</strong></div>{nextAction.request?.due_at && <div className="pro-task-deadline"><span>MWISHO WA KUKAMILISHA</span><strong>{new Date(nextAction.request.due_at).toLocaleDateString('sw-TZ')}</strong></div>}<Link to="/maombi" className="pro-task-link">Fungua na uendelee <span>→</span></Link></> : <div className="pro-empty-state"><span className="pro-empty-check">✓</span><strong>Hakuna kazi inayosubiri</strong><p>Kazi mpya utakazopangiwa zitaonekana katika sehemu hii.</p></div>}
        </article>

        <article className="pro-content-card pro-recent"><div className="pro-card-heading"><div><span className="pro-eyebrow">REKODI ZA HIVI KARIBUNI</span><h2>Shughuli za kazi</h2></div><Link to="/maombi" className="pro-see-all">Ona zote ↗</Link></div>
          {loading ? <div className="pro-empty-state">Inapakia…</div> : requests.length === 0 ? <div className="pro-empty-state">Hakuna shughuli mpya kwa sasa.</div> : <div className="pro-activity-list">{requests.slice(0,5).map(item => <div className="pro-activity-row" key={item.id}><span className={`pro-activity-icon ${item.progress?.status === 'completed' ? 'is-done' : 'is-open'}`}>{item.progress?.status === 'completed' ? '✓' : '◷'}</span><div className="pro-activity-main"><strong>{item.subject_name || 'Somo'}</strong><span>{item.request?.title || 'Matokeo'} · Kidato cha {item.request?.form || '—'}</span></div><span className={`pro-activity-status ${item.progress?.status === 'completed' ? 'status-done' : 'status-open'}`}>{item.progress?.status === 'completed' ? 'Imekamilika' : 'Inaendelea'}</span></div>)}</div>}
        </article>
      </section>
      <footer className="pro-dash-footer"><span>SHULEHUB · {teacher?.school?.name || teacher?.school_name || 'Shule yako'}</span><span>TEACHER WORKSPACE</span></footer>
    </main>
  )
}
