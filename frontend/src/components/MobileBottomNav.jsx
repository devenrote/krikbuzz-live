import { NavLink } from 'react-router-dom';
import { Activity, Bot, MessageSquare, Target, Trophy } from 'lucide-react';

const mobileItems = [
  { to: '/live', label: 'Live', icon: Activity },
  { to: '/predictions', label: 'Predict', icon: Target },
  { to: '/leaderboard', label: 'Ranks', icon: Trophy },
  { to: '/ask-ai', label: 'Ask AI', icon: Bot },
  { to: '/chat', label: 'Fan Zone', icon: MessageSquare },
];

export default function MobileBottomNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/95 backdrop-blur-md lg:hidden"
      aria-label="Mobile quick navigation"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {mobileItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium transition-colors ${
                isActive ? 'text-cricket-hover' : 'text-gray-400 hover:text-gray-200'
              }`
            }
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
