import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import Layout from "../components/Layout";
import axios from "../api/axios";
import EventBus from "./utils/EventBus";
import { 
  ArrowLeft, 
  ExternalLink, 
  User, 
  Phone, 
  MapPin, 
  Calendar,
  Shield,
  FileText,
  Package,
  DollarSign,
  Truck,
  Store,
  CheckCircle2,
  AlertTriangle
} from "lucide-react";
import { error } from "./alerts";

const fmt = (n) =>
  `$${Number(n || 0).toLocaleString("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function FileLink({ urlOrPath, label = "archivo" }) {
  if (!urlOrPath) {
    return <span style={{ color: '#9ca3af' }}>—</span>;
  }
  
  const linkStyle = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    fontSize: 13,
    color: "#c9a961",
    textDecoration: "none",
    fontWeight: 600,
  };
  
  return (
    <a href={urlOrPath} target="_blank" rel="noreferrer" style={linkStyle}>
      {label}
      <ExternalLink size={14} />
    </a>
  );
}

const servicioLabel = (pedido) => {
  const t = (pedido?.tipo_entrega || "").toLowerCase();
  if (t === "retiro") return { text: "Retiro en local", icon: Store, color: "#10b981" };
  if (t === "envio") return { text: "Entrega a domicilio", icon: Truck, color: "#667eea" };
  return { text: pedido?.tipo_entrega || "—", icon: Package, color: "#9ca3af" };
};

const direccionEntregaLabel = (pedido) => {
  if (!pedido) return "—";
  const t = (pedido.tipo_entrega || "").toLowerCase();

  if (t === "retiro") {
    return "El cliente retira en el local";
  }

  if (t === "envio") {
    const dirEvento = pedido.direccion_evento || "";
    const refEntrega = pedido.referencia_entrega || "";
    
    if (dirEvento) {
      return refEntrega ? `${dirEvento} (${refEntrega})` : dirEvento;
    }
    
    return pedido.cliente_direccion || "Sin dirección especificada";
  }

  return "—";
};

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [toast, setToast] = useState(null);

  const pushToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    try {
      const res = await axios.get(`/api/pedidos/${id}/`);
      setData(res.data);
    } catch (err) {
      setMsg("No se pudo cargar el pedido.");
      error({ title: "Error", message: "Intentá nuevamente." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  useEffect(() => {
    if (location.state?.pagoRegistrado) {
      pushToast("success", "¡Pago registrado exitosamente!");
      window.history.replaceState({}, document.title);
      fetchData();
    }
  }, [location.state]);

  // 🔥 Escuchar eventos de pagos registrados
  useEffect(() => {
    const handlePagoRegistered = async (eventData) => {
      console.log("📢 Evento recibido: pago:registered", eventData);
      
      if (eventData.pedidoId && eventData.pedidoId === parseInt(id)) {
        console.log("🔄 Actualizando pedido automáticamente...");
        await fetchData();
        pushToast("success", "✨ Pedido actualizado con el nuevo pago");
      }
    };

    const unsubscribe = EventBus.on('pago:registered', handlePagoRegistered);
    return () => {
      unsubscribe();
    };
  }, [id]);

  const items = useMemo(() => data?.detalles || [], [data]);

  // 🔥 CÁLCULO DE TOTALES CORREGIDO
  const totales = useMemo(() => {
    if (!data) return { total: 0, total_pagado: 0, saldoPendiente: 0 };

    const total = Number(data.total || 0);
    
    // 🔥 Sumar seña pagada + saldo pagado
    const senia = Number(data.senia_pagada || 0);
    const saldo = Number(data.saldo_pagado || 0);
    const total_pagado = senia + saldo;
    
    // Calcular saldo pendiente
    const saldoPendiente = total - total_pagado;
    
    console.log("💰 Cálculo de totales:", {
      total,
      senia_pagada: senia,
      saldo_pagado: saldo,
      total_pagado,
      saldoPendiente
    });
    
    return { 
      total, 
      total_pagado, 
      saldoPendiente: Math.max(saldoPendiente, 0) // Evitar negativos
    };
  }, [data]);

  const alquilerId = data?.alquiler_id || data?.alquiler?.id;
  const servicio = servicioLabel(data);

  const styles = {
    container: {
      maxWidth: '100%',
      padding: '24px 24px 40px',
    },
    outerCard: {
      background: '#ffffff',
      borderRadius: 16,
      padding: 32,
      boxShadow: '0 1px 3px rgba(15,23,42,0.06)',
      border: '1px solid #e5e7eb',
      marginBottom: 20,
    },
    headerRow: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 24,
    },
    backLink: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      color: '#4b5563',
      textDecoration: 'none',
      fontSize: 14,
      fontWeight: 500,
      cursor: 'pointer',
      background: 'none',
      border: 'none',
      padding: 0,
    },
    headerTitle: {
      fontSize: 24,
      fontWeight: 700,
      color: '#111827',
      margin: 0,
    },
    alertError: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      padding: 16,
      background: '#fef2f2',
      border: '1px solid #fecaca',
      borderRadius: 12,
      color: '#991b1b',
      marginBottom: 24,
    },
    cardSection: {
      background: '#F9FAFB',
      borderRadius: 12,
      padding: 24,
      marginBottom: 20,
      border: '1px solid #E5E7EB',
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: 600,
      marginBottom: 16,
      color: '#374151',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
    },
    infoRow: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      marginBottom: 14,
      fontSize: 14,
      color: '#374151',
    },
    label: {
      fontWeight: 600,
      color: '#6b7280',
      minWidth: 140,
      display: 'flex',
      alignItems: 'center',
      gap: 6,
    },
    value: {
      flex: 1,
      color: '#111827',
    },
    grid2: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 20,
    },
    buttonRow: {
      display: 'flex',
      gap: 12,
      justifyContent: 'flex-start',
      flexWrap: 'wrap',
    },
    primaryButton: {
      padding: '12px 24px',
      fontSize: 15,
      fontWeight: 600,
      background: '#c9a961',
      color: '#fff',
      border: 'none',
      borderRadius: 999,
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      boxShadow: '0 10px 25px rgba(201,169,97,0.4)',
      transition: 'all 0.2s',
    },
    secondaryButton: {
      padding: '12px 24px',
      fontSize: 15,
      fontWeight: 500,
      background: '#f3f4f6',
      color: '#374151',
      border: 'none',
      borderRadius: 999,
      cursor: 'pointer',
    },
    badgeStyle: (color, bgMap) => ({
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 14px',
        borderRadius: 999,
        fontSize: 13,
        fontWeight: 600,
        background: bgMap,
        color: color,
        border: `1.5px solid ${color}`,
    })
  };

  return (
    <Layout>
      {toast && (
        <div
          style={{
            position: "fixed",
            top: 20,
            right: 20,
            zIndex: 9999,
            background: toast.type === "success" ? "#43A047" : "#E53935",
            color: "white",
            padding: "12px 20px",
            borderRadius: 8,
            display: "flex",
            alignItems: "center",
            gap: 8,
            boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
          }}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={18} />
          ) : (
            <AlertTriangle size={18} />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      <div style={styles.container}>
        <div style={styles.outerCard}>
          <div style={styles.headerRow}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <button onClick={() => navigate("/pedidos")} style={styles.backLink}>
                <ArrowLeft size={16} />
                Volver a pedidos
              </button>
              <h1 style={styles.headerTitle}>
                Pedido <span style={{ color: '#c9a961' }}>#{id}</span>
              </h1>
            </div>
          </div>

          {msg && !loading && (
            <div style={styles.alertError}>
              <div style={{ fontWeight: 600 }}>{msg}</div>
            </div>
          )}

          {loading && (
            <div style={{ padding: 40, textAlign: 'center', color: '#9ca3af' }}>
              Cargando pedido...
            </div>
          )}

          {!loading && data && (
            <>
              <div style={styles.cardSection}>
                <div style={styles.sectionTitle}>
                  <User size={18} color="#c9a961" />
                  Información del cliente
                </div>

                <div style={styles.infoRow}>
                  <div style={styles.label}>
                    <User size={14} />
                    Cliente
                  </div>
                  <div style={styles.value}>{data.cliente_nombre || "—"}</div>
                </div>

                <div style={styles.infoRow}>
                  <div style={styles.label}>
                    <Phone size={14} />
                    Teléfono
                  </div>
                  <div style={styles.value}>{data.cliente_telefono || "—"}</div>
                </div>

                <div style={styles.infoRow}>
                  <div style={styles.label}>
                    <MapPin size={14} />
                    Domicilio cliente
                  </div>
                  <div style={styles.value}>{data.cliente_direccion || "—"}</div>
                </div>
              </div>

              <div style={styles.cardSection}>
                <div style={styles.sectionTitle}>
                  <Truck size={18} color="#c9a961" />
                  Servicio y entrega
                </div>

                <div style={styles.infoRow}>
                  <div style={styles.label}>
                    {React.createElement(servicio.icon, { size: 14 })}
                    Tipo de servicio
                  </div>
                  <div style={styles.value}>
                    <span
                      style={styles.badgeStyle(servicio.color, `${servicio.color}20`)}
                    >
                      {React.createElement(servicio.icon, { size: 14 })}
                      {servicio.text}
                    </span>
                  </div>
                </div>

                <div style={styles.infoRow}>
                  <div style={styles.label}>
                    <MapPin size={14} />
                    Dirección de {data.tipo_entrega === 'envio' ? 'entrega' : 'retiro'}
                  </div>
                  <div style={styles.value}>
                    {direccionEntregaLabel(data)}
                  </div>
                </div>
              </div>

              <div style={styles.cardSection}>
                <div style={styles.sectionTitle}>
                  <Calendar size={18} color="#c9a961" />
                  Fechas del pedido
                </div>

                <div style={styles.grid2}>
                  <div style={styles.infoRow}>
                    <div style={styles.label}>
                      <Calendar size={14} />
                      Fecha evento
                    </div>
                    <div style={styles.value}>
                      {data.fecha_hora_evento
                        ? new Date(data.fecha_hora_evento).toLocaleString("es-AR")
                        : "—"}
                    </div>
                  </div>

                  <div style={styles.infoRow}>
                    <div style={styles.label}>
                      <Calendar size={14} />
                      Fecha devolución
                    </div>
                    <div style={styles.value}>
                      {data.fecha_hora_devolucion
                        ? new Date(data.fecha_hora_devolucion).toLocaleString("es-AR")
                        : "—"}
                    </div>
                  </div>
                </div>
              </div>

              {/* 🔥 RESUMEN DE SALDOS - NUEVO ESTILO DORADO/SUAVE */}
              <div style={{
                background: 'linear-gradient(135deg, #f9f5ef 0%, #fdf8f0 100%)',
                borderRadius: 16,
                padding: 32,
                marginBottom: 20,
                color: '#4a4a4a',
                boxShadow: '0 4px 20px rgba(201,169,97,0.15)',
                border: '1px solid #e8dcc8',
              }}>
                <div style={{ 
                  fontSize: 18, 
                  fontWeight: 700, 
                  marginBottom: 24, 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: 10,
                  color: '#c9a961'
                }}>
                  <DollarSign size={22} />
                  Resumen de Saldos
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20 }}>
                  {/* TOTAL PEDIDO - ROSA CLARO */}
                  <div style={{ 
                    background: 'linear-gradient(135deg, #fce4ec 0%, #ffeef5 100%)', 
                    borderRadius: 12, 
                    padding: 20,
                    border: '2px solid #f8bbd0',
                    boxShadow: '0 2px 8px rgba(233,30,99,0.1)'
                  }}>
                    <div style={{ fontSize: 13, color: '#c2185b', marginBottom: 8, fontWeight: 600 }}>
                      Total Pedido
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 800, color: '#ad1457' }}>
                      {fmt(totales.total)}
                    </div>
                  </div>

                  {/* TOTAL PAGADO - VERDE CLARO */}
                  <div style={{ 
                    background: 'linear-gradient(135deg, #e8f5e9 0%, #f1f8e9 100%)', 
                    borderRadius: 12, 
                    padding: 20,
                    border: '2px solid #a5d6a7',
                    boxShadow: '0 2px 8px rgba(76,175,80,0.1)'
                  }}>
                    <div style={{ fontSize: 13, color: '#388e3c', marginBottom: 8, fontWeight: 600 }}>
                      Total Pagado
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 800, color: '#2e7d32' }}>
                      {fmt(totales.total_pagado)}
                    </div>
                  </div>

                  {/* SALDO PENDIENTE - ROJO/VERDE CLARO */}
                  <div style={{ 
                    background: totales.saldoPendiente > 0 
                      ? 'linear-gradient(135deg, #ffebee 0%, #ffcdd2 100%)' 
                      : 'linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%)', 
                    borderRadius: 12, 
                    padding: 20,
                    border: totales.saldoPendiente > 0 
                      ? '2px solid #ef9a9a' 
                      : '2px solid #a5d6a7',
                    boxShadow: totales.saldoPendiente > 0
                      ? '0 2px 8px rgba(244,67,54,0.1)'
                      : '0 2px 8px rgba(76,175,80,0.1)'
                  }}>
                    <div style={{ 
                      fontSize: 13, 
                      color: totales.saldoPendiente > 0 ? '#c62828' : '#388e3c', 
                      marginBottom: 8, 
                      fontWeight: 600 
                    }}>
                      {totales.saldoPendiente > 0 ? 'Saldo Pendiente' : 'Pagado Completo'}
                    </div>
                    <div style={{ 
                      fontSize: 28, 
                      fontWeight: 800, 
                      color: totales.saldoPendiente > 0 ? '#b71c1c' : '#2e7d32'
                    }}>
                      {fmt(totales.saldoPendiente)}
                    </div>
                  </div>
                </div>
              </div>

              <div style={styles.cardSection}>
                <div style={styles.sectionTitle}>
                  <DollarSign size={18} color="#c9a961" />
                  Información de pago inicial
                </div>

                <div style={styles.infoRow}>
                  <div style={styles.label}>Método de pago</div>
                  <div style={styles.value}>{data.forma_pago || "—"}</div>
                </div>

                <div style={styles.infoRow}>
                  <div style={styles.label}>Comprobante inicial</div>
                  <div style={styles.value}>
                    <FileLink urlOrPath={data.comprobante_url} label="Ver comprobante" />
                  </div>
                </div>

                {alquilerId && (
                  <div style={styles.infoRow}>
                    <div style={styles.label}>Alquiler generado</div>
                    <div style={styles.value}>
                      <Link 
                        to={`/alquileres/${alquilerId}/editar`}
                        style={{ color: '#c9a961', fontWeight: 600, textDecoration: 'none' }}
                      >
                        Ver alquiler #{alquilerId}
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <div style={styles.cardSection}>
                <div style={styles.sectionTitle}>
                  <Shield size={18} color="#c9a961" />
                  Garantía
                </div>

                <div style={styles.grid2}>
                  <div style={styles.infoRow}>
                    <div style={styles.label}>Tipo</div>
                    <div style={styles.value}>{data.garantia_tipo || "—"}</div>
                  </div>

                  <div style={styles.infoRow}>
                    <div style={styles.label}>Estado</div>
                    <div style={styles.value}>
                      <span
                        style={styles.badgeStyle(
                          data.garantia_estado === 'devuelta' ? '#10b981' : '#f97316',
                          data.garantia_estado === 'devuelta' ? 'rgba(52,211,153,0.15)' : 'rgba(253,186,116,0.3)'
                        )}
                      >
                        {data.garantia_estado || "Pendiente"}
                      </span>
                    </div>
                  </div>
                </div>

                <div style={styles.infoRow}>
                  <div style={styles.label}>Monto</div>
                  <div style={{ ...styles.value, fontSize: 16, fontWeight: 700 }}>
                    {fmt(data.garantia_monto || 0)}
                  </div>
                </div>

                <div style={styles.infoRow}>
                  <div style={styles.label}>Comprobantes</div>
                  <div style={styles.value}>
                    <FileLink urlOrPath={data.garantia_dni_url} label="DNI" />
                    {' · '}
                    <FileLink urlOrPath={data.garantia_serv_url} label="Servicio" />
                  </div>
                </div>
              </div>

              <div style={styles.cardSection}>
                <div style={styles.sectionTitle}>
                  <Package size={18} color="#c9a961" />
                  Productos del pedido
                </div>

                <div style={{ overflowX: 'auto', background: 'white', borderRadius: 8, border: '1px solid #e5e7eb' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        <th style={{ padding: 12, textAlign: 'left', fontSize: 13, fontWeight: 600, color: '#6b7280', borderBottom: '1px solid #e5e7eb' }}>
                          Producto
                        </th>
                        <th style={{ padding: 12, textAlign: 'center', fontSize: 13, fontWeight: 600, color: '#6b7280', borderBottom: '1px solid #e5e7eb', width: 100 }}>
                          Cant.
                        </th>
                        <th style={{ padding: 12, textAlign: 'right', fontSize: 13, fontWeight: 600, color: '#6b7280', borderBottom: '1px solid #e5e7eb', width: 140 }}>
                          Precio unit.
                        </th>
                        <th style={{ padding: 12, textAlign: 'right', fontSize: 13, fontWeight: 600, color: '#6b7280', borderBottom: '1px solid #e5e7eb', width: 140 }}>
                          Subtotal
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {items.length > 0 ? (
                        items.map((det) => (
                          <tr key={det.id}>
                            <td style={{ padding: 12, borderBottom: '1px solid #f1f5f9', fontSize: 14, color: '#111827' }}>
                              {det.producto_nombre}
                            </td>
                            <td style={{ padding: 12, textAlign: 'center', borderBottom: '1px solid #f1f5f9', fontSize: 14, fontWeight: 600 }}>
                              {det.cantidad}
                            </td>
                            <td style={{ padding: 12, textAlign: 'right', borderBottom: '1px solid #f1f5f9', fontSize: 14 }}>
                              {fmt(det.precio_unit)}
                            </td>
                            <td style={{ padding: 12, textAlign: 'right', borderBottom: '1px solid #f1f5f9', fontSize: 14, fontWeight: 600 }}>
                              {fmt(det.subtotal)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="4" style={{ padding: 24, textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
                            Sin productos en este pedido
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div style={styles.buttonRow}>
                {alquilerId && (
                  <button
                    onClick={() => navigate(`/alquileres/${alquilerId}/editar`)}
                    style={styles.primaryButton}
                  >
                    <FileText size={18} />
                    Ver / cerrar alquiler
                  </button>
                )}
                
                <button
                  onClick={() => navigate("/pedidos")}
                  style={styles.secondaryButton}
                >
                  Volver a la lista
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}