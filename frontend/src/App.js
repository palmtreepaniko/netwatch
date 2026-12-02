import './assets/css/App.css';
import { Routes, Route, Navigate } from 'react-router-dom';
import AuthLayout from './layouts/auth';
import AdminLayout from './layouts/admin';
import { ChakraProvider, Center, Spinner } from '@chakra-ui/react';
import initialTheme from './theme/theme';
import { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';

function ProtectedAdmin({ theme, setTheme }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <Center minH="100vh"><Spinner size="xl" color="purple.500" /></Center>;
  }
  return user ? <AdminLayout theme={theme} setTheme={setTheme} /> : <Navigate to="/auth/sign-in/default" replace />;
}

export default function Main() {
  const [currentTheme, setCurrentTheme] = useState(initialTheme);
  return (
    <ChakraProvider theme={currentTheme}>
      <AuthProvider>
        <Routes>
          <Route path="auth/*" element={<AuthLayout />} />
          <Route path="admin/*" element={<ProtectedAdmin theme={currentTheme} setTheme={setCurrentTheme} />} />
          <Route path="/" element={<Navigate to="/admin/default" replace />} />
          <Route path="*" element={<Navigate to="/admin/default" replace />} />
        </Routes>
      </AuthProvider>
    </ChakraProvider>
  );
}
