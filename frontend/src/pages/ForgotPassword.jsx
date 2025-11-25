import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from '../api/axios';
import logo from '../assets/logo.png';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const navigate = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setLoading(true);

    try {
      await axios.post('/api/accounts/forgot-password/', {
  email: email,
      });
      setMsg('✅ Se ha enviado un enlace de restablecimiento a tu correo electrónico.');
    } catch (e) {
      const d = e?.response?.data;
      if (typeof d?.detail === 'string') {
        setErr(d.detail);
      } else if (typeof d?.email === 'object') {
        setErr(d.email[0]);
      } else {
        setErr('⚠️ No se pudo enviar el correo. Verifica tu email.');
      }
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
          <h2 className="login-title">Recuperar contraseña</h2>

          <form className="login-form" onSubmit={onSubmit}>
            <label className="underline-field">
              <input
                type="email"
                placeholder="Tu correo electrónico"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <div className="login-helper">
              <a 
                className="forgot" 
                href="#" 
                onClick={(e) => { 
                  e.preventDefault(); 
                  navigate('/login'); 
                }}
              >
                ← Volver al inicio de sesión
              </a>
            </div>

            <button className="pill-btn solid" disabled={loading}>
              {loading ? 'Enviando…' : 'Enviar enlace'}
            </button>

            {msg && <p className="login-success">{msg}</p>}
            {err && <p className="login-error">{err}</p>}
          </form>
        </div>
      </section>
    </main>
  );
}