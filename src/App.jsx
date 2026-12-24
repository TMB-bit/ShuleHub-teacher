import React, { useEffect, useMemo, useState } from 'react';
import { createStaffClient, staffAuthCall, STAFF_TOKEN_KEY, makeStaffSession, makeStaffMembership } from './staffClient.js';
import './style.css';
import './styles/variables.css';
import './styles/typography.css';
import './styles/main.css';
import './styles/responsive.css';
import './styles/dashboard.css';
import './styles/marks.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
const sb = url && key ? createStaffClient(url, key) : null;

function Login({ onLogin }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  async function login(event) {
    event.preventDefault();
    setBusy(true); setError('');
    try { await onLogin(password); }
    catch (e) { setError(e instanceof Error ? e.message : 'Imeshindikana kuingia.'); }
    finally { setBusy(false); }
  }
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand">Shule<span>Hub</span></div>
        <p className="eyebrow">TEACHER PORTAL</p>
        <h1>Ingia kufanya kazi ya ufundishaji</h1>
        <p className="muted">Tumia password uliyopewa na mmiliki wa shule.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <form onSubmit={login}>
          <label>Password<input type="password" autoComplete="current-password" minLength={10} maxLength={64} required value={password} onChange={(event) => setPassword(event.target.value.slice(0,64))} placeholder="Ingiza password yako"/></label>
          <button className="btn" type="submit" disabled={busy || password.length < 10}>{busy ? 'Inathibitisha…' : 'Ingia'}</button>
        </form>
      </section>
    </main>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [memberships, setMemberships] = useState([]);
  const [activeMembership, setActiveMembership] = useState('');
  const [assignments, setAssignments] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [exams, setExams] = useState([]);
  const [students, setStudents] = useState([]);
  const [results, setResults] = useState([]);
  const [markForm, setMarkForm] = useState({ exam_id: '', student_id: '', subject_id: '', marks: '', grade: '', remarks: '' });
  const [saving, setSaving] = useState(false);

  function applyStaff(staff) {
    const sessionData = makeStaffSession(staff);
    const membershipData = makeStaffMembership(staff);
    setSession(sessionData);
    setMemberships([membershipData]);
    setActiveMembership(membershipData.id);
    setBusy(false); setError('');
  }

  useEffect(() => {
    if (!sb) { setBusy(false); return; }
    let active = true;
    const token = sessionStorage.getItem(STAFF_TOKEN_KEY);
    if (!token) { setBusy(false); return; }
    staffAuthCall(sb, 'session', { portal_role: 'teacher' }, token)
      .then((data) => { if (active) applyStaff(data.staff); })
      .catch(() => { sessionStorage.removeItem(STAFF_TOKEN_KEY); if (active) { setSession(null); setMemberships([]); setActiveMembership(''); setBusy(false); } });
    return () => { active = false; };
  }, []);

  const membership = memberships.find((item) => item.id === activeMembership);

  useEffect(() => {
    if (!membership || !session || !sb) return;
    let active = true;
    async function loadAssignmentData() {
      setBusy(true);
      setError('');
      const teacherResult = await sb
        .from('teachers')
        .select('id,first_name,last_name,email,status')
        .eq('school_id', membership.school_id)
        .eq('branch_id', membership.branch_id)
        .eq('id', session.user.user_metadata.teacher_id)
        .maybeSingle();
      if (teacherResult.error) throw teacherResult.error;

      if (!teacherResult.data) {
        setAssignments([]);
        setTimetable([]);
        setExams([]);
        setStudents([]);
        setResults([]);
        setBusy(false);
        return;
      }

      const teacherId = teacherResult.data.id;
      const [assignmentResult, timetableResult, examResult, studentResult, resultResult] = await Promise.all([
        sb.from('teacher_subjects')
          .select('id,branch_id,class_id,subject_id,classes(id,name,level),subjects(id,name,code,level)')
          .eq('school_id', membership.school_id)
          .eq('branch_id', membership.branch_id)
          .eq('teacher_id', teacherId),
        sb.from('timetable_entries')
          .select('id,day_of_week,starts_at,ends_at,room,class_id,subject_id,classes(id,name),subjects(id,name)')
          .eq('school_id', membership.school_id)
          .eq('branch_id', membership.branch_id)
          .eq('teacher_id', teacherId),
        sb.from('exams')
          .select('id,name,level,term_name')
          .eq('school_id', membership.school_id)
          .eq('branch_id', membership.branch_id)
          .order('starts_on', { ascending: false }),
        sb.from('student_enrollments')
          .select('student_id,class_id,students(id,student_number,first_name,middle_name,last_name,status)')
          .eq('school_id', membership.school_id)
          .eq('branch_id', membership.branch_id)
          .eq('status', 'active')
          .order('enrolled_at'),
        sb.from('exam_results')
          .select('id,exam_id,student_id,subject_id,marks,grade,remarks')
          .eq('school_id', membership.school_id)
          .eq('branch_id', membership.branch_id)
          .eq('entered_by_staff_id', session.user.id)
          .order('created_at', { ascending: false })
          .limit(100),
      ]);
      const failed = [assignmentResult, timetableResult, examResult, studentResult, resultResult].find((item) => item.error);
      if (failed) throw failed.error;
      if (!active) return;
      setAssignments(assignmentResult.data || []);
      setTimetable(timetableResult.data || []);
      setExams(examResult.data || []);
      setStudents((studentResult.data || []).map((row) => ({ ...(row.students || {}), class_id: row.class_id })).filter((student) => student.id));
      setResults(resultResult.data || []);
      setBusy(false);
    }
    loadAssignmentData().catch((e) => {
      if (!active) return;
      setError(e.message || 'Imeshindikana kupakia majukumu ya ufundishaji.');
      setBusy(false);
    });
    return () => { active = false; };
  }, [membership?.id, session?.user?.id]);

  const assignmentOptions = useMemo(() => {
    return assignments.map((item) => ({
      classId: item.class_id,
      className: item.classes?.name || 'Darasa',
      subjectId: item.subject_id,
      subjectName: item.subjects?.name || 'Somo',
    }));
  }, [assignments]);

  async function submitMarks(event) {
    event.preventDefault();
    if (!membership) return;
    setSaving(true);
    setError('');
    const marks = Number(markForm.marks);
    if (!markForm.exam_id || !markForm.student_id || !markForm.subject_id) {
      setError('Chagua mtihani, mwanafunzi na somo.');
      setSaving(false);
      return;
    }
    if (!Number.isFinite(marks) || marks < 0 || marks > 100) {
      setError('Alama lazima iwe kati ya 0 na 100.');
      setSaving(false);
      return;
    }
    const grade = markForm.grade || (marks >= 75 ? 'A' : marks >= 65 ? 'B' : marks >= 50 ? 'C' : marks >= 35 ? 'D' : 'F');
    const result = await sb.from('exam_results').upsert({
      school_id: membership.school_id,
      branch_id: membership.branch_id,
      exam_id: markForm.exam_id,
      student_id: markForm.student_id,
      subject_id: markForm.subject_id,
      marks,
      grade,
      remarks: markForm.remarks || null,
      entered_by: session.user.id,
    }, { onConflict: 'exam_id,student_id,subject_id' }).select('*').limit(1);
    if (result.error) setError(result.error.message);
    else {
      setMarkForm({ exam_id: '', student_id: '', subject_id: '', marks: '', grade: '', remarks: '' });
      setResults((current) => [result.data[0], ...current]);
    }
    setSaving(false);
  }

  async function login(password) {
    const data = await staffAuthCall(sb, 'login', { password, portal_role: 'teacher' });
    sessionStorage.setItem(STAFF_TOKEN_KEY, data.token);
    applyStaff(data.staff);
  }
  async function logout() {
    const token = sessionStorage.getItem(STAFF_TOKEN_KEY);
    try { if (token) await staffAuthCall(sb, 'logout', {}, token); } catch {}
    sessionStorage.removeItem(STAFF_TOKEN_KEY);
    setSession(null); setMemberships([]); setActiveMembership(''); setAssignments([]); setTimetable([]); setExams([]); setStudents([]); setResults([]);
  }

  if (!sb) return <main className="auth-shell"><section className="auth-card"><div className="brand">Shule<span>Hub</span></div><h1>Mipangilio haijakamilika</h1><p className="muted">Weka VITE_SUPABASE_URL na VITE_SUPABASE_PUBLISHABLE_KEY.</p></section></main>;
  if (!session) return <Login onLogin={login}/>;
  if (busy) return <main className="loading-shell">Inapakia majukumu yako…</main>;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div><div className="brand">Shule<span>Hub</span></div><small>Teacher Portal</small></div>
        {memberships.length > 1 && (
          <select aria-label="Chagua shule" value={activeMembership} onChange={(event) => setActiveMembership(event.target.value)}>
            {memberships.map((item) => <option key={item.id} value={item.id}>{item.schools?.name} · {item.branches?.name || 'Tawi kuu'}</option>)}
          </select>
        )}
        <button className="btn light" onClick={logout}>Toka</button>
      </header>
      <main className="dashboard sh-teacher-dashboard">
        <section className="hero">
          <p className="eyebrow">DASHIBODI YA MWALIMU</p>
          <h1>{membership?.schools?.name || 'Shule'}</h1>
          <p>{membership?.branches?.name || 'Tawi kuu'} · Majukumu ya ufundishaji yaliyoidhinishwa</p>
        </section>
        {error && <p className="error" role="alert">{error}</p>}
        <section className="section">
          <div className="section-heading"><div><h2>Madarasa na masomo</h2><p>Majukumu yako pekee</p></div><span className="count">{assignments.length}</span></div>
          {assignments.length === 0 ? <div className="panel empty">Hujapewa darasa au somo kwa shule hii.</div> :
            <div className="assignment-grid">{assignmentOptions.map((item) => (
              <article className="assignment-card" key={`${item.classId}-${item.subjectId}`}><small>DARASA</small><h3>{item.className}</h3><p>{item.subjectName}</p></article>
            ))}</div>}
        </section>
        <section className="section">
          <div className="section-heading"><div><h2>Ratiba ya ufundishaji</h2><p>Vipindi vilivyopangiwa kwako</p></div></div>
          {timetable.length === 0 ? <div className="panel empty">Hakuna vipindi vya ratiba vilivyopangiwa bado.</div> :
            <div className="table-wrap"><table><thead><tr><th>Siku</th><th>Muda</th><th>Darasa</th><th>Somo</th><th>Chumba</th></tr></thead><tbody>{timetable.map((item) => <tr key={item.id}><td>{item.day_of_week}</td><td>{item.starts_at}–{item.ends_at}</td><td>{item.classes?.name || '—'}</td><td>{item.subjects?.name || '—'}</td><td>{item.room || '—'}</td></tr>)}</tbody></table></div>}
        </section>
        <section className="section">
          <div className="section-heading"><div><h2>Ingiza alama</h2><p>Alama zinapakiwa kwenye rekodi rasmi ya shule</p></div></div>
          {assignmentOptions.length === 0 ? <div className="panel empty">Chagua jukumu lililoidhinishwa kabla ya kuingiza alama.</div> :
            <form className="marks-form sh-teacher-marks-form" onSubmit={submitMarks}>
              <label>Mtihani<select required value={markForm.exam_id} onChange={(event) => setMarkForm((v) => ({ ...v, exam_id: event.target.value }))}><option value="">Chagua mtihani</option>{exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.name} · {exam.term_name || ''}</option>)}</select></label>
              <label>Somo<select required value={markForm.subject_id} onChange={(event) => setMarkForm((v) => ({ ...v, subject_id: event.target.value }))}><option value="">Chagua somo</option>{assignmentOptions.map((item) => <option key={item.subjectId} value={item.subjectId}>{item.subjectName} — {item.className}</option>)}</select></label>
              <label>Mwanafunzi<select required value={markForm.student_id} onChange={(event) => setMarkForm((v) => ({ ...v, student_id: event.target.value }))}><option value="">Chagua mwanafunzi</option>{students.map((student) => <option key={student.id} value={student.id}>{[student.first_name, student.middle_name, student.last_name].filter(Boolean).join(' ')} — {student.student_number}</option>)}</select></label>
              <label>Alama<input required type="number" min="0" max="100" step="0.01" value={markForm.marks} onChange={(event) => setMarkForm((v) => ({ ...v, marks: event.target.value }))}/></label>
              <label>Daraja<select value={markForm.grade} onChange={(event) => setMarkForm((v) => ({ ...v, grade: event.target.value }))}><option value="">Iwekwe moja kwa moja</option>{['A','B','C','D','F'].map((grade) => <option key={grade} value={grade}>{grade}</option>)}</select></label>
              <label className="wide">Maoni<textarea rows="3" value={markForm.remarks} onChange={(event) => setMarkForm((v) => ({ ...v, remarks: event.target.value }))}/></label>
              <button className="btn wide" type="submit" disabled={saving}>{saving ? 'Inahifadhi…' : 'Hifadhi matokeo'}</button>
            </form>}
        </section>
        <section className="section">
          <div className="section-heading"><div><h2>Matokeo uliyoingiza</h2><p>Kifuatiliaji cha marekebisho</p></div><span className="count">{results.length}</span></div>
          {results.length === 0 ? <div className="panel empty">Bado hujaingiza matokeo.</div> : <div className="table-wrap"><table><thead><tr><th>Mtihani</th><th>Mwanafunzi</th><th>Somo</th><th>Alama</th><th>Daraja</th></tr></thead><tbody>{results.map((item) => <tr key={item.id}><td>{item.exam_id}</td><td>{item.student_id}</td><td>{item.subject_id}</td><td>{item.marks}</td><td>{item.grade || '—'}</td></tr>)}</tbody></table></div>}
        </section>
      </main>
    </div>
  );
}
