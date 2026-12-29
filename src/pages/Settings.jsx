import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { teacherApi } from '../services/teacherApi.js'
import { useTheme } from '../context/ThemeContext.jsx'
import './Settings.css'

export default function Settings() {
  const { teacher, setTeacher, token, refresh } = useOutletContext()
  const { preference, activeTheme, setPreference } = useTheme()
  const [name, setName] = useState(teacher?.full_name || '')
  const [bio, setBio] = useState(teacher?.bio || '')
  const [image, setImage] = useState('')
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [catalog, setCatalog] = useState({ subjects: [], forms: [], selectedSubjectIds: [], selectedFormIds: [] })
  const [subjectToAdd, setSubjectToAdd] = useState('')
  const [loadingPreferences, setLoadingPreferences] = useState(true)
  const [savingPreferences, setSavingPreferences] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPin, setSavingPin] = useState(false)
  const [testingPush, setTestingPush] = useState(false)
  const [pushTestResult, setPushTestResult] = useState('')
  const [pushTestError, setPushTestError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let alive = true
    teacherApi.teachingPreferences(token).then(data => {
      if (alive) setCatalog(data)
    }).catch(e => {
      if (alive) setError(e.message)
    }).finally(() => {
      if (alive) setLoadingPreferences(false)
    })
    return () => { alive = false }
  }, [token])

  function chooseImage(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) { setError('Tumia picha ya JPG, PNG au WebP.'); return }
    if (file.size > 5 * 1024 * 1024) { setError('Picha isizidi MB 5.'); return }
    const reader = new FileReader()
    reader.onloadend = () => setImage(String(reader.result || ''))
    reader.readAsDataURL(file)
    setError('')
  }

  function addSubject() {
    if (!subjectToAdd || catalog.selectedSubjectIds.includes(subjectToAdd)) return
    setCatalog(old => ({ ...old, selectedSubjectIds: [...old.selectedSubjectIds, subjectToAdd] }))
    setSubjectToAdd('')
  }

  async function saveTeachingPreferences(event) {
    event.preventDefault(); setError(''); setNotice(''); setSavingPreferences(true)
    try {
      const result = await teacherApi.saveTeachingPreferences(token, catalog.selectedSubjectIds, catalog.selectedFormIds)
      setCatalog(old => ({ ...old, selectedSubjectIds: result.selectedSubjectIds, selectedFormIds: result.selectedFormIds }))
      setNotice('Mapendeleo ya masomo na vidato yamehifadhiwa. Mgawo rasmi wa Secretary haujabadilika.')
    } catch (e) { setError(e.message) } finally { setSavingPreferences(false) }
  }

  async function saveProfile(event) {
    event.preventDefault(); setError(''); setNotice(''); setSavingProfile(true)
    try {
      const result = await teacherApi.updateProfile(token, { full_name: name.trim(), bio: bio.trim() }, image || null)
      if (result?.teacher) setTeacher(result.teacher)
      setImage('')
      await refresh()
      setNotice('Wasifu umehifadhiwa kikamilifu.')
    } catch (e) { setError(e.message) } finally { setSavingProfile(false) }
  }

  async function testPushNotifications() {
    setTestingPush(true)
    setPushTestResult('')
    setPushTestError('')
    try {
      if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
        throw new Error('Kivinjari hiki hakitumii Push Notifications. Tumia Chrome au app iliyosakinishwa.')
      }
      if (Notification.permission !== 'granted') {
        throw new Error('Ruhusa ya Notifications haijatolewa. Washa ruhusa kupitia sehemu ya Arifa kwenye ukurasa wa Karibu kwanza.')
      }
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (!subscription) {
        throw new Error('Kifaa hiki hakijasajiliwa kupokea Push. Rudi ukurasa wa Karibu, kisha bonyeza Unganisha Notifications.')
      }
      const result = await teacherApi.pushTest(token)
      setPushTestResult(`Ombi la Push limekubaliwa: ${result.sent} limetumwa kati ya ${result.subscriptions} usajili wa kifaa. Angalia sehemu ya juu ya simu.`)
    } catch (e) {
      setPushTestError(e.message || 'Jaribio la Push limeshindwa. Jaribu tena.')
    } finally {
      setTestingPush(false)
    }
  }

  async function savePin(event) {
    event.preventDefault(); setError(''); setNotice('')
    if (!/^\d{4}$/.test(currentPin)) { setError('PIN ya sasa lazima iwe na tarakimu nne.'); return }
    if (!/^\d{4}$/.test(newPin)) { setError('PIN mpya lazima iwe na tarakimu nne.'); return }
    if (!/^\d{4}$/.test(confirmPin)) { setError('Thibitisha PIN mpya kwa tarakimu nne.'); return }
    if (newPin !== confirmPin) { setError('PIN mpya na uthibitisho wake havifanani.'); return }
    if (currentPin === newPin) { setError('PIN mpya lazima iwe tofauti na ya sasa.'); return }
    setSavingPin(true)
    try {
      await teacherApi.changePin(token, currentPin, newPin)
      setCurrentPin(''); setNewPin(''); setConfirmPin('')
      setNotice('PIN imebadilishwa kikamilifu. Tumia PIN mpya utakapoingia tena.')
    } catch (e) { setError(e.message) } finally { setSavingPin(false) }
  }

  return (
    <div className="settings-page">
      <header className="settings-hero">
        <div className="settings-hero-copy">
          <span className="settings-eyebrow">MWISECO TEACHERS / ACCOUNT CENTER</span>
          <h1>Mipangilio ya Akaunti</h1>
          <p>Dhibiti wasifu wako, mapendeleo ya ufundishaji, arifa na usalama sehemu moja.</p>
          <div className="settings-hero-meta"><span className="settings-live-dot" /> Akaunti ya mwalimu <b>{teacher?.full_name || 'Mwalimu'}</b></div>
        </div>
        <div className="settings-hero-art" aria-hidden="true">
          <div className="settings-orbit settings-orbit-one" />
          <div className="settings-orbit settings-orbit-two" />
          <div className="settings-hero-symbol">⚙</div>
          <span className="settings-art-chip settings-chip-a">PROFILE</span>
          <span className="settings-art-chip settings-chip-b">SECURE</span>
        </div>
      </header>

      {(error || notice) && <div className={`settings-feedback ${error ? 'is-error' : 'is-success'}`} role="status">
        <span className="settings-feedback-icon">{error ? '!' : '✓'}</span>
        <span>{error || notice}</span>
        <button type="button" aria-label="Funga ujumbe" onClick={() => { setError(''); setNotice('') }}>×</button>
      </div>}

      <nav className="settings-shortcuts" aria-label="Sehemu za mipangilio">
        <a href="#settings-notifications"><span>01</span><i>♧</i> Arifa</a>
        <a href="#settings-teaching"><span>02</span><i>▤</i> Masomo</a>
        <a href="#settings-profile"><span>03</span><i>◉</i> Wasifu</a>
        <a href="#settings-security"><span>04</span><i>◇</i> Usalama</a>
      </nav>

      <section className="settings-section theme-settings-section" id="settings-theme">
        <div className="settings-section-heading">
          <div className="settings-section-icon theme-settings-icon">{activeTheme === 'dark' ? '☾' : '☀'}</div>
          <div><span className="settings-kicker">DISPLAY PREFERENCES</span><h2>Muonekano wa Mfumo</h2><p>Chagua mandhari inayokufaa. Mabadiliko yanaonekana mara moja kwenye mfumo mzima.</p></div>
          <span className="settings-section-index">01</span>
        </div>
        <div className="theme-mode-grid" role="group" aria-label="Chagua mandhari ya mfumo">
          <button type="button" className={preference === 'auto' ? 'theme-mode-card selected' : 'theme-mode-card'} onClick={() => setPreference('auto')} aria-pressed={preference === 'auto'}>
            <span className="theme-preview theme-preview-auto"><i>☀</i><b>◐</b><em>☾</em></span>
            <strong>Automatic</strong><small>Hubadilika mchana na usiku</small>
            <span className="theme-mode-status">{preference === 'auto' ? '✓ Imechaguliwa' : 'Chagua'}</span>
          </button>
          <button type="button" className={preference === 'light' ? 'theme-mode-card selected' : 'theme-mode-card'} onClick={() => setPreference('light')} aria-pressed={preference === 'light'}>
            <span className="theme-preview theme-preview-light"><i>☀</i><b>MWISECO</b><em>Light</em></span>
            <strong>Light Mode</strong><small>Light ya muda huu</small>
            <span className="theme-mode-status">{preference === 'light' ? '✓ Imechaguliwa' : 'Chagua'}</span>
          </button>
          <button type="button" className={preference === 'dark' ? 'theme-mode-card selected' : 'theme-mode-card'} onClick={() => setPreference('dark')} aria-pressed={preference === 'dark'}>
            <span className="theme-preview theme-preview-dark"><i>☾</i><b>MWISECO</b><em>Dark</em></span>
            <strong>Dark Mode</strong><small>Dark ya muda huu</small>
            <span className="theme-mode-status">{preference === 'dark' ? '✓ Imechaguliwa' : 'Chagua'}</span>
          </button>
        </div>
        <p className="theme-current-note">Mandhari inayotumika sasa: <b>{activeTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}</b>{preference === 'auto' ? ' · Hubadilika moja kwa moja saa 06:00 na 18:00.' : ' · Chaguo lako la muda litaisha kwenye mabadiliko yanayofuata ya mchana/usiku, kisha ratiba ya automatic itaendelea.'}</p>
      </section>

      <section className="settings-section settings-notification-card" id="settings-notifications">
        <div className="settings-section-heading">
          <div className="settings-section-icon notification-icon">♧</div>
          <div><span className="settings-kicker">DEVICE CONNECTIVITY</span><h2>Arifa za Kifaa</h2><p>Hakiki kama simu hii imeunganishwa kupokea taarifa za mfumo.</p></div>
          <span className="settings-section-index">01</span>
        </div>
        <div className="settings-notification-body">
          <div className="settings-notification-copy"><strong>Jaribio la Push Notifications</strong><p>Tuma arifa ya majaribio kwenye kifaa hiki. Ruhusa ya Notifications na usajili wa kifaa lazima viwe vimewashwa kwanza.</p></div>
          <button className="settings-button settings-button-primary" type="button" onClick={testPushNotifications} disabled={testingPush}>
            <span>♧</span>{testingPush ? 'Inatuma jaribio…' : 'Jaribu Notification'}
          </button>
        </div>
        {pushTestResult && <p className="settings-inline-result success" role="status">✓ {pushTestResult}</p>}
        {pushTestError && <p className="settings-inline-result error" role="alert">! {pushTestError}</p>}
        <p className="settings-footnote">Ujumbe wa mafanikio unaonyesha huduma imekubali ombi. Hakikisha pia arifa imeonekana kwenye simu.</p>
      </section>

      <section className="settings-section" id="settings-teaching">
        <div className="settings-section-heading">
          <div className="settings-section-icon teaching-icon">▤</div>
          <div><span className="settings-kicker">TEACHING PREFERENCES</span><h2>Masomo na Vidato</h2><p>Chagua mapendeleo yako ya ufundishaji.</p></div>
          <span className="settings-section-index">02</span>
        </div>
        <div className="settings-note"><b>MUHIMU</b><span>Haya ni mapendeleo ya mwalimu tu. Secretary ndiye anayepanga mgawo rasmi. Mabadiliko hapa hayaathiri Result Request, kazi ulizokabidhiwa wala ruhusa zako.</span></div>
        {loadingPreferences ? <div className="settings-loading"><span className="settings-spinner" /> Inapakia orodha ya masomo na vidato…</div> : (
          <form className="settings-form" onSubmit={saveTeachingPreferences}>
            <div className="settings-field">
              <label htmlFor="settings-subject-select">Ongeza somo</label>
              <div className="settings-inline-controls">
                <select id="settings-subject-select" value={subjectToAdd} onChange={e=>setSubjectToAdd(e.target.value)}>
                  <option value="">Chagua somo kutoka kwenye orodha</option>
                  {catalog.subjects.filter(s=>!catalog.selectedSubjectIds.includes(s.id)).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <button className="settings-button settings-button-secondary" type="button" onClick={addSubject} disabled={!subjectToAdd}>+ Ongeza</button>
              </div>
            </div>
            <div className="settings-field">
              <label>Masomo niliyopendelea <small>{catalog.selectedSubjectIds.length} yamechaguliwa</small></label>
              {catalog.selectedSubjectIds.length === 0 ? <div className="settings-empty">Bado hujachagua somo. Tumia orodha hapo juu kuongeza.</div> : <div className="settings-tags">
                {catalog.selectedSubjectIds.map(id => {
                  const subject = catalog.subjects.find(s=>s.id===id)
                  return <span className="settings-tag" key={id}>{subject?.name || 'Somo'} <button type="button" aria-label={`Ondoa ${subject?.name || 'somo'}`} onClick={()=>setCatalog(old=>({...old,selectedSubjectIds:old.selectedSubjectIds.filter(x=>x!==id)}))}>×</button></span>
                })}
              </div>}
            </div>
            <div className="settings-field">
              <label>Vidato ninavyopendelea kufundisha <small>{catalog.selectedFormIds.length} vimechaguliwa</small></label>
              <div className="settings-form-grid">
                {catalog.forms.map(form=><label className={`settings-check-card ${catalog.selectedFormIds.includes(form.id) ? 'selected' : ''}`} key={form.id}>
                  <input type="checkbox" checked={catalog.selectedFormIds.includes(form.id)} onChange={e=>setCatalog(old=>({...old,selectedFormIds:e.target.checked?[...old.selectedFormIds,form.id]:old.selectedFormIds.filter(x=>x!==form.id)}))}/>
                  <span className="settings-check-mark">{catalog.selectedFormIds.includes(form.id) ? '✓' : ''}</span><span>{form.name}</span>
                </label>)}
              </div>
            </div>
            <div className="settings-form-actions"><span>Mabadiliko huhifadhiwa unapobonyeza kitufe hiki.</span><button className="settings-button settings-button-primary" type="submit" disabled={savingPreferences}>{savingPreferences ? 'Inahifadhi…' : 'Hifadhi Mapendeleo'} <b>→</b></button></div>
          </form>
        )}
      </section>

      <section className="settings-section" id="settings-profile">
        <div className="settings-section-heading">
          <div className="settings-section-icon profile-icon">◉</div>
          <div><span className="settings-kicker">PERSONAL INFORMATION</span><h2>Wasifu Wangu</h2><p>Hakikisha taarifa zinazoonekana kwenye mfumo ni sahihi.</p></div>
          <span className="settings-section-index">03</span>
        </div>
        <form className="settings-form" onSubmit={saveProfile}>
          <div className="settings-profile-intro">
            <div className="settings-profile-avatar">{(name || teacher?.full_name || 'M').trim().charAt(0).toUpperCase()}</div>
            <div><strong>{name || teacher?.full_name || 'Mwalimu'}</strong><span>{teacher?.role || 'Mwalimu'} · {teacher?.subject || 'Idara haijaainishwa'}</span><small>{image ? 'Picha mpya imechaguliwa' : 'Taarifa zako binafsi za akaunti'}</small></div>
          </div>
          <div className="settings-input-grid">
            <div className="settings-field"><label htmlFor="settings-full-name">Jina kamili</label><input id="settings-full-name" value={name} onChange={e=>setName(e.target.value)} required maxLength={180} placeholder="Andika jina lako kamili"/></div>
            <div className="settings-field"><label htmlFor="settings-role">Cheo / Wajibu <small>Husimamiwa na mfumo</small></label><input id="settings-role" value={teacher?.role || ''} readOnly /></div>
            <div className="settings-field"><label htmlFor="settings-subject">Somo / Idara rasmi <small>Husimamiwa na mfumo</small></label><input id="settings-subject" value={teacher?.subject || ''} readOnly /></div>
            <div className="settings-field settings-field-wide"><label htmlFor="settings-bio">Maelezo mafupi (Bio)</label><textarea id="settings-bio" value={bio} onChange={e=>setBio(e.target.value)} rows="4" maxLength={1000} placeholder="Andika maelezo mafupi kuhusu jukumu lako…"/></div>
            <div className="settings-field settings-field-wide"><label htmlFor="settings-photo">Picha ya wasifu</label><input id="settings-photo" className="settings-file-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage}/><small className="settings-help">JPG, PNG au WebP; ukubwa usizidi MB 5.</small></div>
          </div>
          <div className="settings-form-actions"><span>Jina na maelezo mafupi yataonekana kwenye wasifu wako.</span><button className="settings-button settings-button-primary" type="submit" disabled={savingProfile}>{savingProfile ? 'Inahifadhi…' : 'Hifadhi Wasifu'} <b>→</b></button></div>
        </form>
      </section>

      <section className="settings-section settings-security-section" id="settings-security">
        <div className="settings-section-heading">
          <div className="settings-section-icon security-icon">◇</div>
          <div><span className="settings-kicker">ACCOUNT PROTECTION</span><h2>Usalama wa Akaunti</h2><p>Badilisha PIN yako ya kuingia na linda ufikiaji wa akaunti.</p></div>
          <span className="settings-section-index">04</span>
        </div>
        <div className="settings-security-banner"><span>⌑</span><div><strong>PIN ya tarakimu nne</strong><small>PIN mpya itatumika utakapoingia tena kwenye mfumo.</small></div><i>ENCRYPTED</i></div>
        <form className="settings-form" onSubmit={savePin}>
          <div className="settings-input-grid">
            <div className="settings-field settings-field-wide"><label htmlFor="settings-current-pin">PIN ya sasa</label><input id="settings-current-pin" type="password" inputMode="numeric" autoComplete="current-password" maxLength={4} value={currentPin} onChange={e=>setCurrentPin(e.target.value.replace(/\D/g,'').slice(0,4))} required placeholder="••••"/></div>
            <div className="settings-field"><label htmlFor="settings-new-pin">PIN mpya</label><input id="settings-new-pin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={newPin} onChange={e=>setNewPin(e.target.value.replace(/\D/g,'').slice(0,4))} required placeholder="••••"/></div>
            <div className="settings-field"><label htmlFor="settings-confirm-pin">Thibitisha PIN mpya</label><input id="settings-confirm-pin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={confirmPin} onChange={e=>setConfirmPin(e.target.value.replace(/\D/g,'').slice(0,4))} required placeholder="••••"/></div>
          </div>
          <div className="settings-form-actions"><span>Usimshirikishe mtu mwingine PIN yako.</span><button className="settings-button settings-button-danger" type="submit" disabled={savingPin}>{savingPin ? 'Inabadilisha…' : 'Badilisha PIN'} <b>→</b></button></div>
        </form>
      </section>
      <footer className="settings-footer"><span>MWISECO TEACHERS</span><span>Mipangilio ya akaunti · Mwisho wa Shamba Secondary School</span></footer>
    </div>
  )
}
