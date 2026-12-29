import { useCallback, useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { teacherApi } from '../services/teacherApi.js'

export default function SubjectRoster() {
  const { token, teacher } = useOutletContext()
  const [data, setData] = useState({ subjects: [], available_students: [], forms: [] })
  const [subjectId, setSubjectId] = useState('')
  const [formFilter, setFormFilter] = useState('')
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await teacherApi.subjectRoster(token)
      setData(result)
      setSubjectId(current => result.subjects.some(s => s.id === current) ? current : (result.subjects[0]?.id || ''))
      setFormFilter(current => result.forms.includes(current) ? current : (result.forms[0] || ''))
    } catch (e) {
      setError(e.message || 'Imeshindikana kupakia wanafunzi wa masomo yako.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { void refresh() }, [refresh])

  const subject = data.subjects.find(item => item.id === subjectId) || data.subjects[0]
  const visible = useMemo(() => (subject?.students || []).filter(student => {
    const matchesForm = !formFilter || student.form === formFilter
    const search = [student.student_number, student.full_name, student.form].join(' ').toLowerCase()
    return matchesForm && search.includes(filter.toLowerCase().trim())
  }), [subject, formFilter, filter])

  return <div className="space-y-5">
    <div className="welcome">
      <h1 className="page-title">Wanafunzi wa Somo</h1>
      <p className="muted" style={{textAlign:'left'}}>Chagua kidato na somo ili kuona wanafunzi waliojisajili kwenye somo hilo.</p>
      <p className="muted" style={{textAlign:'left',fontSize:12}}>Mwalimu: {teacher?.full_name || '—'} · Masomo: {teacher?.subject || '—'}</p>
    </div>
    {error && <p className="alert error">{error}</p>}
    {notice && <p className="alert success">{notice}</p>}
    <section className="panel">
      <div className="panel-heading">
        <div><h2>Orodha ya wanafunzi</h2><p className="muted" style={{textAlign:'left'}}>Masomo na vidato vinavyoonekana ni vile ulivyopangiwa.</p></div>
        <button className="secondary small" onClick={refresh} disabled={loading}>↻ Sasisha</button>
      </div>
      {loading ? <div className="empty">Inapakia wanafunzi…</div> : !data.subjects.length ? <div className="empty">Hakuna somo lililopangwa kwenye akaunti yako.</div> : <>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
          <label className="block text-sm font-medium">Kidato
            <select className="w-full rounded-lg border p-3 mt-1" value={formFilter} onChange={e=>{setFormFilter(e.target.value);setCandidateId('');setConfirmRemoveId('')}}>
              {data.forms.map(form=><option key={form} value={form}>{form}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Somo
            <select className="w-full rounded-lg border p-3 mt-1" value={subject?.id || ''} onChange={e=>{setSubjectId(e.target.value);setCandidateId('');setConfirmRemoveId('')}}>
              {data.subjects.map(item=><option key={item.id} value={item.id}>{item.name}{item.required?' · Lazima':' · Hiari'}</option>)}
            </select>
          </label>
        </div>
        {subject && <>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div><strong>{subject.name}</strong><p className="muted text-sm">{visible.length} wanafunzi kwenye {formFilter} · {subject.required ? 'Somo la lazima' : 'Somo la kuchagua'}</p></div>
            <span className="count">{visible.length} wanafunzi</span>
          </div>
          <input className="w-full rounded-lg border p-3 mb-4" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Tafuta kwa jina au namba ya mwanafunzi…"/>
          <p className="hint mb-3">Orodha hii ni ya kusoma tu. Kuongeza au kuondoa mwanafunzi kwenye somo hufanywa na Secretary wa shule ili mgawo na usajili wa kila shule ubaki sahihi.</p>
          {visible.length===0 ? <div className="empty">Hakuna mwanafunzi wa {formFilter} aliyepatikana kwenye somo hili.</div> : <div style={{overflowX:'auto'}}>
            <table style={{width:'100%',borderCollapse:'collapse',minWidth:520}}>
              <thead><tr><th style={{textAlign:'left',padding:10}}>Na.</th><th style={{textAlign:'left',padding:10}}>Namba</th><th style={{textAlign:'left',padding:10}}>Jina la mwanafunzi</th><th style={{textAlign:'left',padding:10}}>Kidato</th><th style={{textAlign:'left',padding:10}}>Hali</th></tr></thead>
              <tbody>{visible.map((student,index)=><tr key={student.id} style={{borderTop:'1px solid var(--border)'}}>
                <td style={{padding:10}}>{index+1}</td><td style={{padding:10}}>{student.student_number}</td><td style={{padding:10}}>{student.full_name}</td><td style={{padding:10}}>{student.form}</td>
                <td style={{padding:10}}><span className="count">{student.approval_status==='approved'?'Imeidhinishwa':'Inasubiri uhakiki'}</span></td>

              </tr>)}</tbody>
            </table>
          </div>}

        </>}
      </>}
    </section>
  </div>
}
