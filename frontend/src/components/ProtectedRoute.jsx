import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const getToken = () =>
  localStorage.getItem("access_token") || sessionStorage.getItem("access_token");

// Rutas públicas (no requieren autenticación)
const PUBLIC_ROUTES = ["/", "/login", "/forgot-password"];

export default function ProtectedRoute({ children }) {
  const { loading, profile } = useAuth();
  const location = useLocation();
  const token = getToken();

  // Si la ruta actual es pública, dejala pasar sin importar si hay token
  if (PUBLIC_ROUTES.includes(location.pathname)) {
    return children;
  }

  // Si no hay token → al login
  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Si todavía está cargando el perfil → no renderiza nada (o muestra loader)
  if (loading) {
    return null; // o <div className="loader" />
  }

  // Si hay token pero no perfil (token expirado, 401 previo, etc.) → login
  if (!profile) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Todo ok → muestra el contenido protegido
  return children;
}
