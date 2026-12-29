import { useCallback, useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { teacherApi } from '../services/teacherApi.js'

export default function SubjectRoster() {
  const { token, teacher } = useOutletContext()
  const [data, setData] = useState({ subjects: [], available_students: [], forms: [] })
  const [subjectId, setSubjectId] = useState('')
  const [formFilter, setFormFilter] = useState('')
  const [filter, setFilter] = useState('')
  const [candidateId, setCandidateId] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [confirmRemoveId, setConfirmRemoveId] = useState('')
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

  const candidates = useMemo(() => (data.available_students || []).filter(student =>
    student.form === formFilter &&
    !(subject?.students || []).some(enrolled => enrolled.id === student.id) &&
    [student.student_number, student.full_name, student.form].join(' ').toLowerCase().includes(filter.toLowerCase().trim())
  ), [data.available_students, subject, formFilter, filter])

  async function addStudent() {
    if (!subject || subject.required || !candidateId) return
    setBusy(true); setError(''); setNotice('')
    try {
      const added = data.available_students.find(s => s.id === candidateId)
      await teacherApi.addSubjectStudent(token, subject.id, candidateId)
      setNotice((added?.full_name || 'Mwanafunzi') + ' ameongezwa kwenye ' + subject.name + '.')
      setCandidateId('')
      setConfirmRemoveId('')
      await refresh()
    } catch (e) {
      setError(e.message || 'Imeshindikana kuongeza mwanafunzi.')
    } finally {
      setBusy(false)
    }
  }

  async function removeStudent(student) {
    if (!subject || subject.required) return
    if (confirmRemoveId !== student.id) {
      setConfirmRemoveId(student.id)
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      await teacherApi.removeSubjectStudent(token, subject.id, student.id)
      setNotice(student.full_name + ' ameondolewa kwenye ' + subject.name + '. Rekodi ya mwanafunzi shuleni haijafutwa.')
      setConfirmRemoveId('')
      await refresh()
    } catch (e) {
      setError(e.message || 'Imeshindikana kumuondoa mwanafunzi kwenye somo.')
    } finally {
      setBusy(false)
    }
  }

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
        <div><h2>Chagua wanafunzi</h2><p className="muted" style={{textAlign:'left'}}>Masomo na vidato vinavyoonekana ni vile ulivyopangiwa.</p></div>
        <button className="secondary small" onClick={refresh} disabled={loading || busy}>↻ Sasisha</button>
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
          {!subject.required ? <div className="rounded-xl border p-4 mb-4" style={{borderColor:'var(--border)',background:'var(--surface-hover)'}}>
            <h3 className="font-semibold mb-2">Ongeza mwanafunzi kwenye {subject.name} · {formFilter}</h3>
            <p className="muted text-sm mb-3">Chagua mwanafunzi aliyepo kwenye kanzidata ya shule na ambaye bado hayupo kwenye somo hili.</p>
            <div className="flex flex-wrap gap-2">
              <select className="flex-1 min-w-0 rounded-lg border p-3" value={candidateId} onChange={e=>setCandidateId(e.target.value)}>
                <option value="">Chagua mwanafunzi ({candidates.length} waliopo)</option>
                {candidates.map(student=><option key={student.id} value={student.id}>{student.student_number} · {student.full_name} · {student.form}</option>)}
              </select>
              <button onClick={addStudent} disabled={!candidateId || busy}>{busy?'Inahifadhi…':'Ongeza mwanafunzi'}</button>
            </div>
            {candidates.length===0 && <p className="muted text-xs mt-2">Hakuna mwanafunzi mwingine wa kuongeza kwa kichujio hiki.</p>}
          </div> : <p className="hint mb-3">Hili ni somo la lazima; wanafunzi wake huunganishwa kiotomatiki. Kuongeza au kuondoa wanafunzi hapa kumezimwa.</p>}
          {visible.length===0 ? <div className="empty">Hakuna mwanafunzi wa {formFilter} aliyepatikana kwenye somo hili.</div> : <div style={{overflowX:'auto'}}>
            <table style={{width:'100%',borderCollapse:'collapse',minWidth:subject.required?520:640}}>
              <thead><tr><th style={{textAlign:'left',padding:10}}>Na.</th><th style={{textAlign:'left',padding:10}}>Namba</th><th style={{textAlign:'left',padding:10}}>Jina la mwanafunzi</th><th style={{textAlign:'left',padding:10}}>Kidato</th><th style={{textAlign:'left',padding:10}}>Hali</th>{!subject.required&&<th style={{textAlign:'left',padding:10}}>Kitendo</th>}</tr></thead>
              <tbody>{visible.map((student,index)=><tr key={student.id} style={{borderTop:'1px solid var(--border)'}}>
                <td style={{padding:10}}>{index+1}</td><td style={{padding:10}}>{student.student_number}</td><td style={{padding:10}}>{student.full_name}</td><td style={{padding:10}}>{student.form}</td>
                <td style={{padding:10}}><span className="count">{student.approval_status==='approved'?'Imeidhinishwa':'Inasubiri uhakiki'}</span></td>
                {!subject.required&&<td style={{padding:10}}><button type="button" className="secondary small" disabled={busy} onClick={()=>removeStudent(student)}>{confirmRemoveId===student.id?'Thibitisha kuondoa':'Ondoa'}</button></td>}
              </tr>)}</tbody>
            </table>
          </div>}
          {confirmRemoveId && <p className="hint mt-2">Bonyeza tena “Thibitisha kuondoa” kuthibitisha. Hii inaondoa usajili wa somo tu; haifuti mwanafunzi kwenye kanzidata ya shule.</p>}
        </>}
      </>}
    </section>
  </div>
}
