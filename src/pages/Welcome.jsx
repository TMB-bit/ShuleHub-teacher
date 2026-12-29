import { useState } from 'react'
import { Link } from 'react-router-dom'
import logoImg from '/shulehub-logo.jpg'
import './Welcome.css'
import PushNotificationSetup from '../components/PushNotificationSetup.jsx'
import PwaInstallPrompt from '../components/PwaInstallPrompt.jsx'

function initials(name) {
  return String(name || 'Mwalimu').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'M'
}

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Habari za asubuhi'
  if (hour < 17) return 'Habari za mchana'
  return 'Habari za jioni'
}

export default function Welcome({ teacher, token }) {
  const [imageFailed, setImageFailed] = useState(false)
  const displayName = teacher?.full_name || 'Mwalimu'
  const schoolName = teacher?.school_name || teacher?.school?.name || 'ShuleHub'
  const imageUrl = teacher?.image_url || ''
  const forms = Array.isArray(teacher?.forms) ? teacher.forms : (teacher?.forms ? [teacher.forms] : [])
  const subjects = String(teacher?.subject || '').split(/[,;|]/).map(value => value.trim()).filter(Boolean)

  return (
    <main className="welcome-gateway">
      <div className="welcome-gateway-glow" />
      <header className="welcome-gateway-header">
        <img src={logoImg} alt={schoolName} />
        <div><strong>{schoolName}</strong><span>TEACHER PORTAL</span></div>
      </header>
      <section className="welcome-gateway-card">
        <div className="gateway-school-label">{schoolName}</div>
        <div className="gateway-avatar">
          {imageUrl && !imageFailed ? <img src={imageUrl} alt={displayName} onError={() => setImageFailed(true)} /> : <span>{initials(displayName)}</span>}
        </div>
        <p className="gateway-greeting">{greeting()},</p>
        <h1>{displayName}</h1>
        <p className="gateway-message">Karibu kwenye mfumo mkuu wa walimu. Taarifa na zana zako za kazi zipo tayari.</p>
        <div className="gateway-details">
          <div><span>VIKUNDI / VIDATO</span><strong>{forms.length ? forms.join(', ') : 'Havijapangwa'}</strong></div>
          <div><span>MASOMO</span><strong>{subjects.length ? subjects.join(', ') : 'Hayajapangwa'}</strong></div>
        </div>
        <div className="gateway-setup-options">
          <PushNotificationSetup token={token} teacherId={teacher?.id} />
          <PwaInstallPrompt />
        </div>
        <Link to="/dashboard" className="gateway-enter-button">INGIA KWENYE MFUMO <span>→</span></Link>
        <p className="gateway-footer">Salama na karibu kuendelea na majukumu yako.</p>
      </section>
      <footer className="welcome-gateway-bottom">SHULEHUB · TEACHERS</footer>
    </main>
  )
}
