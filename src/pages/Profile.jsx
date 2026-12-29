import { useOutletContext } from 'react-router-dom'
import { useState } from 'react'
import './Profile.css'

export default function Profile() {
  const { teacher } = useOutletContext()
  const [imageFailed, setImageFailed] = useState(false)
  const imageUrl = teacher?.image_url || ''
  const fullName = teacher?.full_name || 'Mwalimu'
  const schoolName = teacher?.school?.name || teacher?.school_name || 'ShuleHub'
  const initial = fullName.trim().charAt(0).toUpperCase() || 'M'

  const details = [
    { label: 'Jina kamili', value: fullName, icon: '✦' },
    { label: 'Cheo / Wajibu', value: teacher?.role || 'Haijaainishwa', icon: '◈' },
    { label: 'Somo / Idara rasmi', value: teacher?.subject || 'Haijaainishwa', icon: '▤' },
    { label: 'Hali ya akaunti', value: 'Inafanya kazi', icon: '✓', active: true },
  ]

  return (
    <main className="teacher-profile-page">
      <header className="teacher-profile-heading">
        <div>
          <span className="teacher-profile-eyebrow">SHULEHUB TEACHER / AKAUNTI YANGU</span>
          <h1>Wasifu Wangu</h1>
          <p>Taarifa zako binafsi na za kitaaluma ndani ya mfumo wa shule.</p>
        </div>
        <div className="teacher-profile-heading-mark" aria-hidden="true">◉</div>
      </header>

      <section className="teacher-profile-identity">
        <div className="teacher-profile-glow" aria-hidden="true" />
        <div className="teacher-profile-avatar-wrap">
          <div className="teacher-profile-avatar">
            {imageUrl && !imageFailed
              ? <img src={imageUrl} alt={`Picha ya ${fullName}`} onError={() => setImageFailed(true)} />
              : <span>{initial}</span>}
          </div>
          <span className="teacher-profile-online" title="Akaunti inafanya kazi" />
        </div>
        <div className="teacher-profile-identity-copy">
          <span className="teacher-profile-overline">TEACHER PROFILE</span>
          <h2>{fullName}</h2>
          <div className="teacher-profile-role">{teacher?.role || 'Mwalimu'}</div>
          <div className="teacher-profile-subject"><span>▤</span>{teacher?.subject || 'Somo / Idara haijaainishwa'}</div>
          <div className="teacher-profile-status"><i /> Akaunti inafanya kazi</div>
        </div>
        <div className="teacher-profile-id-art" aria-hidden="true">
          <span>SHULEHUB</span><strong>PROFILE</strong><small>{schoolName}</small>
        </div>
      </section>

      <section className="teacher-profile-content">
        <div className="teacher-profile-section-title">
          <div><span className="teacher-profile-eyebrow">ACCOUNT INFORMATION</span><h3>Taarifa za Akaunti</h3></div>
          <span className="teacher-profile-section-count">01 / 02</span>
        </div>
        <div className="teacher-profile-details">
          {details.map(item => (
            <article className="teacher-profile-detail" key={item.label}>
              <span className="teacher-profile-detail-icon">{item.icon}</span>
              <div><span>{item.label}</span><strong className={item.active ? 'is-active' : ''}>{item.value}</strong></div>
              {item.active && <i className="teacher-profile-check">✓</i>}
            </article>
          ))}
        </div>
      </section>

      <section className="teacher-profile-content teacher-profile-bio-section">
        <div className="teacher-profile-section-title">
          <div><span className="teacher-profile-eyebrow">ABOUT THE TEACHER</span><h3>Maelezo Mafupi</h3></div>
          <span className="teacher-profile-section-count">02 / 02</span>
        </div>
        <div className="teacher-profile-bio">
          <span className="teacher-profile-quote" aria-hidden="true">“</span>
          <p>{teacher?.bio?.trim() || 'Bado hujaongeza maelezo mafupi kwenye wasifu wako. Unaweza kuyaongeza kupitia sehemu ya Mipangilio.'}</p>
        </div>
      </section>

      <footer className="teacher-profile-footer">
        <span>SHULEHUB TEACHER</span>
        <span>{schoolName}</span>
      </footer>
    </main>
  )
}
