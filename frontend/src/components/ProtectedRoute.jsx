import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { LoadingSpinner } from './FeedbackStates.jsx';

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner label="Verifying your session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="panel p-8">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-red-500/40 bg-red-500/10 text-red-400">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-white">Admin Access Required</h1>
          <p className="mt-2 text-sm text-gray-400">
            This page is restricted to administrators. Role permissions are enforced by the server.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
