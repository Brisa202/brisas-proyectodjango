import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from '../api/axios';

const AuthContext = createContext();

const getToken = () =>
  localStorage.getItem('access_token') || sessionStorage.getItem('access_token');

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();

  // ✅ Agregamos las rutas públicas correctas
  const isPublic = (pathname) =>
    pathname === '/login' ||
    pathname === '/' ||
    pathname === '/forgot-password' ||
    pathname.startsWith('/reset-password');

  const refreshProfile = async () => {
    try {
      const { data } = await axios.get('/api/perfil/');
      setProfile(data);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    ['access_token', 'refresh_token'].forEach((k) => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });
    setProfile(null);
    navigate('/login', { replace: true });
  };

  useEffect(() => {
    const pub = isPublic(location.pathname);
    const token = getToken();

    if (pub) {
      // 👈 Si la ruta es pública, no hacemos chequeos de token
      setLoading(false);
      return;
    }

    if (!token) {
      setProfile(null);
      setLoading(false);
      navigate('/login', { replace: true });
      return;
    }

    setLoading(true);
    refreshProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const isAdmin = useMemo(() => {
    if (!profile) return false;
    if (profile.is_superuser) return true;

    const groups = (profile.groups || []).map((g) => String(g).toLowerCase());
    const rolEfectivo = (profile.rol_efectivo || '').toLowerCase();

    return groups.includes('admin') || rolEfectivo === 'administrador';
  }, [profile]);

  const value = {
    profile,
    isAdmin,
    loading,
    refreshProfile,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);