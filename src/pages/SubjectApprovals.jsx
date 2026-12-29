import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { teacherApi } from '../services/teacherApi.js'

const dateLabel = value => value ? new Date(value).toLocaleString('sw-TZ', { dateStyle: 'medium', timeStyle: 'short' }) : '—'

export default function SubjectApprovals() {
  const { token, teacher } = useOutletContext()
  const [data, setData] = useState({ pending: [], history: [], counts: { pending: 0, approved: 0, rejected: 0 } })
  const [tab, setTab] = useState('pending')
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true); setError('')
    try { setData(await teacherApi.listSubjectApprovals(token)) }
    catch (e) { setError(e.message || 'Imeshindikana kupakia maombi ya uhakiki.') }
    finally { setLoading(false) }
  }, [token])

  useEffect(() => { void refresh() }, [refresh])

  async function review(item, status) {
    const action = status === 'approved' ? 'kuidhinisha' : 'kukataa'
    if (!window.confirm('Unathibitisha ' + action + ' uchaguzi wa ' + item.subject.name + ' kwa ' + item.student.full_name + '?')) return
    let note = ''
    if (status === 'rejected') {
      note = window.prompt('Andika sababu ya kukataa (inahitajika):', '') || ''
      if (!note.trim()) { setError('Sababu ya kukataa inahitajika.'); return }
    }
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await teacherApi.reviewStudentSubject(token, item.id, status, note)
      setNotice(status === 'approved' ? 'Uchaguzi wa somo umeidhinishwa.' : 'Uchaguzi wa somo umekataliwa.')
      await refresh()
    } catch (e) { setError(e.message || 'Imeshindikana kuhifadhi uamuzi.') }
    finally { setBusyId('') }
  }

  const source = tab === 'pending' ? data.pending : data.history
  const visible = source.filter(item => {
    const haystack = [item.student?.full_name, item.student?.student_number, item.subject?.name, item.form, item.academic_year, item.reviewer_name].join(' ').toLowerCase()
    return haystack.includes(filter.toLowerCase())
  })

  return <div className="space-y-5">
    <div className="welcome">
      <h1 className="page-title">Uhakiki wa Masomo ya Kuchagua</h1>
      <p className="muted" style={{textAlign:'left'}}>Kagua na uidhinishe wanafunzi waliochagua masomo unayofundisha na vidato ulivyopangiwa.</p>
      <p className="muted" style={{textAlign:'left',fontSize:'12px'}}>Mwalimu: {teacher?.full_name || '—'} · Masomo: {teacher?.subject || '—'}</p>
    </div>

    {error && <p className="alert error">{error}</p>}
    {notice && <p className="alert success">{notice}</p>}

    <div className="stats-grid">
      <div className="stat-card"><div className="stat-title">Yanayosubiri</div><div className="stat-value">{data.counts.pending}</div></div>
      <div className="stat-card"><div className="stat-title">Yameidhinishwa</div><div className="stat-value">{data.counts.approved}</div></div>
      <div className="stat-card"><div className="stat-title">Yamekataliwa</div><div className="stat-value">{data.counts.rejected}</div></div>
    </div>

    <section className="panel">
      <div className="panel-heading">
        <div><h2>Maombi ya Masomo</h2><p className="muted" style={{textAlign:'left'}}>Unaona tu masomo na vidato ulivyopangiwa.</p></div>
        <button className="secondary small" onClick={refresh} disabled={loading}>↻ Sasisha</button>
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        <button className={tab==='pending'?'':'secondary'} onClick={()=>setTab('pending')}>Yanayosubiri ({data.pending.length})</button>
        <button className={tab==='history'?'':'secondary'} onClick={()=>setTab('history')}>Historia ({data.history.length})</button>
      </div>
      <input className="w-full rounded-lg border p-3 mb-4" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Tafuta mwanafunzi, namba, somo au kidato…"/>
      {loading ? <div className="empty">Inapakia taarifa…</div> : visible.length===0 ? <div className="empty">{tab==='pending'?'Hakuna uchaguzi wa masomo unaosubiri uhakiki.':'Hakuna historia ya uhakiki iliyopatikana.'}</div> : (
        <div className="space-y-3">
          {visible.map(item=><article key={item.id} className="rounded-xl border p-4" style={{borderColor:'var(--border)',background:'var(--surface)'}}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <strong>{item.student?.full_name || 'Mwanafunzi'}</strong>
                <p className="muted text-sm">{item.student?.student_number || '—'} · {item.student?.sex==='F'?'Msichana':item.student?.sex==='M'?'Mvulana':'Jinsia haijatajwa'}</p>
              </div>
              <span className="count">{item.new_status ? (item.new_status==='approved'?'Imeidhinishwa':'Imekataliwa') : 'Inasubiri'}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3 text-sm">
              <div><small className="muted">Somo</small><div className="font-semibold">{item.subject?.name || '—'}</div></div>
              <div><small className="muted">Kidato</small><div className="font-semibold">{item.form || '—'}</div></div>
              <div><small className="muted">Mwaka wa masomo</small><div>{item.academic_year}</div></div>
              <div><small className="muted">{item.new_status?'Tarehe ya uamuzi':'Tarehe ya kupakia'}</small><div>{dateLabel(item.reviewed_at || item.created_at)}</div></div>
            </div>
            {item.note && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Maelezo: {item.note}</p>}
            {item.reviewer_name && <p className="mt-2 text-xs muted">Aliyehakiki: {item.reviewer_name}</p>}
            {tab==='pending' && <div className="flex flex-wrap gap-2 mt-4">
              <button disabled={busyId===item.id} onClick={()=>review(item,'approved')}>{busyId===item.id?'Inahifadhi…':'✓ Idhinisha'}</button>
              <button className="secondary" disabled={busyId===item.id} onClick={()=>review(item,'rejected')}>✕ Kataa</button>
            </div>}
          </article>)}
        </div>
      )}
    </section>
  </div>
}
