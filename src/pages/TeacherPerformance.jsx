import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { teacherApi } from '../services/teacherApi.js'
import './TeacherInsights.css'

const filters = [
  { id: 'all', label: 'Yote' },
  { id: 'completed', label: 'Imekamilika' },
  { id: 'progress', label: 'Inaendelea' },
  { id: 'late', label: 'Imechelewa' },
]

function ProgressDial({ value }) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <div className="insight-dial" style={{ '--dial-value': safe + '%' }} role="img" aria-label={`Ukamilishaji wa kazi ${safe}%`}>
      <div className="insight-dial-inner">
        <strong>{safe}<small>%</small></strong>
        <span>Ukamilishaji</span>
      </div>
    </div>
  )
}

function Metric({ icon, label, value, detail, tone }) {
  return (
    <article className={`insight-metric insight-metric-${tone}`}>
      <div className="insight-metric-head"><span className="insight-metric-icon" aria-hidden="true">{icon}</span><span>{label}</span></div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  )
}

export default function TeacherPerformance() {
  const { token } = useOutletContext()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const result = await teacherApi.performance(token)
        if (active) setData(result)
      } catch (e) {
        if (active) setError(e.message || 'Imeshindikana kupakia tathmini.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [token])

  const metrics = data?.metrics || {}
  const tasks = Array.isArray(data?.tasks) ? data.tasks : []
  const visibleTasks = useMemo(() => tasks.filter(task => {
    if (filter === 'completed') return task.status === 'completed'
    if (filter === 'late') return Boolean(task.late) && task.status !== 'completed'
    if (filter === 'progress') return task.status !== 'completed' && !task.late
    return true
  }), [tasks, filter])
  const completion = Math.max(0, Math.min(100, Number(metrics.completionRate) || 0))
  const marksCompletion = Math.max(0, Math.min(100, Number(metrics.marksCompletionRate) || 0))
  const completed = Number(metrics.completed) || 0
  const pending = Number(metrics.pending) || 0
  const late = Number(metrics.late) || 0

  return (
    <main className="teacher-insights-page">
      <header className="insight-masthead">
        <div className="insight-masthead-copy">
          <span className="insight-overline"><i /> MWISHO WA SHAMBA · TEACHER ANALYTICS</span>
          <h1>Utendaji <em>wangu</em></h1>
          <p>Muonekano wa wazi wa majukumu, maendeleo na uwasilishaji wa matokeo yako.</p>
        </div>
        <div className="insight-masthead-art" aria-hidden="true">
          <span className="insight-art-orbit orbit-one" /><span className="insight-art-orbit orbit-two" />
          <span className="insight-art-core">↗</span>
          <small>MWISECO<br />INSIGHTS</small>
        </div>
      </header>

      {error && <div className="insight-alert" role="alert">{error}</div>}

      {loading ? (
        <div className="insight-loading"><span /> Inakusanya takwimu zako…</div>
      ) : (
        <>
          <section className="insight-feature">
            <div className="insight-feature-copy">
              <span className="insight-label">MUHTASARI WA JUMLA</span>
              <h2>Unaendelea vizuri.</h2>
              <p>Huu ni mwonekano wa majukumu uliyopewa na hatua ya utekelezaji wake.</p>
              <div className="insight-feature-foot">
                <div><strong>{Number(metrics.tasks) || 0}</strong><span>Majukumu yote</span></div>
                <div><strong>{completed}</strong><span>Yamekamilika</span></div>
                <div><strong>{pending}</strong><span>Bado yanaendelea</span></div>
              </div>
            </div>
            <ProgressDial value={completion} />
          </section>

          <section className="insight-metrics" aria-label="Vipimo vya utendaji">
            <Metric icon="✓" label="Yaliyokamilika" value={completed} detail="Majukumu yaliyofungwa" tone="mint" />
            <Metric icon="◷" label="Yanayosubiri" value={pending} detail="Yanahitaji ufuatiliaji" tone="sky" />
            <Metric icon="!" label="Yaliyochelewa" value={late} detail="Yaliyopita muda wake" tone="amber" />
            <Metric icon="▤" label="Uingizaji wa alama" value={marksCompletion + '%'} detail="Ukamilishaji wa alama" tone="violet" />
          </section>

          <section className="insight-workspace">
            <div className="insight-workspace-head">
              <div><span className="insight-label">UFUATILIAJI WA KAZI</span><h2>Safari ya majukumu</h2><p>Fuatilia kila jukumu na hali yake ya sasa.</p></div>
              <div className="insight-total"><strong>{tasks.length.toString().padStart(2, '0')}</strong><span>REKODI</span></div>
            </div>

            <div className="insight-toolbar">
              <div className="insight-tabs" role="group" aria-label="Chuja majukumu">
                {filters.map(item => <button key={item.id} type="button" className={filter === item.id ? 'selected' : ''} onClick={() => setFilter(item.id)} aria-pressed={filter === item.id}>{item.label}</button>)}
              </div>
              <span className="insight-visible-count">{visibleTasks.length} zinaonekana</span>
            </div>

            {!visibleTasks.length ? (
              <div className="insight-empty"><span>◎</span><strong>{tasks.length ? 'Hakuna jukumu kwenye kichujio hiki' : 'Bado hakuna rekodi za majukumu'}</strong><p>{tasks.length ? 'Jaribu kuchagua hali nyingine.' : 'Majukumu utakayopokea yataonekana hapa.'}</p></div>
            ) : (
              <div className="insight-task-grid">
                {visibleTasks.map((task, index) => {
                  const percent = Math.max(0, Math.min(100, Number(task.percent) || 0))
                  const isDone = task.status === 'completed'
                  const isLate = Boolean(task.late) && !isDone
                  const status = isDone ? 'Imekamilika' : isLate ? 'Imechelewa' : 'Inaendelea'
                  return (
                    <article className="insight-task-card" key={task.requestSubjectId || index}>
                      <div className="insight-task-top">
                        <span className="insight-task-index">{String(index + 1).padStart(2, '0')}</span>
                        <span className={`insight-task-status ${isDone ? 'done' : isLate ? 'late' : 'active'}`}><i />{status}</span>
                      </div>
                      <h3>{task.subject || 'Somo'} <span>/</span> {task.title || 'Jukumu'}</h3>
                      <p className="insight-task-meta">{[task.examType, task.form, task.year].filter(Boolean).join(' · ')}</p>
                      <div className="insight-task-progress">
                        <div><span>Maendeleo ya uingizaji</span><strong>{percent}%</strong></div>
                        <div className="insight-task-track"><span style={{ width: percent + '%' }} /></div>
                        <small>{Number(task.entered) || 0} kati ya {Number(task.total) || 0} wanafunzi</small>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          <footer className="insight-disclaimer"><span>i</span><p>Takwimu hizi hupima ukamilishaji wa majukumu na uwasilishaji wa alama. Hazitumii ufaulu wa wanafunzi pekee kuhukumu ubora wa mwalimu.</p></footer>
        </>
      )}
    </main>
  )
}
