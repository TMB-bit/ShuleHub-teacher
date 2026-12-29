import { NavLink } from 'react-router-dom'
import logoImg from '../assets/logo.png'
import { teacherHasElectiveSubject } from '../lib/electiveSubjects.js'

export default function Sidebar({ isOpen, closeSidebar, onLogout, teacher, subscriptionActive = true }) {
  const navItems = [
    { path: '/dashboard', label: 'Dashibodi', icon: '▦', group: 'KITUO KIKUU' },
    { path: '/maombi', label: 'Smart Markbook', icon: '▤', group: 'KITUO KIKUU' },
    { path: '/wanafunzi-wa-somo', label: 'Wanafunzi wa Somo', icon: '♧', group: 'KITUO KIKUU' },
    { path: '/utendaji', label: 'Teacher Performance', icon: '↗', group: 'KITUO KIKUU' },
    { path: '/taarifa', label: 'Taarifa', icon: '♧', group: 'MAWASILIANO' },
    { path: '/chat', label: 'Teachers Chat', icon: '▤', group: 'MAWASILIANO' },
    { path: '/academic-hub', label: 'Academic Hub', icon: '⌂', group: 'RASILIMALI' },
    { path: '/malipo', label: 'Malipo na Subscription', icon: '¤', group: 'AKAUNTI' },
    { path: '/wasifu', label: 'Wasifu Wangu', icon: '◎', group: 'AKAUNTI' },
    { path: '/settings', label: 'Settings', icon: '⚙', group: 'AKAUNTI' },
  ]
  if (teacherHasElectiveSubject(teacher)) navItems.splice(4, 0, { path: '/uhakiki-masomo', label: 'Uhakiki wa Masomo', icon: '▧', group: 'KITUO KIKUU' })
  const visibleNavItems = subscriptionActive ? navItems : navItems.filter(item => ['/dashboard', '/malipo'].includes(item.path))
  const schoolName = teacher?.school_name || teacher?.school?.name || 'ShuleHub'\n  const initials = (teacher?.full_name || 'Mwalimu').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  const groups = [...new Set(visibleNavItems.map(item => item.group))]

  return (
    <>
      <div className={'backdrop ' + (isOpen ? 'open' : '')} onClick={closeSidebar}></div>
      <aside className={'sidebar ' + (isOpen ? 'open' : '')}>
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark"><img src={teacher?.school?.logo_path || logoImg} alt={schoolName + ' logo'} /></div>
          <div className="sidebar-brand-copy"><strong>{schoolName}</strong><span>TEACHER PORTAL</span></div>
          <span className="sidebar-brand-status" title="Mfumo uko tayari"></span>
        </div>
        <div className="sidebar-school"><span className="sidebar-school-kicker">SHULE INAYOTUMIKA</span><strong>{schoolName}</strong><span>{teacher?.branch_name || 'Tawi lililopangiwa'}</span></div>
        <nav className="sidebar-nav" aria-label="Menyu kuu">
          {groups.map(group => (
            <section className="sidebar-nav-group" key={group}>
              <div className="sidebar-section-label">{group}</div>
              {visibleNavItems.filter(item => item.group === group).map(item => (
                <NavLink key={item.path} to={item.path} end={item.path === '/dashboard'} className={({ isActive }) => 'nav-item ' + (isActive ? 'active' : '')} onClick={closeSidebar}>
                  <span className="nav-icon" aria-hidden="true">{item.icon}</span><span className="nav-label">{item.label}</span><span className="nav-active-indicator"></span>
                </NavLink>
              ))}
            </section>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user"><div className="sidebar-user-avatar">{initials}</div><div className="sidebar-user-info"><strong>{teacher?.full_name || 'Mwalimu'}</strong><span>Teacher account</span></div><span className="sidebar-user-online" title="Akaunti hai"></span></div>
          <button className="sidebar-logout" onClick={onLogout}><span aria-hidden="true">↪</span> Toka kwenye mfumo</button>
          <div className="sidebar-version">SHULEHUB <span>•</span> TEACHER</div>
        </div>
      </aside>
    </>
  )
}
