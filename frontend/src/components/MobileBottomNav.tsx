import { Link, useLocation } from 'react-router-dom';
import { Bookmark, Calendar, Compass, Mountain, User } from 'lucide-react';
import { useAuthContext } from '../hooks/useAuthContext';

export default function MobileBottomNav() {
  const { pathname } = useLocation();
  const { user } = useAuthContext();

  const items = [
    { to: '/', label: 'Explore', icon: Mountain, active: pathname === '/' || pathname.startsWith('/trek') },
    { to: '/finder', label: 'Finder', icon: Compass, active: pathname === '/finder' },
    { to: user ? '/trips' : '/login', label: 'Trips', icon: Calendar, active: pathname.startsWith('/trips') || pathname.startsWith('/plan') },
    { to: user ? '/bookmarks' : '/login', label: 'Saved', icon: Bookmark, active: pathname === '/bookmarks' },
    { to: user ? '/profile' : '/login', label: user ? 'Profile' : 'Sign In', icon: User, active: pathname === '/profile' || pathname === '/login' },
  ];

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.label}
            to={item.to}
            aria-current={item.active ? 'page' : undefined}
            className={item.active ? 'active' : ''}
          >
            <Icon size={19} strokeWidth={item.active ? 2.4 : 1.9} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
