import Projects from './pages/Projects';
import MyTasks from './pages/MyTasks';
import Admin from './pages/Admin';
import AdminProjects from './pages/AdminProjects';
import PersonalSettings from './pages/PersonalSettings';
import People from './pages/People';
import PersonProfile from './pages/PersonProfile';
import ChangePassword from './pages/ChangePassword';
import { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import BoardView from './pages/BoardView';
import BoardSettings from './pages/BoardSettings';
import { Loader2 } from 'lucide-react';

export default function App() {
  const { loadFromStorage, token } = useAuthStore();
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    loadFromStorage().finally(() => setInitialized(true));
  }, []);

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/projects" element={<ProtectedRoute><Projects /></ProtectedRoute>} />
      <Route path="/my-tasks" element={<ProtectedRoute><MyTasks /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
      <Route path="/admin/projects" element={<ProtectedRoute><AdminProjects /></ProtectedRoute>} />
      <Route path="/settings/profile" element={<ProtectedRoute><PersonalSettings key="profile" /></ProtectedRoute>} />
      <Route path="/settings/security" element={<ProtectedRoute><PersonalSettings key="security" /></ProtectedRoute>} />
      <Route path="/settings" element={<Navigate to="/settings/profile" replace />} />
      <Route path="/change-password" element={<ChangePassword />} />
      <Route path="/people" element={<ProtectedRoute><People /></ProtectedRoute>} />
      <Route path="/people/:id" element={<ProtectedRoute><PersonProfile /></ProtectedRoute>} />
      <Route path="/login" element={token ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={token ? <Navigate to="/" replace /> : <Register />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/boards/:id"
        element={
          <ProtectedRoute>
            <BoardView />
          </ProtectedRoute>
        }
      />
      <Route
        path="/boards/:id/settings"
        element={
          <ProtectedRoute>
            <BoardSettings />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
