import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactElement;
  requireOrganizer?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireOrganizer = false,
}) => {
  const { isAuthenticated, isOrganizer, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
        <p className="text-sm text-slate-500 font-medium">Verifying authentication...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireOrganizer && !isOrganizer) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-rose-100 rounded-full flex items-center justify-center text-rose-600 mb-4 font-bold text-2xl">
          !
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Organizer Access Required</h2>
        <p className="text-slate-600 max-w-md mb-6">
          This area is restricted to verified event organizers. If you are an organizer, please sign in with your organizer credentials.
        </p>
        <Navigate to="/events" replace />
      </div>
    );
  }

  return children;
};
