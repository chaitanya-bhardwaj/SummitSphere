import { useState, useEffect, type CSSProperties } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLogout } from '../hooks/useLogout';
import { useAuthContext } from '../hooks/useAuthContext';
import { useDarkMode } from '../context/DarkModeContext';
import { getMonogramAvatar, resolveAvatar } from '../lib/trekImages';
import { Mountain, Plus, LogOut, Bookmark, LayoutDashboard, Menu, X, Sun, Moon, User, Compass, Calendar } from 'lucide-react';

const iconBtnStyle = (): CSSProperties => ({
  padding: '8px',
  borderRadius: '10px',
  color: 'var(--text-muted)',
  background: 'transparent',
  border: 'none',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 0.2s',
  textDecoration: 'none',
});

const Navbar = () => {
  const { logout } = useLogout();
  const { user } = useAuthContext();
  const { isDark, toggle } = useDarkMode();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (!mobile) setMobileOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const isAdmin = user?.role === 'admin';
  const displayName = user?.name || user?.email?.split('@')[0] || 'Trekker';
  const fallbackAvatar = getMonogramAvatar(displayName);
  const profileImg = resolveAvatar(user?.profilePicture, displayName);
  const close = () => setMobileOpen(false);

  const navLinkClass = (active: boolean) => `ss-nav-link ${active ? 'active' : ''}`;

  const menuLink: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '11px 14px',
    borderRadius: '11px',
    background: 'var(--bg-card)',
    border: '1px solid var(--border-light)',
    textDecoration: 'none',
    color: 'var(--text-primary)',
    fontFamily: 'Syne, sans-serif',
    fontWeight: 700,
    fontSize: '14px',
  };

  const menuBtn: CSSProperties = {
    ...menuLink,
    cursor: 'pointer',
    width: '100%',
    textAlign: 'left',
  };

  return (
    <>
      <header
        style={{
          background: 'var(--bg-nav)',
          borderBottom: '1px solid var(--border-light)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          position: 'sticky',
          top: 0,
          zIndex: 1000,
          transition: 'background 0.3s ease',
          width: '100%',
        }}
      >
        <div
          style={{
            maxWidth: '1400px',
            margin: '0 auto',
            padding: '0 16px',
            height: 'calc(var(--navbar-height) - 1px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <Link to="/" onClick={close} style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, textDecoration: 'none' }}>
              <div style={{ background: 'var(--accent-green)', padding: '6px', borderRadius: '9px', display: 'flex', boxShadow: 'var(--shadow-accent)' }}>
                <Mountain color="var(--accent-green-fg)" size={16} strokeWidth={2.5} />
              </div>
              <span style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '19px', letterSpacing: '-0.04em', color: 'var(--text-primary)', lineHeight: 1 }}>
                Summit<span style={{ color: 'var(--accent-green)' }}>Sphere</span>
              </span>
            </Link>

            {!isMobile && (
              <nav aria-label="Primary" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Link to="/" className={navLinkClass(pathname === '/')}>Explore</Link>
                <Link to="/finder" className={navLinkClass(pathname === '/finder')}>
                  <Compass size={14} /> Trek Finder
                </Link>
                {user && (
                  <Link to="/trips" className={navLinkClass(pathname.startsWith('/trips') || pathname.startsWith('/plan'))}>
                    <Calendar size={14} /> Trips
                  </Link>
                )}
              </nav>
            )}
          </div>

          {!isMobile && (
            <nav aria-label="Account" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {user ? (
                <>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      title="Admin"
                      className={navLinkClass(pathname === '/admin')}
                      style={{ padding: '7px 10px' }}
                    >
                      <LayoutDashboard size={15} /> Admin
                    </Link>
                  )}
                  <Link
                    to="/bookmarks"
                    title="Saved Treks"
                    className={navLinkClass(pathname === '/bookmarks')}
                    style={{ padding: '7px 10px' }}
                  >
                    <Bookmark size={15} /> Saved
                  </Link>
                  <Link
                    to="/create"
                    className="ss-btn-primary"
                    style={{ padding: '8px 14px', fontSize: '11px' }}
                  >
                    <Plus size={14} strokeWidth={2.5} /> Add Trek
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    title="Sign Out"
                    aria-label="Sign Out"
                    style={{ ...iconBtnStyle(), border: 'none', cursor: 'pointer' }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--accent-rose-bg)';
                      e.currentTarget.style.color = 'var(--accent-rose)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = 'var(--text-muted)';
                    }}
                  >
                    <LogOut size={18} />
                  </button>
                  <Link
                    to="/profile"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '9px',
                      padding: '4px 12px 4px 4px',
                      borderRadius: '50px',
                      border: '1px solid var(--border-primary)',
                      marginLeft: '4px',
                      transition: 'all 0.2s',
                      textDecoration: 'none',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'var(--accent-green)';
                      e.currentTarget.style.background = 'var(--accent-green-bg)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'var(--border-primary)';
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <img
                      src={profileImg}
                      alt="Profile avatar"
                      style={{ width: '30px', height: '30px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--border-primary)' }}
                      onError={(e) => { e.currentTarget.src = fallbackAvatar; }}
                    />
                    <div>
                      <div style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent-green)', lineHeight: 1 }}>
                        {isAdmin ? 'Admin' : 'Member'}
                      </div>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', maxWidth: '90px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {displayName}
                      </div>
                    </div>
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/login" className={navLinkClass(pathname === '/login')}>
                    Sign In
                  </Link>
                  <Link to="/signup" style={{ background: 'var(--text-primary)', color: 'var(--bg-primary)', fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: '12px', letterSpacing: '0.06em', textTransform: 'uppercase', padding: '9px 18px', borderRadius: '10px', textDecoration: 'none' }}>
                    Sign Up
                  </Link>
                </>
              )}
              <button
                type="button"
                onClick={toggle}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                style={{ ...iconBtnStyle(), border: '1px solid var(--border-primary)', background: 'var(--bg-secondary)', marginLeft: '4px' }}
              >
                {isDark ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            </nav>
          )}

          {isMobile && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={toggle}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                style={{ padding: '8px', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-light)', cursor: 'pointer', color: 'var(--text-primary)', display: 'flex', alignItems: 'center' }}
              >
                {isDark ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen((o) => !o)}
                aria-label="Toggle menu"
                style={{ padding: '8px', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-light)', cursor: 'pointer', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', flexShrink: 0 }}
              >
                {mobileOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          )}
        </div>
      </header>

      {mobileOpen && isMobile && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1001, background: 'var(--bg-primary)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', height: '60px', flexShrink: 0, borderBottom: '1px solid var(--border-light)', background: 'var(--bg-nav)' }}>
            <Link to="/" onClick={close} style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}>
              <div style={{ background: 'var(--accent-green)', padding: '6px', borderRadius: '9px', display: 'flex' }}>
                <Mountain color="var(--accent-green-fg)" size={16} strokeWidth={2.5} />
              </div>
              <span style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '19px', letterSpacing: '-0.04em', color: 'var(--text-primary)', lineHeight: 1 }}>
                Summit<span style={{ color: 'var(--accent-green)' }}>Sphere</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={close}
              aria-label="Close menu"
              style={{ padding: '8px', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-light)', cursor: 'pointer', color: 'var(--text-primary)', display: 'flex', alignItems: 'center' }}
            >
              <X size={20} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '14px 16px 28px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {user ? (
              <Link to="/profile" onClick={close} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', borderRadius: '14px', background: 'var(--accent-green-bg)', border: '1px solid var(--accent-green)', textDecoration: 'none' }}>
                <img
                  src={profileImg}
                  alt="Profile avatar"
                  style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--accent-green)', flexShrink: 0 }}
                  onError={(e) => { e.currentTarget.src = fallbackAvatar; }}
                />
                <div>
                  <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--accent-green)', marginBottom: '3px' }}>
                    {isAdmin ? 'Admin' : 'Member'}
                  </div>
                  <div style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, fontSize: '18px', color: 'var(--text-primary)' }}>
                    {displayName}
                  </div>
                </div>
              </Link>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <Link to="/login" onClick={close} style={{ ...menuLink, justifyContent: 'center', border: '1px solid var(--border-primary)' }}>Sign In</Link>
                <Link to="/signup" onClick={close} style={{ ...menuLink, justifyContent: 'center', background: 'var(--accent-green)', color: 'var(--accent-green-fg)', border: 'none' }}>Sign Up</Link>
              </div>
            )}

            <div style={{ height: '1px', background: 'var(--border-light)' }} />

            <Link to="/" onClick={close} style={menuLink}>
              <span style={{ color: 'var(--accent-green)', display: 'flex' }}><Mountain size={18} /></span>
              Explore Treks
            </Link>
            <Link to="/finder" onClick={close} style={menuLink}>
              <span style={{ color: 'var(--accent-green)', display: 'flex' }}><Compass size={18} /></span>
              Trek Finder
            </Link>

            {user && (
              <>
                {[
                  { to: '/trips', label: 'Trip Planner & Log', icon: <Calendar size={18} /> },
                  { to: '/bookmarks', label: 'Saved & Offline Treks', icon: <Bookmark size={18} /> },
                  { to: '/create', label: 'Add a Trek', icon: <Plus size={18} /> },
                  { to: '/profile', label: 'My Profile', icon: <User size={18} /> },
                  ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: <LayoutDashboard size={18} /> }] : []),
                ].map((item) => (
                  <Link key={item.to} to={item.to} onClick={close} style={menuLink}>
                    <span style={{ color: 'var(--accent-green)', display: 'flex', flexShrink: 0 }}>{item.icon}</span>
                    {item.label}
                  </Link>
                ))}
                <div style={{ height: '1px', background: 'var(--border-light)' }} />
                <button
                  type="button"
                  onClick={() => { logout(); close(); }}
                  style={{ ...menuBtn, color: 'var(--accent-rose)', background: 'var(--accent-rose-bg)', border: '1px solid color-mix(in srgb, var(--accent-rose) 28%, transparent)' }}
                >
                  <LogOut size={18} style={{ flexShrink: 0 }} />
                  Sign Out
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
