import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-surface-muted pb-20 lg:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
        <div>
          <Logo />
          <p className="mt-2 max-w-xs text-xs text-gray-400">
            Real-time cricket scores, over predictions, fan chat and match intelligence.
          </p>
        </div>

        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-400" aria-label="Footer navigation">
          <Link to="/matches" className="hover:text-white">Live Matches</Link>
          <Link to="/predictions" className="hover:text-white">Predictions</Link>
          <Link to="/leaderboard" className="hover:text-white">Leaderboard</Link>
          <Link to="/ask-ai" className="hover:text-white">AI Assistant</Link>
          <Link to="/chat" className="hover:text-white">Fan Zone</Link>
        </nav>

        <p className="text-xs text-gray-500">
          © {new Date().getFullYear()} Krikbuzz Live
        </p>
      </div>
    </footer>
  );
}
