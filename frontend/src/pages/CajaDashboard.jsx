// CajaDashboard.jsx - PARTE 1: Imports y Estados
import { useState, useEffect } from 'react';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Lock,
  Unlock,
  FileText,
  Clock,
  AlertCircle,
  RefreshCw,
  BarChart3,
  PieChart,
  User,
  Calendar,
  Eye,
  History,
  Calculator,
} from 'lucide-react';
import Layout from '../components/Layout';
import axios from '../api/axios';

const getBadgeClass = (tipo) => {
  return tipo === 'INGRESO'
    ? 'ent-badge ent-badge-entregado'
    : 'ent-badge ent-badge-no_entregado';
};

const getMetodoBadgeClass = (metodo) => {
  return metodo === 'EFECTIVO'
    ? 'ent-badge ent-badge-en_camino'
    : 'ent-badge ent-badge-pendiente';
};

export default function CajaDashboard() {
  // ============ ESTADOS CAJA ACTUAL ============
  const [activeTab, setActiveTab] = useState('actual');
  const [cajaAbierta, setCajaAbierta] = useState(null);
  const [movimientos, setMovimientos] = useState([]);
  const [resumen, setResumen] = useState({
    ingresos: 0,
    egresos: 0,
    balance: 0,
  });
  const [loading, setLoading] = useState(true);
  const [showAbrirModal, setShowAbrirModal] = useState(false);
  const [showCerrarModal, setShowCerrarModal] = useState(false);
  const [empleados, setEmpleados] = useState([]);

  const [formAbrir, setFormAbrir] = useState({
    empleado: '',
    balance_inicial: 0,
    notas: '',
  });

  const [formCerrar, setFormCerrar] = useState({
    balance_final: 0,
    notas: '',
  });

  // ============ ESTADOS HISTORIAL ============
  const [cajasCerradas, setCajasCerradas] = useState([]);
  const [loadingHistorial, setLoadingHistorial] = useState(false);
  const [cajaSeleccionada, setCajaSeleccionada] = useState(null);
  const [searchHistorial, setSearchHistorial] = useState('');

  // ============ CARGAR DATOS ============
  useEffect(() => {
    cargarDatos();
    if (activeTab === 'historial') {
      cargarHistorial();
    }
  }, [activeTab]);

  const cargarDatos = async () => {
    try {
      setLoading(true);

      // 1) Caja abierta
      try {
        const resCaja = await axios.get('/api/cajas/caja_abierta/');
        if (resCaja.data) {
          setCajaAbierta(resCaja.data);
        } else {
          setCajaAbierta(null);
        }
      } catch (error) {
        if (error.response?.status === 404) {
          setCajaAbierta(null);
        } else {
          console.error('Error cargando caja_abierta:', error);
        }
      }

      // 2) Movimientos del día
      try {
        const resMovs = await axios.get('/api/cajas/movimientos_hoy/');
        if (resMovs.data) {
          setMovimientos(resMovs.data.movimientos || []);
          setResumen(
            resMovs.data.resumen || {
              ingresos: 0,
              egresos: 0,
              balance: 0,
            }
          );
        }
      } catch (error) {
        console.error('Error cargando movimientos_hoy:', error);
      }

      // 3) Empleados disponibles
      try {
        const resEmpleados = await axios.get('/api/gestion-empleados/');
        
        if (Array.isArray(resEmpleados.data)) {
          const empleadosActivos = resEmpleados.data.filter(emp => emp.activo === true);
          setEmpleados(empleadosActivos);
        } else {
          setEmpleados([]);
        }
      } catch (error) {
        console.error('❌ Error cargando empleados:', error);
        setEmpleados([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const cargarHistorial = async () => {
    try {
      setLoadingHistorial(true);
      const res = await axios.get('/api/cajas/historial/');
      const data = Array.isArray(res.data) ? res.data : res.data.results || [];
      setCajasCerradas(data);
    } catch (error) {
      console.error('Error cargando historial:', error);
      setCajasCerradas([]);
    } finally {
      setLoadingHistorial(false);
    }
  };

  const abrirCaja = async (e) => {
    e.preventDefault();

    if (!formAbrir.empleado) {
      alert('Debes seleccionar un empleado responsable.');
      return;
    }

    try {
      const payload = {
        empleado: parseInt(formAbrir.empleado, 10),
        balance_inicial: parseFloat(formAbrir.balance_inicial) || 0,
        notas: formAbrir.notas || '',
      };

      await axios.post('/api/cajas/', payload);
      setShowAbrirModal(false);
      setFormAbrir({ empleado: '', balance_inicial: 0, notas: '' });
      cargarDatos();
    } catch (error) {
      console.error('Error completo al abrir caja:', error.response?.data);
      alert(error.response?.data?.error || 'Error al abrir caja');
    }
  };

  const cerrarCaja = async (e) => {
    e.preventDefault();
    try {
      await axios.post(
        `/api/cajas/${cajaAbierta.id_caja}/cerrar_caja/`,
        formCerrar
      );
      setShowCerrarModal(false);
      setFormCerrar({ balance_final: 0, notas: '' });
      cargarDatos();
    } catch (error) {
      console.error('Error al cerrar caja:', error);
      alert(error.response?.data?.error || 'Error al cerrar caja');
    }
  };

  const calcularDiferencia = () => {
    const diff =
      formCerrar.balance_final -
      (cajaAbierta?.balance_efectivo_teorico || 0);
    if (diff > 0) {
      return {
        texto: `+$${Math.abs(diff).toLocaleString('es-AR', {
          minimumFractionDigits: 2,
        })} (Sobrante)`,
        color: '#16a34a',
      };
    } else if (diff < 0) {
      return {
        texto: `-$${Math.abs(diff).toLocaleString('es-AR', {
          minimumFractionDigits: 2,
        })} (Faltante)`,
        color: '#dc2626',
      };
    }
    return {
      texto: '✓ Sin diferencias - Cuadrado perfecto',
      color: '#16a34a',
    };
  };

  function formatFecha(f) {
    if (!f) return '-';
    const d = new Date(f);
    if (Number.isNaN(d.getTime())) return f;
    return d.toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  const cajasFiltradas = cajasCerradas.filter((caja) => {
    if (!searchHistorial.trim()) return true;
    const s = searchHistorial.toLowerCase();
    const empleado = (caja.empleado_nombre || '').toLowerCase();
    const id = String(caja.id_caja || '');
    return empleado.includes(s) || id.includes(s);
  });

  const statsHistorial = {
    totalCajas: cajasFiltradas.length,
    totalIngresos: cajasFiltradas.reduce((sum, c) => sum + (c.total_ingresos || 0), 0),
    totalEgresos: cajasFiltradas.reduce((sum, c) => sum + (c.total_egresos || 0), 0),
    promedioPorCaja: cajasFiltradas.length > 0 
      ? cajasFiltradas.reduce((sum, c) => sum + (c.balance_total_teorico || 0), 0) / cajasFiltradas.length 
      : 0,
  };
  // =========================
  //  Gráfico Arqueo (Barras)
  // =========================
  const ArqueoChart = () => {
    const inicial_ef = cajaAbierta?.monto_inicial_efectivo || 0;
    const inicial_tr = cajaAbierta?.monto_inicial_transferencia || 0;
    const actual_ef = cajaAbierta?.balance_efectivo_teorico || 0;
    const actual_tr = cajaAbierta?.balance_transferencia_teorico || 0;

    const max = Math.max(inicial_ef, inicial_tr, actual_ef, actual_tr, 100);

    return (
      <div
        style={{
          background: 'white',
          borderRadius: '16px',
          padding: '24px',
          border: '1px solid #e2e8f0',
        }}
      >
        <h3
          style={{
            fontSize: '18px',
            fontWeight: 'bold',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <BarChart3 size={20} color="#3b82f6" />
          Arqueo de Caja
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* EFECTIVO */}
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '8px',
              }}
            >
              <span
                style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#64748b',
                }}
              >
                Efectivo
              </span>
              <span
                style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#16a34a',
                }}
              >
                ${actual_ef.toLocaleString('es-AR', {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'center',
                marginBottom: '8px',
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: '40px',
                  background: '#f1f5f9',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: `${(inicial_ef / max) * 100}%`,
                    height: '100%',
                    background: '#94a3b8',
                    transition: 'width 0.5s ease',
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    left: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: '12px',
                    color: '#1e293b',
                    fontWeight: '600',
                  }}
                >
                  Inicial: ${inicial_ef.toLocaleString('es-AR', {
                    minimumFractionDigits: 0,
                  })}
                </span>
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: '40px',
                  background: '#f1f5f9',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: `${(actual_ef / max) * 100}%`,
                    height: '100%',
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    transition: 'width 0.5s ease',
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    left: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: '12px',
                    color: actual_ef > 0 ? 'white' : '#1e293b',
                    fontWeight: '600',
                    textShadow: actual_ef > 0 ? '0 1px 2px rgba(0,0,0,0.3)' : 'none',
                  }}
                >
                  Actual: ${actual_ef.toLocaleString('es-AR', {
                    minimumFractionDigits: 0,
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* TRANSFERENCIAS */}
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '8px',
              }}
            >
              <span
                style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#64748b',
                }}
              >
                Transferencias
              </span>
              <span
                style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#2563eb',
                }}
              >
                ${actual_tr.toLocaleString('es-AR', {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'center',
                marginBottom: '8px',
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: '40px',
                  background: '#f1f5f9',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: `${(inicial_tr / max) * 100}%`,
                    height: '100%',
                    background: '#94a3b8',
                    transition: 'width 0.5s ease',
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    left: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: '12px',
                    color: '#1e293b',
                    fontWeight: '600',
                  }}
                >
                  Inicial: ${inicial_tr.toLocaleString('es-AR', {
                    minimumFractionDigits: 0,
                  })}
                </span>
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: '40px',
                  background: '#f1f5f9',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: `${(actual_tr / max) * 100}%`,
                    height: '100%',
                    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                    transition: 'width 0.5s ease',
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    left: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: '12px',
                    color: actual_tr > 0 ? 'white' : '#1e293b',
                    fontWeight: '600',
                    textShadow: actual_tr > 0 ? '0 1px 2px rgba(0,0,0,0.3)' : 'none',
                  }}
                >
                  Actual: ${actual_tr.toLocaleString('es-AR', {
                    minimumFractionDigits: 0,
                  })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // =========================
  //   Gráfico de Torta
  // =========================
  const PieChartComponent = () => {
    const efectivo = cajaAbierta?.balance_efectivo_teorico || 0;
    const transferencia = cajaAbierta?.balance_transferencia_teorico || 0;
    const total = efectivo + transferencia;

    const porcentajeEfectivo = total > 0 ? (efectivo / total) * 100 : 50;
    const porcentajeTransferencia = total > 0 ? (transferencia / total) * 100 : 50;

    return (
      <div
        style={{
          background: 'white',
          borderRadius: '16px',
          padding: '24px',
          border: '1px solid #e2e8f0',
        }}
      >
        <h3
          style={{
            fontSize: '18px',
            fontWeight: 'bold',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <PieChart size={20} color="#3b82f6" />
          Distribución Efectivo vs Transferencias
        </h3>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '24px',
          }}
        >
          <div style={{ position: 'relative', width: '200px', height: '200px' }}>
            <svg
              width="200"
              height="200"
              viewBox="0 0 200 200"
              style={{ transform: 'rotate(-90deg)' }}
            >
              <circle
                cx="100"
                cy="100"
                r="80"
                fill="none"
                stroke="#10b981"
                strokeWidth="40"
                strokeDasharray={`${porcentajeEfectivo * 5.03} 503`}
              />
              <circle
                cx="100"
                cy="100"
                r="80"
                fill="none"
                stroke="#3b82f6"
                strokeWidth="40"
                strokeDasharray={`${porcentajeTransferencia * 5.03} 503`}
                strokeDashoffset={`-${porcentajeEfectivo * 5.03}`}
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: '24px',
                  fontWeight: 'bold',
                  color: '#1e293b',
                }}
              >
                ${total.toLocaleString('es-AR', {
                  minimumFractionDigits: 0,
                })}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>Total</div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              width: '100%',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px',
                background: '#f0fdf4',
                borderRadius: '8px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    background: '#10b981',
                  }}
                />
                <span
                  style={{
                    fontSize: '14px',
                    fontWeight: '600',
                    color: '#166534',
                  }}
                >
                  Efectivo
                </span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div
                  style={{
                    fontSize: '16px',
                    fontWeight: 'bold',
                    color: '#16a34a',
                  }}
                >
                  ${efectivo.toLocaleString('es-AR', {
                    minimumFractionDigits: 2,
                  })}
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#166534',
                  }}
                >
                  {porcentajeEfectivo.toFixed(1)}%
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px',
                background: '#eff6ff',
                borderRadius: '8px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    background: '#3b82f6',
                  }}
                />
                <span
                  style={{
                    fontSize: '14px',
                    fontWeight: '600',
                    color: '#1e3a8a',
                  }}
                >
                  Transferencias
                </span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div
                  style={{
                    fontSize: '16px',
                    fontWeight: 'bold',
                    color: '#2563eb',
                  }}
                >
                  ${transferencia.toLocaleString('es-AR', {
                    minimumFractionDigits: 2,
                  })}
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#1e3a8a',
                  }}
                >
                  {porcentajeTransferencia.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };
  // =========================
  //       RENDER
  // =========================
  return (
    <Layout title="Sistema de Caja">
      <div className="ent-card" style={{ background: '#FFFFFF' }}>
        <div className="ent-header">
          <div className="ent-header-title">
            <h2 style={{ color: '#212121' }}>Gestión de Caja</h2>
            <p style={{ color: '#757575' }}>
              Gestión de ingresos, egresos, garantías y señas
            </p>
          </div>

          <div className="ent-toolbar">
            <button
              className="ent-refresh"
              onClick={() => {
                cargarDatos();
                if (activeTab === 'historial') cargarHistorial();
              }}
              disabled={loading || loadingHistorial}
              style={{
                background: '#FAFAFA',
                border: '1px solid #E0E0E0',
                color: '#3b82f6',
                borderRadius: 8,
                padding: '8px 12px',
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={16} />
            </button>

            {cajaAbierta ? (
              <button
                className="ent-new-btn"
                style={{
                  background: 'linear-gradient(135deg, #ef4444 0%, #f97316 100%)',
                }}
                onClick={() => setShowCerrarModal(true)}
              >
                <Lock size={18} />
                Cerrar Caja
              </button>
            ) : (
              <button
                className="ent-new-btn"
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                }}
                onClick={() => setShowAbrirModal(true)}
              >
                <Unlock size={18} />
                Abrir Caja
              </button>
            )}
          </div>
        </div>

        {/* PESTAÑAS */}
        <div
          style={{
            display: 'flex',
            gap: 8,
            marginBottom: 24,
            borderBottom: '2px solid #E0E0E0',
          }}
        >
          <button
            onClick={() => setActiveTab('actual')}
            style={{
              padding: '12px 24px',
              background: activeTab === 'actual' ? '#E3F2FD' : 'transparent',
              border: 'none',
              borderBottom:
                activeTab === 'actual' ? '3px solid #3b82f6' : '3px solid transparent',
              color: activeTab === 'actual' ? '#1e40af' : '#757575',
              fontWeight: 600,
              fontSize: 15,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'all 0.2s',
            }}
          >
            <DollarSign size={18} />
            Caja Actual
          </button>

          <button
            onClick={() => setActiveTab('historial')}
            style={{
              padding: '12px 24px',
              background: activeTab === 'historial' ? '#F3E5F5' : 'transparent',
              border: 'none',
              borderBottom:
                activeTab === 'historial' ? '3px solid #9c27b0' : '3px solid transparent',
              color: activeTab === 'historial' ? '#6a1b9a' : '#757575',
              fontWeight: 600,
              fontSize: 15,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'all 0.2s',
            }}
          >
            <History size={18} />
            Historial de Cajas
            <span
              style={{
                background: activeTab === 'historial' ? '#9c27b0' : '#E0E0E0',
                color: activeTab === 'historial' ? '#FFF' : '#757575',
                padding: '2px 8px',
                borderRadius: 12,
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {cajasCerradas.length}
            </span>
          </button>
        </div>

        {/* ========== PESTAÑA CAJA ACTUAL ========== */}
        {activeTab === 'actual' && (
          <>
            {loading ? (
              <div style={{ textAlign: 'center', padding: '40px' }}>
                <RefreshCw size={20} className="spin" color="#3b82f6" />
                <span style={{ fontSize: 15, fontWeight: 500, marginLeft: 12 }}>
                  Cargando datos de caja...
                </span>
              </div>
            ) : !cajaAbierta ? (
              <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <div
                  style={{
                    width: '80px',
                    height: '80px',
                    background: '#f1f5f9',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 20px',
                  }}
                >
                  <Lock size={40} color="#94a3b8" />
                </div>
                <h3
                  style={{
                    fontSize: '20px',
                    marginBottom: '10px',
                    color: '#1e293b',
                  }}
                >
                  No hay caja abierta
                </h3>
                <p
                  style={{
                    color: '#64748b',
                    marginBottom: '24px',
                  }}
                >
                  Debes abrir una caja para comenzar a registrar movimientos
                </p>
                <button
                  className="ent-new-btn"
                  style={{
                    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                  }}
                  onClick={() => setShowAbrirModal(true)}
                >
                  Abrir Caja Ahora
                </button>
              </div>
            ) : (
              <>
                {/* Cards de resumen */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                    gap: '20px',
                    marginBottom: '24px',
                  }}
                >
                  <div
                    style={{
                      background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                      borderRadius: '16px',
                      padding: '24px',
                      color: 'white',
                      boxShadow: '0 4px 6px rgba(59, 130, 246, 0.2)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        marginBottom: '12px',
                      }}
                    >
                      <div
                        style={{
                          background: 'rgba(255,255,255,0.2)',
                          padding: '8px',
                          borderRadius: '8px',
                        }}
                      >
                        <DollarSign size={24} />
                      </div>
                      <span style={{ opacity: 0.9, fontSize: '14px' }}>
                        Balance Actual
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: '32px',
                        fontWeight: 'bold',
                        margin: 0,
                      }}
                    >
                      ${(cajaAbierta.balance_total_teorico || 0).toLocaleString(
                        'es-AR',
                        { minimumFractionDigits: 2 }
                      )}
                    </p>
                  </div>

                  <div
                    style={{
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      borderRadius: '16px',
                      padding: '24px',
                      color: 'white',
                      boxShadow: '0 4px 6px rgba(16, 185, 129, 0.2)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        marginBottom: '12px',
                      }}
                    >
                      <div
                        style={{
                          background: 'rgba(255,255,255,0.2)',
                          padding: '8px',
                          borderRadius: '8px',
                        }}
                      >
                        <TrendingUp size={24} />
                      </div>
                      <span style={{ opacity: 0.9, fontSize: '14px' }}>
                        Ingresos
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: '32px',
                        fontWeight: 'bold',
                        margin: 0,
                      }}
                    >
                      ${(cajaAbierta.total_ingresos || 0).toLocaleString('es-AR', {
                        minimumFractionDigits: 2,
                      })}
                    </p>
                  </div>

                  <div
                    style={{
                      background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                      borderRadius: '16px',
                      padding: '24px',
                      color: 'white',
                      boxShadow: '0 4px 6px rgba(239, 68, 68, 0.2)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        marginBottom: '12px',
                      }}
                    >
                      <div
                        style={{
                          background: 'rgba(255,255,255,0.2)',
                          padding: '8px',
                          borderRadius: '8px',
                        }}
                      >
                        <TrendingDown size={24} />
                      </div>
                      <span style={{ opacity: 0.9, fontSize: '14px' }}>
                        Egresos
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: '32px',
                        fontWeight: 'bold',
                        margin: 0,
                      }}
                    >
                      ${Math.abs(parseFloat(cajaAbierta.total_egresos) || 0).toLocaleString('es-AR', {
                        minimumFractionDigits: 2,
                      })}
                    </p>
                  </div>

                  <div
                    style={{
                      background: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
                      borderRadius: '16px',
                      padding: '24px',
                      color: 'white',
                      boxShadow: '0 4px 6px rgba(236, 72, 153, 0.2)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        marginBottom: '12px',
                      }}
                    >
                      <div
                        style={{
                          background: 'rgba(255,255,255,0.2)',
                          padding: '8px',
                          borderRadius: '8px',
                        }}
                      >
                        <DollarSign size={24} />
                      </div>
                      <span style={{ opacity: 0.9, fontSize: '14px' }}>
                        Saldo
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: '32px',
                        fontWeight: 'bold',
                        margin: 0,
                      }}
                    >
                      ${(
                        (cajaAbierta.total_ingresos || 0) -
                        (cajaAbierta.total_egresos || 0)
                      ).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>

                {/* Gráficos */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))',
                    gap: '20px',
                    marginBottom: '24px',
                  }}
                >
                  <ArqueoChart />
                  <PieChartComponent />
                </div>

                {/* Tabla de movimientos */}
                <div style={{ marginTop: '24px' }}>
                  <h3
                    style={{
                      fontSize: '18px',
                      fontWeight: 'bold',
                      marginBottom: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <FileText size={20} color="#3b82f6" />
                    Movimientos de Hoy
                  </h3>

                  <table className="ent-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Tipo</th>
                        <th>Categoría</th>
                        <th>Método</th>
                        <th>Descripción</th>
                        <th style={{ textAlign: 'right' }}>Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movimientos.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            style={{
                              textAlign: 'center',
                              padding: '40px',
                            }}
                          >
                            No hay movimientos registrados
                          </td>
                        </tr>
                      ) : (
                        movimientos.map((mov) => (
                          <tr key={mov.id}>
                            <td>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                }}
                              >
                                <Clock size={14} color="#94a3b8" />
                                <span style={{ fontSize: '13px' }}>
                                  {new Date(mov.fecha).toLocaleString('es-AR', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            </td>
                            <td>
                              <span className={getBadgeClass(mov.tipo)}>
                                {mov.tipo}
                              </span>
                            </td>
                            <td>{mov.categoria}</td>
                            <td>
                              <span className={getMetodoBadgeClass(mov.metodo_pago)}>
                                {mov.metodo_pago}
                              </span>
                            </td>
                            <td
                              style={{
                                fontSize: '13px',
                                color: '#64748b',
                              }}
                            >
                              {mov.descripcion}
                            </td>
                            <td
                              style={{
                                textAlign: 'right',
                                fontWeight: 'bold',
                                color: mov.tipo === 'INGRESO' ? '#16a34a' : '#dc2626',
                              }}
                            >
                              {mov.tipo === 'INGRESO' ? '+' : '-'}$
                              {Math.abs(mov.monto).toLocaleString('es-AR', {
                                minimumFractionDigits: 2,
                              })}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
        {/* ========== PESTAÑA HISTORIAL ========== */}
        {activeTab === 'historial' && (
          <>
            {/* Estadísticas del Historial */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: 16,
                marginBottom: 24,
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(135deg, #FFD54F 0%, #FFA726 100%)',
                  borderRadius: 12,
                  padding: 20,
                  color: '#000',
                  boxShadow: '0 4px 12px rgba(255,213,79,0.3)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <div style={{ background: 'rgba(0,0,0,0.1)', padding: 6, borderRadius: 6 }}>
                    <FileText size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Total Cajas</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: 'bold', margin: 0 }}>
                  {statsHistorial.totalCajas}
                </p>
              </div>

              <div
                style={{
                  background: 'linear-gradient(135deg, #81C784 0%, #66BB6A 100%)',
                  borderRadius: 12,
                  padding: 20,
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(129,199,132,0.3)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <div style={{ background: 'rgba(255,255,255,0.25)', padding: 6, borderRadius: 6 }}>
                    <TrendingUp size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>Ingresos Totales</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: 'bold', margin: 0 }}>
                  ${statsHistorial.totalIngresos.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                </p>
              </div>

              <div
                style={{
                  background: 'linear-gradient(135deg, #EF5350 0%, #E53935 100%)',
                  borderRadius: 12,
                  padding: 20,
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(239,83,80,0.3)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <div style={{ background: 'rgba(255,255,255,0.25)', padding: 6, borderRadius: 6 }}>
                    <TrendingDown size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>Egresos Totales</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: 'bold', margin: 0 }}>
                  ${statsHistorial.totalEgresos.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                </p>
              </div>

              <div
                style={{
                  background: 'linear-gradient(135deg, #9FA8DA 0%, #7986CB 100%)',
                  borderRadius: 12,
                  padding: 20,
                  color: 'white',
                  boxShadow: '0 4px 12px rgba(159,168,218,0.3)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <div style={{ background: 'rgba(255,255,255,0.25)', padding: 6, borderRadius: 6 }}>
                    <Calculator size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>Promedio por Caja</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: 'bold', margin: 0 }}>
                  ${statsHistorial.promedioPorCaja.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            {/* Buscador */}
            <div style={{ position: 'relative', marginBottom: 16 }}>
              <input
                type="text"
                placeholder="Buscar por empleado o número de caja..."
                value={searchHistorial}
                onChange={(e) => setSearchHistorial(e.target.value)}
                style={{
                  padding: '12px 12px 12px 42px',
                  borderRadius: 10,
                  border: '1px solid #E0E0E0',
                  fontSize: 14,
                  width: '100%',
                  background: '#F3E5F5',
                }}
              />
            </div>

            {/* Lista de Cajas Cerradas */}
            {loadingHistorial ? (
              <div style={{ textAlign: 'center', padding: 60 }}>
                <RefreshCw size={20} className="spin" color="#9c27b0" />
                <span style={{ fontSize: 15, fontWeight: 500, marginLeft: 12 }}>
                  Cargando historial...
                </span>
              </div>
            ) : cajasFiltradas.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 60 }}>
                <History size={48} color="#E0E0E0" />
                <p style={{ margin: 0, fontWeight: 600, color: '#212121', fontSize: 16 }}>
                  No hay cajas cerradas
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {cajasFiltradas.map((caja) => {
                  const diferenciaTotalEfectivo = (caja.diferencia_efectivo || 0);
                  const diferenciaTotalTransf = (caja.diferencia_transferencia || 0);
                  const hayDiferencia = diferenciaTotalEfectivo !== 0 || diferenciaTotalTransf !== 0;

                  return (
                    <div
                      key={caja.id_caja}
                      style={{
                        background: 'linear-gradient(135deg, #F3E5F5 0%, #E1BEE7 100%)',
                        border: '2px solid #CE93D8',
                        borderRadius: 12,
                        padding: 24,
                        transition: 'all 0.3s',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'translateX(4px)';
                        e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.1)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateX(0)';
                        e.currentTarget.style.boxShadow = 'none';
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          marginBottom: 20,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 20, fontWeight: 'bold', color: '#4A148C', marginBottom: 6 }}>
                            Caja #{caja.id_caja}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#757575', fontSize: 13 }}>
                            <User size={14} />
                            <span style={{ fontWeight: 500 }}>{caja.empleado_nombre || '-'}</span>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div
                            style={{
                              fontSize: 28,
                              fontWeight: 'bold',
                              color: '#6a1b9a',
                              marginBottom: 4,
                            }}
                          >
                            ${(caja.balance_total_teorico || 0).toLocaleString('es-AR', {
                              minimumFractionDigits: 2,
                            })}
                          </div>
                          <div
                            style={{
                              display: 'inline-block',
                              background: '#9c27b0',
                              color: 'white',
                              padding: '4px 12px',
                              borderRadius: 6,
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            CERRADA
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                          gap: 20,
                          marginBottom: 16,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 11, color: '#9E9E9E', fontWeight: 600, marginBottom: 6, textTransform: 'uppercase' }}>
                            <Calendar size={12} style={{ display: 'inline', marginRight: 4 }} />
                            Fecha Apertura
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: '#212121' }}>
                            {formatFecha(caja.fecha_apertura)}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: '#9E9E9E', fontWeight: 600, marginBottom: 6, textTransform: 'uppercase' }}>
                            <Calendar size={12} style={{ display: 'inline', marginRight: 4 }} />
                            Fecha Cierre
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: '#212121' }}>
                            {formatFecha(caja.fecha_cierre)}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: '#9E9E9E', fontWeight: 600, marginBottom: 6, textTransform: 'uppercase' }}>
                            <TrendingUp size={12} style={{ display: 'inline', marginRight: 4 }} />
                            Ingresos
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: '#16a34a' }}>
                            ${(caja.total_ingresos || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: '#9E9E9E', fontWeight: 600, marginBottom: 6, textTransform: 'uppercase' }}>
                            <TrendingDown size={12} style={{ display: 'inline', marginRight: 4 }} />
                            Egresos
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: '#dc2626' }}>
                            ${Math.abs(parseFloat(caja.total_egresos) || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                      </div>

                      {hayDiferencia && (
                        <div
                          style={{
                            background: diferenciaTotalEfectivo < 0 || diferenciaTotalTransf < 0 ? '#fee2e2' : '#dcfce7',
                            padding: 12,
                            borderRadius: 8,
                            marginBottom: 12,
                            border: `1px solid ${diferenciaTotalEfectivo < 0 || diferenciaTotalTransf < 0 ? '#fecaca' : '#bbf7d0'}`,
                          }}
                        >
                          <div style={{ fontSize: 11, color: '#9E9E9E', fontWeight: 600, marginBottom: 4, textTransform: 'uppercase' }}>
                            Diferencias
                          </div>
                          <div style={{ fontSize: 13, color: '#424242' }}>
                            Efectivo: <strong style={{ color: diferenciaTotalEfectivo < 0 ? '#dc2626' : '#16a34a' }}>
                              {diferenciaTotalEfectivo >= 0 ? '+' : ''}${diferenciaTotalEfectivo.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                            </strong>
                            {' | '}
                            Transferencia: <strong style={{ color: diferenciaTotalTransf < 0 ? '#dc2626' : '#16a34a' }}>
                              {diferenciaTotalTransf >= 0 ? '+' : ''}${diferenciaTotalTransf.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                            </strong>
                          </div>
                        </div>
                      )}

                      <button
                        onClick={() => setCajaSeleccionada(caja)}
                        style={{
                          width: '100%',
                          background: 'linear-gradient(135deg, #9FA8DA 0%, #7986CB 100%)',
                          color: 'white',
                          border: 'none',
                          padding: '10px 16px',
                          borderRadius: 8,
                          fontSize: 14,
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                        }}
                      >
                        <Eye size={16} />
                        Ver Detalle Completo
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* ========== MODAL ABRIR CAJA ========== */}
      {showAbrirModal && (
        <>
          <div
            className="modal-overlay"
            onClick={() => setShowAbrirModal(false)}
            style={{ zIndex: 999 }}
          />
          <div
            className="modal"
            style={{
              maxWidth: '500px',
              zIndex: 1000,
              position: 'fixed',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'white',
              borderRadius: '16px',
              padding: '24px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
            }}
          >
            <h3
              style={{
                marginTop: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Unlock size={24} color="#10b981" />
              Abrir Caja
            </h3>

            <form onSubmit={abrirCaja}>
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                  }}
                >
                  Empleado Responsable *
                </label>
                <select
                  value={formAbrir.empleado}
                  onChange={(e) =>
                    setFormAbrir({
                      ...formAbrir,
                      empleado: e.target.value,
                    })
                  }
                  required
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '14px',
                  }}
                >
                  <option value="">Seleccionar empleado</option>
                  {empleados.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.nombre_completo
                        ? emp.nombre_completo
                        : `${emp.nombre} ${emp.apellido}`}
                      {emp.rol && ` - ${emp.rol}`}
                    </option>
                  ))}
                </select>

                {!loading && empleados.length === 0 && (
                  <p
                    style={{
                      marginTop: '8px',
                      fontSize: '13px',
                      color: '#f97316',
                    }}
                  >
                    No hay empleados activos para seleccionar. Verificá la
                    pantalla <strong>Empleados</strong> y los roles/estados.
                  </p>
                )}
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                  }}
                >
                  Balance Inicial (Efectivo)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formAbrir.balance_inicial}
                  onChange={(e) =>
                    setFormAbrir({
                      ...formAbrir,
                      balance_inicial: e.target.value,
                    })
                  }
                  placeholder="0.00"
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '14px',
                  }}
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label
                  style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                  }}
                >
                  Notas (Opcional)
                </label>
                <textarea
                  value={formAbrir.notas}
                  onChange={(e) =>
                    setFormAbrir({
                      ...formAbrir,
                      notas: e.target.value,
                    })
                  }
                  placeholder="Observaciones adicionales..."
                  rows={3}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '14px',
                    resize: 'vertical',
                  }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  justifyContent: 'flex-end',
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowAbrirModal(false)}
                  style={{
                    padding: '10px 20px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    background: 'white',
                    cursor: 'pointer',
                    fontWeight: '600',
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={empleados.length === 0}
                  style={{
                    padding: '10px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    background:
                      'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: 'white',
                    cursor: empleados.length === 0 ? 'not-allowed' : 'pointer',
                    fontWeight: '600',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    opacity: empleados.length === 0 ? 0.5 : 1,
                  }}
                >
                  <Unlock size={18} />
                  Abrir Caja
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {/* ========== MODAL CERRAR CAJA ========== */}
      {showCerrarModal && cajaAbierta && (
        <>
          <div
            className="modal-overlay"
            onClick={() => setShowCerrarModal(false)}
            style={{ zIndex: 999 }}
          />
          <div
            className="modal"
            style={{
              maxWidth: '600px',
              zIndex: 1000,
              position: 'fixed',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'white',
              borderRadius: '16px',
              padding: '24px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
            }}
          >
            <h3
              style={{
                marginTop: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Lock size={24} color="#ef4444" />
              Cerrar Caja
            </h3>

            <div
              style={{
                background: '#f8fafc',
                padding: '16px',
                borderRadius: '12px',
                marginBottom: '20px',
                border: '1px solid #e2e8f0',
              }}
            >
              <h4
                style={{
                  marginTop: 0,
                  fontSize: '14px',
                  color: '#64748b',
                  marginBottom: '12px',
                }}
              >
                Resumen del Día
              </h4>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                  fontSize: '14px',
                }}
              >
                <div>
                  <span style={{ color: '#64748b' }}>Balance Inicial:</span>
                  <div
                    style={{
                      fontWeight: 'bold',
                      marginTop: '4px',
                    }}
                  >
                     ${(cajaAbierta.monto_inicial_efectivo || 0).toLocaleString('es-AR', {
    minimumFractionDigits: 2,
  })}
                  </div>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Total Ingresos:</span>
                  <div
                    style={{
                      fontWeight: 'bold',
                      color: '#16a34a',
                      marginTop: '4px',
                    }}
                  >
                    +${(cajaAbierta.total_ingresos || 0).toLocaleString(
                      'es-AR',
                      { minimumFractionDigits: 2 }
                    )}
                  </div>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Total Egresos:</span>
                  <div
                    style={{
                      fontWeight: 'bold',
                      color: '#dc2626',
                      marginTop: '4px',
                    }}
                  >
                    ${Math.abs(parseFloat(cajaAbierta.total_egresos) || 0).toLocaleString('es-AR', {
                      minimumFractionDigits: 2,
                    })}
                  </div>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Balance Esperado:</span>
                  <div
                    style={{
                      fontWeight: 'bold',
                      color: '#3b82f6',
                      marginTop: '4px',
                    }}
                  >
                    ${(cajaAbierta.balance_efectivo_teorico || 0).toLocaleString(
                      'es-AR',
                      { minimumFractionDigits: 2 }
                    )}
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={cerrarCaja}>
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                  }}
                >
                  Balance Final Real (Efectivo) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formCerrar.balance_final}
                  onChange={(e) =>
                    setFormCerrar({
                      ...formCerrar,
                      balance_final: e.target.value,
                    })
                  }
                  required
                  placeholder="Ingresá el monto real contado"
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '14px',
                  }}
                />
              </div>

              {formCerrar.balance_final > 0 && (
                <div
                  style={{
                    background:
                      calcularDiferencia().color === '#dc2626'
                        ? '#fee2e2'
                        : '#dcfce7',
                    padding: '12px',
                    borderRadius: '8px',
                    marginBottom: '16px',
                    border: `1px solid ${
                      calcularDiferencia().color === '#dc2626'
                        ? '#fecaca'
                        : '#bbf7d0'
                    }`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <AlertCircle
                      size={18}
                      color={calcularDiferencia().color}
                    />
                    <span
                      style={{
                        fontWeight: 'bold',
                        color: calcularDiferencia().color,
                        fontSize: '14px',
                      }}
                    >
                      {calcularDiferencia().texto}
                    </span>
                  </div>
                </div>
              )}

              <div style={{ marginBottom: '20px' }}>
                <label
                  style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                  }}
                >
                  Notas de Cierre (Opcional)
                </label>
                <textarea
                  value={formCerrar.notas}
                  onChange={(e) =>
                    setFormCerrar({
                      ...formCerrar,
                      notas: e.target.value,
                    })
                  }
                  placeholder="Observaciones del cierre, diferencias encontradas, etc."
                  rows={3}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '14px',
                    resize: 'vertical',
                  }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  justifyContent: 'flex-end',
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowCerrarModal(false)}
                  style={{
                    padding: '10px 20px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    background: 'white',
                    cursor: 'pointer',
                    fontWeight: '600',
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '10px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    background:
                      'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                    color: 'white',
                    cursor: 'pointer',
                    fontWeight: '600',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <Lock size={18} />
                  Cerrar Caja
                </button>
              </div>
            </form>
          </div>
        </>
      )}
      {/* ========== MODAL DETALLE CAJA CERRADA ========== */}
      {cajaSeleccionada && (
        <>
          <div
            className="modal-overlay"
            onClick={() => setCajaSeleccionada(null)}
            style={{ zIndex: 999 }}
          />
          <div
            className="modal"
            style={{
              maxWidth: '900px',
              width: '95%',
              zIndex: 1000,
              position: 'fixed',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'white',
              borderRadius: '16px',
              padding: '32px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 32,
                paddingBottom: 20,
                borderBottom: '2px solid #E0E0E0',
              }}
            >
              <h3
                style={{
                  margin: 0,
                  color: '#4A148C',
                  fontSize: 28,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <Lock size={28} />
                Detalle Caja #{cajaSeleccionada.id_caja}
              </h3>
              <button
                onClick={() => setCajaSeleccionada(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: 32,
                  cursor: 'pointer',
                  color: '#757575',
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>

            {/* Información General */}
            <div
              style={{
                background: 'linear-gradient(135deg, #F3E5F5 0%, #E1BEE7 100%)',
                borderRadius: 16,
                padding: 24,
                marginBottom: 24,
                border: '2px solid #CE93D8',
              }}
            >
              <h4 style={{ marginTop: 0, marginBottom: 20, fontSize: 18, color: '#4A148C', fontWeight: 700 }}>
                📋 Información General
              </h4>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                  gap: 20,
                }}
              >
                <div>
                  <div style={{ fontSize: 12, color: '#9E9E9E', fontWeight: 600, marginBottom: 6 }}>
                    EMPLEADO RESPONSABLE
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#212121' }}>
                    {cajaSeleccionada.empleado_nombre || '-'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#9E9E9E', fontWeight: 600, marginBottom: 6 }}>
                    ESTADO
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#9c27b0' }}>
                    {cajaSeleccionada.estado}
                  </div>
                </div>
              </div>
            </div>

            {/* Fechas */}
            <div
              style={{
                background: '#FFF9E6',
                borderRadius: 16,
                padding: 24,
                marginBottom: 24,
                border: '1px solid #FFE4A3',
              }}
            >
              <h4 style={{ marginTop: 0, marginBottom: 20, fontSize: 18, color: '#8B4513', fontWeight: 700 }}>
                📅 Fechas
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                <div>
                  <div style={{ fontSize: 12, color: '#9E9E9E', fontWeight: 600, marginBottom: 6 }}>
                    FECHA APERTURA
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#212121' }}>
                    {formatFecha(cajaSeleccionada.fecha_apertura)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#9E9E9E', fontWeight: 600, marginBottom: 6 }}>
                    FECHA CIERRE
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#212121' }}>
                    {formatFecha(cajaSeleccionada.fecha_cierre)}
                  </div>
                </div>
              </div>
            </div>

            {/* Montos Iniciales */}
            <div
              style={{
                background: '#E3F2FD',
                borderRadius: 16,
                padding: 24,
                marginBottom: 24,
                border: '1px solid #90CAF9',
              }}
            >
              <h4 style={{ marginTop: 0, marginBottom: 20, fontSize: 18, color: '#1565C0', fontWeight: 700 }}>
                💰 Montos Iniciales
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                <div>
                  <div style={{ fontSize: 12, color: '#1565C0', fontWeight: 600, marginBottom: 6 }}>
                    EFECTIVO INICIAL
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: '#1565C0' }}>
                    ${(cajaSeleccionada.monto_inicial_efectivo || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#1565C0', fontWeight: 600, marginBottom: 6 }}>
                    TRANSFERENCIA INICIAL
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: '#1565C0' }}>
                    ${(cajaSeleccionada.monto_inicial_transferencia || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            </div>

            {/* Ingresos y Egresos */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 24 }}>
              {/* Ingresos */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #DCFCE7 0%, #BBF7D0 100%)',
                  borderRadius: 16,
                  padding: 24,
                  border: '2px solid #86EFAC',
                }}
              >
                <h4 style={{ marginTop: 0, marginBottom: 20, fontSize: 18, color: '#166534', fontWeight: 700 }}>
                  📥 Ingresos
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <div style={{ fontSize: 12, color: '#166534', fontWeight: 600, marginBottom: 6 }}>
                      EFECTIVO
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#16a34a' }}>
                      ${(cajaSeleccionada.ingresos_efectivo || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#166534', fontWeight: 600, marginBottom: 6 }}>
                      TRANSFERENCIA
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#16a34a' }}>
                      ${(cajaSeleccionada.ingresos_transferencia || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div style={{ borderTop: '2px solid #86EFAC', paddingTop: 12 }}>
                    <div style={{ fontSize: 12, color: '#166534', fontWeight: 600, marginBottom: 6 }}>
                      TOTAL INGRESOS
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 700, color: '#16a34a' }}>
                      ${(cajaSeleccionada.total_ingresos || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Egresos */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #FEE2E2 0%, #FECACA 100%)',
                  borderRadius: 16,
                  padding: 24,
                  border: '2px solid #FCA5A5',
                }}
              >
                <h4 style={{ marginTop: 0, marginBottom: 20, fontSize: 18, color: '#991B1B', fontWeight: 700 }}>
                  📤 Egresos
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <div style={{ fontSize: 12, color: '#991B1B', fontWeight: 600, marginBottom: 6 }}>
                      EFECTIVO
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#dc2626' }}>
                      ${Math.abs(cajaSeleccionada.egresos_efectivo || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#991B1B', fontWeight: 600, marginBottom: 6 }}>
                      TRANSFERENCIA
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#dc2626' }}>
                      ${Math.abs(cajaSeleccionada.egresos_transferencia || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div style={{ borderTop: '2px solid #FCA5A5', paddingTop: 12 }}>
                    <div style={{ fontSize: 12, color: '#991B1B', fontWeight: 600, marginBottom: 6 }}>
                      TOTAL EGRESOS
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 700, color: '#dc2626' }}>
                      ${Math.abs(cajaSeleccionada.total_egresos || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {/* Balance Teórico */}
            <div
              style={{
                background: 'linear-gradient(135deg, #FFF9E6 0%, #FFF3D6 100%)',
                borderRadius: 16,
                padding: 24,
                marginBottom: 24,
                border: '2px solid #FFD54F',
              }}
            >
              <h4 style={{ marginTop: 0, marginBottom: 20, fontSize: 18, color: '#8B4513', fontWeight: 700 }}>
                📊 Balance Teórico
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
                <div>
                  <div style={{ fontSize: 12, color: '#8B4513', fontWeight: 600, marginBottom: 6 }}>
                    EFECTIVO TEÓRICO
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: '#F57F17' }}>
                    ${(cajaSeleccionada.balance_efectivo_teorico || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#8B4513', fontWeight: 600, marginBottom: 6 }}>
                    TRANSFERENCIA TEÓRICA
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: '#F57F17' }}>
                    ${(cajaSeleccionada.balance_transferencia_teorico || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#8B4513', fontWeight: 600, marginBottom: 6 }}>
                    BALANCE TOTAL
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 700, color: '#F57F17' }}>
                    ${(cajaSeleccionada.balance_total_teorico || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            </div>

            {/* Arqueo Final */}
            <div
              style={{
                background: '#F3E5F5',
                borderRadius: 16,
                padding: 24,
                marginBottom: 24,
                border: '2px solid #CE93D8',
              }}
            >
              <h4 style={{ marginTop: 0, marginBottom: 20, fontSize: 18, color: '#6a1b9a', fontWeight: 700 }}>
                🔒 Arqueo Final (Real)
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                <div>
                  <div style={{ fontSize: 12, color: '#6a1b9a', fontWeight: 600, marginBottom: 6 }}>
                    EFECTIVO FINAL REAL
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: '#6a1b9a' }}>
                    ${(cajaSeleccionada.monto_final_efectivo || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#6a1b9a', fontWeight: 600, marginBottom: 6 }}>
                    TRANSFERENCIA FINAL REAL
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: '#6a1b9a' }}>
                    ${(cajaSeleccionada.monto_final_transferencia || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            </div>

            {/* Diferencias */}
            {(cajaSeleccionada.diferencia_efectivo !== 0 || cajaSeleccionada.diferencia_transferencia !== 0) && (
              <div
                style={{
                  background: cajaSeleccionada.diferencia_efectivo < 0 || cajaSeleccionada.diferencia_transferencia < 0 ? '#FEE2E2' : '#DCFCE7',
                  borderRadius: 16,
                  padding: 24,
                  marginBottom: 24,
                  border: `3px solid ${cajaSeleccionada.diferencia_efectivo < 0 || cajaSeleccionada.diferencia_transferencia < 0 ? '#FCA5A5' : '#86EFAC'}`,
                }}
              >
                <h4 style={{ marginTop: 0, marginBottom: 20, fontSize: 18, color: cajaSeleccionada.diferencia_efectivo < 0 || cajaSeleccionada.diferencia_transferencia < 0 ? '#991B1B' : '#166534', fontWeight: 700 }}>
                  ⚠️ Diferencias Detectadas
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                  <div>
                    <div style={{ fontSize: 12, color: '#9E9E9E', fontWeight: 600, marginBottom: 6 }}>
                      DIFERENCIA EFECTIVO
                    </div>
                    <div style={{ fontSize: 26, fontWeight: 700, color: cajaSeleccionada.diferencia_efectivo < 0 ? '#dc2626' : '#16a34a' }}>
                      {cajaSeleccionada.diferencia_efectivo >= 0 ? '+' : ''}${(cajaSeleccionada.diferencia_efectivo || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                      <span style={{ fontSize: 14, marginLeft: 8, fontWeight: 600 }}>
                        {cajaSeleccionada.diferencia_efectivo > 0 ? '(Sobrante)' : cajaSeleccionada.diferencia_efectivo < 0 ? '(Faltante)' : ''}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#9E9E9E', fontWeight: 600, marginBottom: 6 }}>
                      DIFERENCIA TRANSFERENCIA
                    </div>
                    <div style={{ fontSize: 26, fontWeight: 700, color: cajaSeleccionada.diferencia_transferencia < 0 ? '#dc2626' : '#16a34a' }}>
                      {cajaSeleccionada.diferencia_transferencia >= 0 ? '+' : ''}${(cajaSeleccionada.diferencia_transferencia || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                      <span style={{ fontSize: 14, marginLeft: 8, fontWeight: 600 }}>
                        {cajaSeleccionada.diferencia_transferencia > 0 ? '(Sobrante)' : cajaSeleccionada.diferencia_transferencia < 0 ? '(Faltante)' : ''}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Notas */}
            {(cajaSeleccionada.notas_apertura || cajaSeleccionada.notas_cierre) && (
              <div
                style={{
                  background: '#FAFAFA',
                  borderRadius: 16,
                  padding: 24,
                  marginBottom: 24,
                  border: '1px solid #E0E0E0',
                }}
              >
                <h4 style={{ marginTop: 0, marginBottom: 20, fontSize: 18, color: '#212121', fontWeight: 700 }}>
                  📝 Observaciones
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                  {cajaSeleccionada.notas_apertura && (
                    <div>
                      <div style={{ fontSize: 12, color: '#9E9E9E', fontWeight: 600, marginBottom: 6 }}>
                        NOTAS DE APERTURA
                      </div>
                      <div style={{ fontSize: 15, color: '#424242', lineHeight: 1.6 }}>
                        {cajaSeleccionada.notas_apertura}
                      </div>
                    </div>
                  )}
                  {cajaSeleccionada.notas_cierre && (
                    <div>
                      <div style={{ fontSize: 12, color: '#9E9E9E', fontWeight: 600, marginBottom: 6 }}>
                        NOTAS DE CIERRE
                      </div>
                      <div style={{ fontSize: 15, color: '#424242', lineHeight: 1.6 }}>
                        {cajaSeleccionada.notas_cierre}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Botón Cerrar */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}>
              <button
                onClick={() => setCajaSeleccionada(null)}
                style={{
                  padding: '14px 32px',
                  borderRadius: 10,
                  border: 'none',
                  background: 'linear-gradient(135deg, #9c27b0 0%, #7b1fa2 100%)',
                  color: 'white',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 16,
                  boxShadow: '0 4px 12px rgba(156,39,176,0.3)',
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}