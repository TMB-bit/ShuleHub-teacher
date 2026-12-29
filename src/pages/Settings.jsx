import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { teacherApi } from '../services/teacherApi.js'
import { useTheme } from '../context/ThemeContext.jsx'
import './Settings.css'

export default function Settings() {
  const { teacher, setTeacher, token } = useOutletContext()
  const { preference, activeTheme, setPreference } = useTheme()
  const [name, setName] = useState(teacher?.full_name || '')
  const [catalog, setCatalog] = useState({ subjects: [], forms: [] })
  const [loadingAssignments, setLoadingAssignments] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setName(teacher?.full_name || '')
  }, [teacher?.full_name])

  useEffect(() => {
    let alive = true
    teacherApi.teachingPreferences(token)
      .then(data => {
        if (alive) setCatalog({
          subjects: Array.isArray(data?.subjects) ? data.subjects : [],
          forms: Array.isArray(data?.forms) ? data.forms : [],
        })
      })
      .catch(err => {
        if (alive) setError(err.message || 'Imeshindikana kupakia mgawo wa mwalimu.')
      })
      .finally(() => {
        if (alive) setLoadingAssignments(false)
      })
    return () => { alive = false }
  }, [token])

  async function saveProfile(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSavingProfile(true)
    try {
      const result = await teacherApi.updateProfile(token, { full_name: name.trim() })
      if (result?.teacher) setTeacher(result.teacher)
      setNotice('Jina la wasifu limehifadhiwa kwenye akaunti ya mwalimu.')
    } catch (err) {
      setError(err.message || 'Imeshindikana kuhifadhi jina la wasifu.')
    } finally {
      setSavingProfile(false)
    }
  }

  async function savePassword(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (newPassword.length < 10 || newPassword.length > 64 ||
        !/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) ||
        !/\d/.test(newPassword) || !/[^A-Za-z0-9]/.test(newPassword)) {
      setError('Password mpya iwe na herufi 10–64, herufi kubwa na ndogo, namba na alama maalumu.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Password mpya na uthibitisho wake havifanani.')
      return
    }
    if (newPassword === currentPassword) {
      setError('Password mpya lazima iwe tofauti na password ya sasa.')
      return
    }
    setSavingPassword(true)
    try {
      const result = await teacherApi.changePassword(token, currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice(result?.sessions_revoked === false
        ? 'Password imebadilishwa, lakini baadhi ya vifaa vingine havikuweza kutolewa. Wasiliana na mmiliki wa shule ili akague vikao vya akaunti.'
        : 'Password imebadilishwa. Kikao hiki kinaendelea; vikao vingine vimeondolewa kwenye akaunti.')
    } catch (err) {
      setError(err.message || 'Imeshindikana kubadilisha password.')
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className="settings-page">
      <header className="settings-hero">
        <div className="settings-hero-copy">
          <span className="settings-eyebrow">SHULEHUB TEACHER / ACCOUNT CENTER</span>
          <h1>Mipangilio ya Akaunti</h1>
          <p>Dhibiti jina la wasifu, angalia mgawo wako rasmi na linda akaunti yako.</p>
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
        <a href="#settings-theme"><span>01</span><i>◐</i> Muonekano</a>
        <a href="#settings-notifications"><span>02</span><i>♧</i> Arifa</a>
        <a href="#settings-profile"><span>03</span><i>◉</i> Wasifu</a>
        <a href="#settings-security"><span>04</span><i>◇</i> Usalama</a>
      </nav>

      <section className="settings-section theme-settings-section" id="settings-theme">
        <div className="settings-section-heading">
          <div className="settings-section-icon theme-settings-icon">{activeTheme === 'dark' ? '☾' : '☀'}</div>
          <div><span className="settings-kicker">DISPLAY PREFERENCES</span><h2>Muonekano wa Mfumo</h2><p>Chagua mandhari inayokufaa. Mabadiliko yanaonekana mara moja.</p></div>
          <span className="settings-section-index">01</span>
        </div>
        <div className="theme-mode-grid" role="group" aria-label="Chagua mandhari ya mfumo">
          <button type="button" className={preference === 'auto' ? 'theme-mode-card selected' : 'theme-mode-card'} onClick={() => setPreference('auto')} aria-pressed={preference === 'auto'}>
            <span className="theme-preview theme-preview-auto"><i>☀</i><b>◐</b><em>☾</em></span>
            <strong>Automatic</strong><small>Hubadilika mchana na usiku</small>
            <span className="theme-mode-status">{preference === 'auto' ? '✓ Imechaguliwa' : 'Chagua'}</span>
          </button>
          <button type="button" className={preference === 'light' ? 'theme-mode-card selected' : 'theme-mode-card'} onClick={() => setPreference('light')} aria-pressed={preference === 'light'}>
            <span className="theme-preview theme-preview-light"><i>☀</i><b>SHULEHUB</b><em>Light</em></span>
            <strong>Light Mode</strong><small>Muonekano mwepesi</small>
            <span className="theme-mode-status">{preference === 'light' ? '✓ Imechaguliwa' : 'Chagua'}</span>
          </button>
          <button type="button" className={preference === 'dark' ? 'theme-mode-card selected' : 'theme-mode-card'} onClick={() => setPreference('dark')} aria-pressed={preference === 'dark'}>
            <span className="theme-preview theme-preview-dark"><i>☾</i><b>SHULEHUB</b><em>Dark</em></span>
            <strong>Dark Mode</strong><small>Muonekano wa giza</small>
            <span className="theme-mode-status">{preference === 'dark' ? '✓ Imechaguliwa' : 'Chagua'}</span>
          </button>
        </div>
        <p className="theme-current-note">Mandhari inayotumika sasa: <b>{activeTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}</b>{preference === 'auto' ? ' · Hubadilika saa 06:00 na 18:00.' : ' · Chaguo lako litatumika hadi ubadilishe tena.'}</p>
      </section>

      <section className="settings-section settings-notification-card" id="settings-notifications">
        <div className="settings-section-heading">
          <div className="settings-section-icon notification-icon">♧</div>
          <div><span className="settings-kicker">IN-APP NOTIFICATIONS</span><h2>Taarifa na Arifa</h2><p>Angalia taarifa za kazi na ujumbe unaohusiana na shule yako.</p></div>
          <span className="settings-section-index">02</span>
        </div>
        <div className="settings-notification-body">
          <div className="settings-notification-copy">
            <strong>Arifa za ndani ya Teacher portal</strong>
            <p>Taarifa zinapatikana kwenye menyu ya Taarifa na dashibodi. Orodha husasishwa kupitia muunganisho wa realtime na ukaguzi wa mara kwa mara.</p>
          </div>
          <a className="settings-button settings-button-primary" href="/taarifa">Fungua Taarifa <b>→</b></a>
        </div>
        <p className="settings-footnote">Push notifications za simu bado hazijaunganishwa; hakuna usajili wa kifaa unaofanyika kwenye ukurasa huu.</p>
      </section>

      <section className="settings-section" id="settings-teaching">
        <div className="settings-section-heading">
          <div className="settings-section-icon teaching-icon">▤</div>
          <div><span className="settings-kicker">OFFICIAL TEACHING ASSIGNMENTS</span><h2>Masomo na Vidato</h2><p>Huu ndio mgawo rasmi uliowekwa na Secretary au uongozi wa shule.</p></div>
          <span className="settings-section-index">03</span>
        </div>
        <div className="settings-note"><b>MUHIMU</b><span>Mwalimu hawezi kujipangia masomo au madarasa. Mabadiliko ya mgawo hufanywa na Secretary au mmiliki wa shule ili majukumu na ruhusa zibaki sahihi.</span></div>
        {loadingAssignments ? (
          <div className="settings-loading"><span className="settings-spinner" /> Inapakia mgawo wako…</div>
        ) : (
          <div className="settings-form">
            <div className="settings-field">
              <label>Masomo uliyopangiwa <small>{catalog.subjects.length}</small></label>
              {catalog.subjects.length ? <div className="settings-tags">{catalog.subjects.map(subject => <span className="settings-tag" key={subject.id}>{subject.name}</span>)}</div> : <div className="settings-empty">Bado hujapangiwa somo. Wasiliana na Secretary wa shule.</div>}
            </div>
            <div className="settings-field">
              <label>Vidato / madarasa uliyopangiwa <small>{catalog.forms.length}</small></label>
              {catalog.forms.length ? <div className="settings-tags">{catalog.forms.map(form => <span className="settings-tag" key={form.id}>{form.name}</span>)}</div> : <div className="settings-empty">Bado hujapangiwa darasa. Wasiliana na Secretary wa shule.</div>}
            </div>
          </div>
        )}
      </section>

      <section className="settings-section" id="settings-profile">
        <div className="settings-section-heading">
          <div className="settings-section-icon profile-icon">◉</div>
          <div><span className="settings-kicker">PERSONAL INFORMATION</span><h2>Wasifu Wangu</h2><p>Rekebisha jina linaloonekana kwenye Teacher portal na mawasiliano ya ndani.</p></div>
          <span className="settings-section-index">04</span>
        </div>
        <form className="settings-form" onSubmit={saveProfile}>
          <div className="settings-profile-intro">
            <div className="settings-profile-avatar">{(name || teacher?.full_name || 'M').trim().charAt(0).toUpperCase()}</div>
            <div><strong>{name || teacher?.full_name || 'Mwalimu'}</strong><span>{teacher?.school?.name || teacher?.school_name || 'Shule'} · {teacher?.branch?.name || teacher?.branch_name || 'Tawi'}</span><small>Jina litasawazishwa kwenye akaunti ya mtumishi na rekodi ya mwalimu.</small></div>
          </div>
          <div className="settings-input-grid">
            <div className="settings-field settings-field-wide">
              <label htmlFor="settings-full-name">Jina kamili</label>
              <input id="settings-full-name" value={name} onChange={event => setName(event.target.value)} required minLength={2} maxLength={120} placeholder="Andika jina lako kamili" />
            </div>
            <div className="settings-field">
              <label htmlFor="settings-role">Wajibu</label>
              <input id="settings-role" value="Teacher" readOnly />
            </div>
            <div className="settings-field">
              <label htmlFor="settings-login-number">Namba ya mtumishi</label>
              <input id="settings-login-number" value={teacher?.login_number || ''} readOnly />
            </div>
          </div>
          <div className="settings-form-actions">
            <span>Jina pekee ndilo linaloweza kubadilishwa hapa; taarifa za shule na mgawo hudhibitiwa na uongozi.</span>
            <button className="settings-button settings-button-primary" type="submit" disabled={savingProfile || name.trim() === (teacher?.full_name || '').trim()}>
              {savingProfile ? 'Inahifadhi…' : 'Hifadhi Jina'} <b>→</b>
            </button>
          </div>
        </form>
      </section>

      <section className="settings-section settings-security-section" id="settings-security">
        <div className="settings-section-heading">
          <div className="settings-section-icon security-icon">◇</div>
          <div><span className="settings-kicker">ACCOUNT PROTECTION</span><h2>Usalama wa Akaunti</h2><p>Badilisha password yako kwa kuthibitisha password ya sasa.</p></div>
          <span className="settings-section-index">05</span>
        </div>
        <div className="settings-security-banner"><span>⌑</span><div><strong>Password ya akaunti</strong><small>Inahitaji herufi kubwa, ndogo, namba na alama maalumu; herufi 10–64.</small></div><i>PROTECTED</i></div>
        <form className="settings-form" onSubmit={savePassword}>
          <div className="settings-input-grid">
            <div className="settings-field settings-field-wide">
              <label htmlFor="settings-current-password">Password ya sasa</label>
              <input id="settings-current-password" type="password" autoComplete="current-password" minLength={10} maxLength={64} value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} required placeholder="Weka password ya sasa" />
            </div>
            <div className="settings-field">
              <label htmlFor="settings-new-password">Password mpya</label>
              <input id="settings-new-password" type="password" autoComplete="new-password" minLength={10} maxLength={64} value={newPassword} onChange={event => setNewPassword(event.target.value)} required placeholder="Weka password mpya" />
            </div>
            <div className="settings-field">
              <label htmlFor="settings-confirm-password">Thibitisha password mpya</label>
              <input id="settings-confirm-password" type="password" autoComplete="new-password" minLength={10} maxLength={64} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required placeholder="Rudia password mpya" />
            </div>
          </div>
          <div className="settings-form-actions">
            <span>Vikao vingine vya akaunti vitaondolewa baada ya kubadilisha password.</span>
            <button className="settings-button settings-button-danger" type="submit" disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}>
              {savingPassword ? 'Inabadilisha…' : 'Badilisha Password'} <b>→</b>
            </button>
          </div>
        </form>
      </section>
      <footer className="settings-footer"><span>SHULEHUB TEACHER</span><span>Mipangilio ya akaunti · {teacher?.school?.name || teacher?.school_name || 'Shule yako'}</span></footer>
    </div>
  )
}
