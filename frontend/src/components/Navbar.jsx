import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  Bot,
  Menu,
  MessageSquare,
  ShieldCheck,
  Target,
  Trophy,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useState } from 'react';
import Logo from './Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatch } from '../context/MatchContext.jsx';

const navLinks = [
  { to: '/matches', label: 'Live Matches', icon: Activity },
  { to: '/predictions', label: 'Predictions', icon: Target },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/ask-ai', label: 'AI Assistant', icon: Bot },
  { to: '/chat', label: 'Fan Zone', icon: MessageSquare },
];

export default function Navbar() {
  const { isAuthenticated, isAdmin, user } = useAuth();
  const { connectionStatus } = useMatch();
  const [menuOpen, setMenuOpen] = useState(false);

  const isLive = connectionStatus === 'live';
  const isReconnecting = connectionStatus === 'reconnecting';

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="shrink-0" aria-label="Krikbuzz Live Home">
          <Logo />
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {navLinks.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-cricket-soft text-cricket-hover'
                    : 'text-gray-300 hover:bg-surface-elevated hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-300'
                    : 'text-amber-400 hover:bg-amber-500/10'
                }`
              }
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Admin
            </NavLink>
          )}
        </nav>

        {/* Right section: connection + profile/auth */}
        <div className="flex items-center gap-2.5">
          <span
            className={`hidden items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold uppercase tracking-wide sm:inline-flex ${
              isLive
                ? 'border-cricket/30 bg-cricket-soft text-cricket-hover'
                : isReconnecting
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                  : 'border-red-500/30 bg-red-500/10 text-red-300'
            }`}
            role="status"
            aria-label={`Live feed status: ${connectionStatus}`}
          >
            {isLive ? (
              <Wifi className="h-3 w-3" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3 w-3" aria-hidden="true" />
            )}
            {isLive ? 'Connected' : isReconnecting ? 'Reconnecting' : 'Offline'}
          </span>

          {isAuthenticated ? (
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `hidden items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors lg:inline-flex ${
                  isActive
                    ? 'border-cricket/40 bg-cricket-soft text-white'
                    : 'border-line-strong bg-surface text-gray-200 hover:border-gray-500 hover:text-white'
                }`
              }
            >
              <User className="h-4 w-4 text-cricket" aria-hidden="true" />
              <span className="max-w-[120px] truncate">{user?.name || 'Profile'}</span>
            </NavLink>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/login" className="btn-ghost text-sm">
                Log in
              </Link>
              <Link to="/signup" className="btn-primary py-1.5 text-sm">
                Sign up
              </Link>
            </div>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-gray-200 hover:bg-surface-elevated lg:hidden"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down menu */}
      {menuOpen && (
        <nav
          className="border-t border-line bg-surface px-4 pb-4 pt-3 lg:hidden"
          aria-label="Mobile menu"
        >
          <div className="flex flex-col gap-1">
            {navLinks.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-cricket-soft text-cricket-hover'
                      : 'text-gray-200 hover:bg-surface-elevated'
                  }`
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
            <NavLink
              to="/profile"
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                  isActive
                    ? 'bg-cricket-soft text-cricket-hover'
                    : 'text-gray-200 hover:bg-surface-elevated'
                }`
              }
            >
              <User className="h-4 w-4" aria-hidden="true" />
              Profile
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/admin"
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'text-amber-400 hover:bg-amber-500/10'
                  }`
                }
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Admin Dashboard
              </NavLink>
            )}
          </div>

          {!isAuthenticated && (
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="btn-secondary w-full"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                onClick={() => setMenuOpen(false)}
                className="btn-primary w-full"
              >
                Sign up
              </Link>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
