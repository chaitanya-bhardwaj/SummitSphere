import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthContext } from './hooks/useAuthContext';

import Home from './pages/Home';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import PageLoader from './components/PageLoader';
import ErrorBoundary from './components/ErrorBoundary';

const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const TrekDetails = lazy(() => import('./pages/TrekDetails'));
const EditTrek = lazy(() => import('./pages/EditTrek'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const CreateTrek = lazy(() => import('./pages/CreateTrek'));
const TrekFinder = lazy(() => import('./pages/TrekFinder'));
const Trips = lazy(() => import('./pages/Trips'));
const TripPlanner = lazy(() => import('./pages/TripPlanner'));
const SharedTrip = lazy(() => import('./pages/SharedTrip'));
const Bookmarks = lazy(() => import('./pages/Bookmarks'));
const Profile = lazy(() => import('./pages/Profile'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const NotFound = lazy(() => import('./pages/NotFound'));

function App() {
  const { user, authReady } = useAuthContext();

  if (!authReady) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontWeight: 900, color: 'var(--accent-green)', letterSpacing: '-0.03em' }}>
            SummitSphere
          </div>
          <div style={{ marginTop: '12px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.2em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Loading trails…
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-root w-full">
      <Navbar />
      <ErrorBoundary>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/finder" element={<TrekFinder />} />
            <Route path="/trek/:id" element={<TrekDetails />} />
            <Route path="/treks/:id" element={<TrekDetails />} />
            <Route path="/plan/:trekId" element={<TripPlanner />} />
            <Route path="/trips" element={user ? <Trips /> : <Navigate to="/login" replace />} />
            <Route path="/trips/:tripId" element={user ? <TripPlanner /> : <Navigate to="/login" replace />} />
            <Route path="/shared/:key" element={<SharedTrip />} />
            <Route path="/create" element={user ? <CreateTrek /> : <Navigate to="/login" replace />} />
            <Route path="/bookmarks" element={user ? <Bookmarks /> : <Navigate to="/login" replace />} />
            <Route path="/profile" element={user ? <Profile /> : <Navigate to="/login" replace />} />
            <Route path="/edit-trek/:id" element={user ? <EditTrek /> : <Navigate to="/login" replace />} />
            <Route path="/login" element={!user ? <Login /> : <Navigate to="/" replace />} />
            <Route path="/signup" element={!user ? <Signup /> : <Navigate to="/" replace />} />
            <Route path="/forgot-password" element={!user ? <ForgotPassword /> : <Navigate to="/" replace />} />
            <Route path="/reset-password/:token" element={!user ? <ResetPassword /> : <Navigate to="/" replace />} />
            <Route path="/admin" element={user?.role === 'admin' ? <AdminDashboard /> : <Navigate to="/" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
      <MobileBottomNav />
    </div>
  );
}

export default App;
