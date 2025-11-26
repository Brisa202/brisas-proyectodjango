//frontend/src/pages/Resetpassword.jsx//
import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "../api/axios";
import logo from "../assets/logo.png";

export default function ResetPassword() {
  const { uid, token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");

    if (password !== confirmPassword) {
      setErr("⚠ Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      await axios.post(`/api/accounts/reset-password/${uid}/${token}/`, {
        new_password: password,
      });
      setMsg("✅ Contraseña restablecida correctamente.");
      setTimeout(() => navigate("/login"), 2000);
    } catch (error) {
      console.error(error.response?.data);
      setErr("⚠ Enlace inválido o expirado.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="stage">
      <section className="frame">
        <div className="frame-bg" />
        <div className="frame-overlay" />
        
        <div className="login-card">
          <img src={logo} alt="HP" className="login-logo" />
          <h2 className="login-title">Restablecer contraseña</h2>
          
          <form className="login-form" onSubmit={handleSubmit}>
            <label className="underline-field">
              <input
                type="password"
                placeholder="Nueva contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </label>
            <label className="underline-field">
              <input
                type="password"
                placeholder="Confirmar contraseña"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </label>
            <button className="pill-btn solid" disabled={loading}>
              {loading ? "Guardando..." : "Cambiar contraseña"}
            </button>
            {msg && <p className="login-success">{msg}</p>}
            {err && <p className="login-error">{err}</p>}
          </form>

          <a 
            className="login-footer-link" 
            href="#" 
            onClick={(e) => { 
              e.preventDefault(); 
              navigate("/login"); 
            }}
          >
            ← Volver al inicio de sesión
          </a>
        </div>
      </section>
    </main>
  );
}