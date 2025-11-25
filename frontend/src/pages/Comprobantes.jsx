// src/pages/Comprobantes.jsx
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import axios from "../api/axios";
import {
  FileText,
  Download,
  Search,
  RefreshCw,
  AlertCircle,
  Calendar,
  DollarSign,
  TrendingUp,
  TrendingDown,
  User,
  ChevronLeft,
  ChevronRight,
  Eye,
  Receipt
} from "lucide-react";

const ITEMS_PER_PAGE = 10;

export default function Comprobantes() {
  const navigate = useNavigate();

  const [comprobantes, setComprobantes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stats, setStats] = useState(null);

  const [search, setSearch] = useState("");
  const [filtroSentido, setFiltroSentido] = useState(""); // '' | 'INGRESO' | 'EGRESO'
  const [filtroFechaDesde, setFiltroFechaDesde] = useState("");
  const [filtroFechaHasta, setFiltroFechaHasta] = useState("");

  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    fetchComprobantes();
    fetchEstadisticas();
  }, [filtroSentido, filtroFechaDesde, filtroFechaHasta]);

  async function fetchComprobantes() {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (filtroSentido) params.sentido = filtroSentido;
      if (filtroFechaDesde) params.fecha_desde = filtroFechaDesde;
      if (filtroFechaHasta) params.fecha_hasta = filtroFechaHasta;

      const res = await axios.get("/api/comprobantes/", { params });
      const data = Array.isArray(res.data) ? res.data : res.data.results || [];
      setComprobantes(data);
    } catch (err) {
      console.error(err);
      setError("No se pudieron obtener los comprobantes.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchEstadisticas() {
    try {
      const params = {};
      if (filtroSentido) params.sentido = filtroSentido;
      if (filtroFechaDesde) params.fecha_desde = filtroFechaDesde;
      if (filtroFechaHasta) params.fecha_hasta = filtroFechaHasta;

      const res = await axios.get("/api/comprobantes/estadisticas/", { params });
      setStats(res.data);
    } catch (err) {
      console.error("Error al obtener estadísticas", err);
    }
  }

  function formatFecha(f) {
    if (!f) return "-";
    const d = new Date(f);
    if (Number.isNaN(d.getTime())) return f;
    return d.toLocaleString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  const comprobantesFiltrados = useMemo(() => {
    let result = [...comprobantes];

    if (search.trim()) {
      const s = search.toLowerCase();
      result = result.filter((c) => {
        const numero = String(c.numero_comprobante || "").toLowerCase();
        const cliente = String(c.cliente_nombre || "").toLowerCase();
        const monto = String(c.monto || "");
        const tipo = String(c.tipo_pago_display || "").toLowerCase();

        return (
          numero.includes(s) ||
          cliente.includes(s) ||
          monto.includes(s) ||
          tipo.includes(s)
        );
      });
    }

    return result;
  }, [comprobantes, search]);

  const totalPages = Math.ceil(comprobantesFiltrados.length / ITEMS_PER_PAGE) || 1;
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const comprobantesPaginados = comprobantesFiltrados.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, filtroSentido, filtroFechaDesde, filtroFechaHasta]);

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else if (currentPage <= 3) {
      pages.push(1, 2, 3, 4, "...", totalPages);
    } else if (currentPage >= totalPages - 2) {
      pages.push(1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages);
    }
    return pages;
  };

  const resetFiltros = () => {
    setSearch("");
    setFiltroSentido("");
    setFiltroFechaDesde("");
    setFiltroFechaHasta("");
  };

  const handleCrearPdf = async (comprobanteId) => {
    try {
      const response = await axios.get(
        `/api/comprobantes/${comprobanteId}/descargar_pdf/`,
        {
          responseType: "blob",
        }
      );

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `comprobante_${comprobanteId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      alert("No se pudo generar el PDF del comprobante.");
    }
  };

  return (
    <Layout title="Historial de Comprobantes">
      <div className="ent-card" style={{ background: "#FFFFFF" }}>
        {/* Header */}
        <div className="ent-header">
          <div className="ent-header-title">
            <h2 style={{ color: "#212121" }}>📄 Historial de Comprobantes</h2>
            <p style={{ color: "#757575" }}>
              Todos los comprobantes generados automáticamente al registrar pagos
            </p>
          </div>

          <button
            className="ent-refresh"
            onClick={fetchComprobantes}
            disabled={loading}
            style={{
              background: "#FAFAFA",
              border: "1px solid #E0E0E0",
              color: "#F57F17",
              borderRadius: 8,
              padding: "8px 12px",
              cursor: "pointer",
            }}
          >
            <RefreshCw size={16} className={loading ? "spin" : ""} />
          </button>
        </div>

        {/* Estadísticas */}
        {stats && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 16,
              marginBottom: 24,
            }}
          >
            <div
              style={{
                background: "linear-gradient(135deg, #81C784 0%, #66BB6A 100%)",
                borderRadius: 12,
                padding: 20,
                color: "white",
                boxShadow: "0 4px 12px rgba(129,199,132,0.3)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <TrendingUp size={20} />
                <span style={{ fontSize: 13, fontWeight: 600 }}>Ingresos</span>
              </div>
              <p style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>
                ${stats.ingresos.total.toLocaleString("es-AR")}
              </p>
              <p style={{ fontSize: 12, margin: 0, opacity: 0.9 }}>
                {stats.ingresos.cantidad} comprobantes
              </p>
            </div>

            <div
              style={{
                background: "linear-gradient(135deg, #EF5350 0%, #E53935 100%)",
                borderRadius: 12,
                padding: 20,
                color: "white",
                boxShadow: "0 4px 12px rgba(239,83,80,0.3)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <TrendingDown size={20} />
                <span style={{ fontSize: 13, fontWeight: 600 }}>Egresos</span>
              </div>
              <p style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>
                ${stats.egresos.total.toLocaleString("es-AR")}
              </p>
              <p style={{ fontSize: 12, margin: 0, opacity: 0.9 }}>
                {stats.egresos.cantidad} comprobantes
              </p>
            </div>

            <div
              style={{
                background: "linear-gradient(135deg, #FFD54F 0%, #FFA726 100%)",
                borderRadius: 12,
                padding: 20,
                color: "#000",
                boxShadow: "0 4px 12px rgba(255,213,79,0.3)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <DollarSign size={20} />
                <span style={{ fontSize: 13, fontWeight: 600 }}>Balance</span>
              </div>
              <p style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>
                ${stats.balance.toLocaleString("es-AR")}
              </p>
            </div>

            <div
              style={{
                background: "linear-gradient(135deg, #9FA8DA 0%, #7986CB 100%)",
                borderRadius: 12,
                padding: 20,
                color: "white",
                boxShadow: "0 4px 12px rgba(159,168,218,0.3)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <Receipt size={20} />
                <span style={{ fontSize: 13, fontWeight: 600 }}>Total</span>
              </div>
              <p style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>
                {stats.total_comprobantes}
              </p>
              <p style={{ fontSize: 12, margin: 0, opacity: 0.9 }}>comprobantes</p>
            </div>
          </div>
        )}

        {/* Filtros */}
        <div
          style={{
            background: "linear-gradient(135deg, #FFFBF0 0%, #FFF5E1 100%)",
            border: "2px solid #FFE4A3",
            borderRadius: 10,
            padding: 20,
            marginBottom: 24,
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: 16,
              marginBottom: 16,
            }}
          >
            {/* Buscador */}
            <div style={{ gridColumn: "span 2" }}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#475569",
                  marginBottom: 6,
                }}
              >
                Buscar
              </label>
              <div style={{ position: "relative" }}>
                <Search
                  size={18}
                  style={{
                    position: "absolute",
                    left: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#B0B0B0",
                  }}
                />
                <input
                  type="text"
                  placeholder="Nro comprobante, cliente, monto..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 16px 10px 42px",
                    fontSize: 14,
                    border: "1px solid #E0E0E0",
                    borderRadius: 8,
                    background: "#FFFEF7",
                  }}
                />
              </div>
            </div>

            {/* Fecha desde */}
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#475569",
                  marginBottom: 6,
                }}
              >
                Desde
              </label>
              <input
                type="date"
                value={filtroFechaDesde}
                onChange={(e) => setFiltroFechaDesde(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  fontSize: 14,
                  border: "1px solid #E0E0E0",
                  borderRadius: 8,
                  background: "#FFFFFF",
                }}
              />
            </div>

            {/* Fecha hasta */}
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#475569",
                  marginBottom: 6,
                }}
              >
                Hasta
              </label>
              <input
                type="date"
                value={filtroFechaHasta}
                onChange={(e) => setFiltroFechaHasta(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  fontSize: 14,
                  border: "1px solid #E0E0E0",
                  borderRadius: 8,
                  background: "#FFFFFF",
                }}
              />
            </div>
          </div>

          {/* Filtro por sentido */}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button
              onClick={() => setFiltroSentido("")}
              style={{
                padding: "8px 18px",
                borderRadius: 999,
                border: filtroSentido === "" ? "2px solid #DEB887" : "1px solid #FFE4A3",
                background: filtroSentido === "" ? "#FFF4D6" : "#FFFFFF",
                color: filtroSentido === "" ? "#8B4513" : "#A0522D",
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Todos
            </button>

            <button
              onClick={() => setFiltroSentido("INGRESO")}
              style={{
                padding: "8px 18px",
                borderRadius: 999,
                border: filtroSentido === "INGRESO" ? "2px solid #16a34a" : "1px solid #BBF7D0",
                background: filtroSentido === "INGRESO" ? "#DCFCE7" : "#FFFFFF",
                color: "#166534",
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <TrendingUp size={14} />
              Ingresos
            </button>

            <button
              onClick={() => setFiltroSentido("EGRESO")}
              style={{
                padding: "8px 18px",
                borderRadius: 999,
                border: filtroSentido === "EGRESO" ? "2px solid #f97316" : "1px solid #FED7AA",
                background: filtroSentido === "EGRESO" ? "#FFEDD5" : "#FFFFFF",
                color: "#9A3412",
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <TrendingDown size={14} />
              Egresos
            </button>

            {(search || filtroSentido || filtroFechaDesde || filtroFechaHasta) && (
              <button
                onClick={resetFiltros}
                style={{
                  marginLeft: "auto",
                  padding: "8px 18px",
                  borderRadius: 999,
                  border: "2px solid #fecaca",
                  background: "#fff",
                  color: "#ef4444",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                }}
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div
            style={{
              background: "#FFEBEE",
              border: "2px solid #EF5350",
              borderRadius: 12,
              padding: 16,
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              gap: 12,
              color: "#C62828",
            }}
          >
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        {/* Lista de comprobantes */}
        {loading ? (
          <div style={{ textAlign: "center", padding: 60 }}>
            <RefreshCw size={32} className="spin" color="#F57F17" />
            <p style={{ color: "#757575", marginTop: 16 }}>Cargando comprobantes...</p>
          </div>
        ) : comprobantesPaginados.length === 0 ? (
          <div style={{ textAlign: "center", padding: 60 }}>
            <FileText size={48} color="#E0E0E0" />
            <p style={{ fontWeight: 600, color: "#212121", marginTop: 16 }}>
              No hay comprobantes
            </p>
            <p style={{ fontSize: 14, color: "#757575" }}>
              Ajustá los filtros o registrá un nuevo pago
            </p>
          </div>
        ) : (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 30 }}>
              {comprobantesPaginados.map((c) => (
                <div
                  key={c.id_comprobante}
                  style={{
                    background:
                      c.sentido === "INGRESO"
                        ? "linear-gradient(135deg, #FFF9E6 0%, #FFF3D6 100%)"
                        : "linear-gradient(135deg, #FFE8E8 0%, #FFD6D6 100%)",
                    border: "2px solid",
                    borderColor: c.sentido === "INGRESO" ? "#FFD54F" : "#FFCDD2",
                    borderRadius: 12,
                    padding: 24,
                    transition: "all 0.3s",
                    cursor: "pointer",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateX(4px)";
                    e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.1)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateX(0)";
                    e.currentTarget.style.boxShadow = "none";
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      marginBottom: 16,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          marginBottom: 8,
                        }}
                      >
                        <FileText size={20} color="#F57F17" />
                        <span style={{ fontSize: 18, fontWeight: 700, color: "#212121" }}>
                          {c.numero_comprobante}
                        </span>
                        <span
                          style={{
                            padding: "4px 10px",
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: 700,
                            background:
                              c.sentido === "INGRESO"
                                ? "linear-gradient(135deg, #81C784 0%, #66BB6A 100%)"
                                : "linear-gradient(135deg, #EF5350 0%, #E53935 100%)",
                            color: "white",
                          }}
                        >
                          {c.sentido}
                        </span>
                      </div>
                      {c.cliente_nombre && (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            color: "#757575",
                            fontSize: 13,
                          }}
                        >
                          <User size={14} />
                          <span>{c.cliente_nombre}</span>
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: "right" }}>
                      <div
                        style={{
                          fontSize: 24,
                          fontWeight: 700,
                          color: c.sentido === "INGRESO" ? "#43A047" : "#E53935",
                        }}
                      >
                        {c.sentido === "INGRESO" ? "+" : "-"}$
                        {Number(c.monto).toLocaleString("es-AR")}
                      </div>
                      <div style={{ fontSize: 12, color: "#757575", marginTop: 4 }}>
                        {c.tipo_pago_display}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: 16,
                      paddingTop: 16,
                      borderTop: "1px solid rgba(0,0,0,0.1)",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "#9E9E9E",
                          fontWeight: 600,
                          marginBottom: 4,
                          textTransform: "uppercase",
                        }}
                      >
                        FECHA EMISIÓN
                      </div>
                      <div
                        style={{
                          fontSize: 13,
                          color: "#616161",
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <Calendar size={14} />
                        {formatFecha(c.fecha_emision)}
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "#9E9E9E",
                          fontWeight: 600,
                          marginBottom: 4,
                          textTransform: "uppercase",
                        }}
                      >
                        MÉTODO DE PAGO
                      </div>
                      <div style={{ fontSize: 13, color: "#616161" }}>
                        {c.metodo_pago_display}
                      </div>
                    </div>

                    {c.alquiler_id && (
                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "#9E9E9E",
                            fontWeight: 600,
                            marginBottom: 4,
                            textTransform: "uppercase",
                          }}
                        >
                          ALQUILER
                        </div>
                        <div style={{ fontSize: 13, color: "#F57F17", fontWeight: 600 }}>
                          ALQ-{c.alquiler_id}
                        </div>
                      </div>
                    )}

                    {c.pedido_id && (
                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "#9E9E9E",
                            fontWeight: 600,
                            marginBottom: 4,
                            textTransform: "uppercase",
                          }}
                        >
                          PEDIDO
                        </div>
                        <div style={{ fontSize: 13, color: "#F57F17", fontWeight: 600 }}>
                          PED-{c.pedido_id}
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      marginTop: 16,
                      display: "flex",
                      gap: 8,
                      justifyContent: "flex-end",
                    }}
                  >
                    <button
                      onClick={() => navigate(`/comprobantes/${c.id_comprobante}`)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 16px",
                        background: "#FAFAFA",
                        border: "2px solid #E0E0E0",
                        borderRadius: 8,
                        color: "#616161",
                        fontWeight: 600,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      <Eye size={14} />
                      Ver detalles
                    </button>

                    <button
                      onClick={() => handleCrearPdf(c.id_comprobante)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 16px",
                        background:
                          "linear-gradient(135deg, #FFD54F 0%, #FFA726 100%)",
                        border: "none",
                        borderRadius: 8,
                        color: "#000",
                        fontWeight: 600,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      <Download size={14} />
                      Descargar PDF
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Paginación */}
            {totalPages > 1 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 40,
                  paddingTop: 24,
                  borderTop: "2px solid #F5F5F5",
                }}
              >
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  style={{
                    background: currentPage === 1 ? "#F5F5F5" : "#FFFFFF",
                    border: "2px solid #E0E0E0",
                    borderRadius: 8,
                    padding: "8px 12px",
                    cursor: currentPage === 1 ? "not-allowed" : "pointer",
                    color: currentPage === 1 ? "#BDBDBD" : "#212121",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <ChevronLeft size={18} />
                </button>

                {getPageNumbers().map((page, index) =>
                  page === "..." ? (
                    <span
                      key={`ellipsis-${index}`}
                      style={{
                        padding: "8px 12px",
                        color: "#9E9E9E",
                        fontWeight: 600,
                      }}
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      style={{
                        background:
                          currentPage === page
                            ? "linear-gradient(135deg, #FFD54F 0%, #FFA726 100%)"
                            : "#FFFFFF",
                        border: "2px solid",
                        borderColor: currentPage === page ? "#FFA726" : "#E0E0E0",
                        borderRadius: 8,
                        padding: "8px 16px",
                        cursor: "pointer",
                        color: currentPage === page ? "#000" : "#212121",
                        fontWeight: currentPage === page ? 700 : 500,
                        minWidth: 40,
                      }}
                    >
                      {page}
                    </button>
                  )
                )}

                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  style={{
                    background: currentPage === totalPages ? "#F5F5F5" : "#FFFFFF",
                    border: "2px solid #E0E0E0",
                    borderRadius: 8,
                    padding: "8px 12px",
                    cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                    color: currentPage === totalPages ? "#BDBDBD" : "#212121",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}