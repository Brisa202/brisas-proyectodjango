// src/pages/Pagos.jsx
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import axios from "../api/axios";
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Search,
  AlertCircle,
  Clock,
  FileText,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  User,
  Calendar,
  Tag,
  Receipt,
  Download,
  Eye,
} from "lucide-react";

const TIPO_PAGO_LABEL = {
  SENIA: "Seña",
  SALDO: "Saldo",
  GARANTIA: "Garantía cobrada",
  DEVOLUCION_GARANTIA: "Devolución garantía",
  APLICACION_GARANTIA: "Garantía aplicada",
  COMPRA_INSUMOS: "Compra de insumos",
  PAGO_TRABAJADORES: "Pago a trabajadores",
  SERVICIOS: "Servicios",
  MANTENIMIENTO: "Mantenimiento",
  OTRO_INGRESO: "Otro ingreso",
  OTRO_EGRESO: "Otro egreso",
};

const METODO_PAGO_LABEL = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
};

const ITEMS_PER_PAGE = 4;

export default function Pagos() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("pagos");
  const [pagos, setPagos] = useState([]);
  const [comprobantes, setComprobantes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingComprobantes, setLoadingComprobantes] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [searchComprobantes, setSearchComprobantes] = useState("");
  const [sortMode, setSortMode] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [currentPageComprobantes, setCurrentPageComprobantes] = useState(1);
  const [mostrarLista, setMostrarLista] = useState(false);

  // ✅ ESTADO PARA EL MODAL
  const [comprobanteSeleccionado, setComprobanteSeleccionado] = useState(null);

  useEffect(() => {
    fetchPagos();
    fetchComprobantes();
  }, []);

  async function fetchPagos() {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get("/api/pagos/");
      const data = Array.isArray(res.data) ? res.data : res.data.results || [];
      setPagos(data);
    } catch (err) {
      console.error(err);
      setError("No se pudieron obtener los pagos.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchComprobantes() {
    setLoadingComprobantes(true);
    try {
      const res = await axios.get("/api/comprobantes/");
      const data = Array.isArray(res.data) ? res.data : res.data.results || [];
      setComprobantes(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingComprobantes(false);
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

  function renderOrigen(p) {
    if (p.pedido) return `Pedido #${p.pedido}`;
    if (p.alquiler) return `Alquiler #${p.alquiler}`;
    return "Extraordinario";
  }

  function renderCliente(p) {
    const cliente = p.cliente_nombre || p.cliente?.nombre || p.cliente || "-";
    return String(cliente);
  }

  // ✅ FUNCIÓN PARA CERRAR MODAL
  const cerrarModal = () => {
    setComprobanteSeleccionado(null);
  };

  // ✅ FUNCIÓN PARA DESCARGAR PDF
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

  const handleVerComprobante = (comprobanteId) => {
    const comprobante = comprobantes.find(c => c.id_comprobante === comprobanteId);
    if (comprobante) {
      setComprobanteSeleccionado(comprobante);
    }
  };

  useEffect(() => {
    if (search.trim() || sortMode || dateFilter) {
      setMostrarLista(true);
    }
  }, [search, sortMode, dateFilter]);

  const pagosFiltrados = useMemo(() => {
    let result = [...pagos];

    if (search.trim()) {
      const s = search.toLowerCase();
      result = result.filter((p) => {
        const cliente = renderCliente(p).toLowerCase();
        const origen = renderOrigen(p).toLowerCase();
        const comp = String(p.comprobante_pago || "").toLowerCase();
        const nota = String(p.notas || "").toLowerCase();
        const monto = String(p.monto || "");

        return (
          cliente.includes(s) ||
          origen.includes(s) ||
          comp.includes(s) ||
          nota.includes(s) ||
          monto.includes(s)
        );
      });
    }

    if (dateFilter) {
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);

      if (dateFilter === "today") {
        result = result.filter((p) => {
          const d = new Date(p.fecha_pago);
          d.setHours(0, 0, 0, 0);
          return d.getTime() === hoy.getTime();
        });
      } else if (dateFilter === "week") {
        const inicio = new Date(hoy);
        inicio.setDate(hoy.getDate() - 7);
        result = result.filter((p) => {
          const d = new Date(p.fecha_pago);
          return d >= inicio && d <= hoy;
        });
      } else if (dateFilter === "month") {
        const mes = hoy.getMonth();
        const año = hoy.getFullYear();
        result = result.filter((p) => {
          const d = new Date(p.fecha_pago);
          return d.getMonth() === mes && d.getFullYear() === año;
        });
      }
    }

    if (sortMode === "INGRESO") {
      result = result.filter((p) => p.sentido === "INGRESO");
      result.sort((a, b) => new Date(b.fecha_pago) - new Date(a.fecha_pago));
    } else if (sortMode === "EGRESO") {
      result = result.filter((p) => p.sentido === "EGRESO");
      result.sort((a, b) => new Date(b.fecha_pago) - new Date(a.fecha_pago));
    } else if (sortMode === "RECENT") {
      result.sort((a, b) => new Date(b.fecha_pago) - new Date(a.fecha_pago));
    }

    return result;
  }, [pagos, search, sortMode, dateFilter]);

  const comprobantesFiltrados = useMemo(() => {
    let result = [...comprobantes];

    if (searchComprobantes.trim()) {
      const s = searchComprobantes.toLowerCase();
      result = result.filter((c) => {
        const nroComp = String(c.nro_comprobante || "").toLowerCase();
        const cliente = String(c.cliente_nombre || "").toLowerCase();
        const monto = String(c.monto || "");

        return nroComp.includes(s) || cliente.includes(s) || monto.includes(s);
      });
    }

    return result.sort(
      (a, b) => new Date(b.fecha_emision) - new Date(a.fecha_emision)
    );
  }, [comprobantes, searchComprobantes]);

  const stats = useMemo(() => {
    const ingresos = pagosFiltrados
      .filter((p) => p.sentido === "INGRESO")
      .reduce((sum, p) => sum + parseFloat(p.monto || 0), 0);

    const egresos = pagosFiltrados
      .filter((p) => p.sentido === "EGRESO")
    .reduce((sum, p) => sum + Math.abs(parseFloat(p.monto || 0)), 0);

    return {
      totalIngresos: ingresos,
      totalEgresos: egresos,
      balance: ingresos - egresos,
      cantidadPagos: pagosFiltrados.length,
    };
  }, [pagosFiltrados]);

  const statsComprobantes = useMemo(() => {
    const ingresosComp = comprobantesFiltrados
      .filter((c) => c.sentido === "INGRESO")
      .reduce((sum, c) => sum + parseFloat(c.monto || 0), 0);

    const egresosComp = comprobantesFiltrados
      .filter((c) => c.sentido === "EGRESO")
.reduce((sum, c) => sum + Math.abs(parseFloat(c.monto || 0)), 0);
    return {
      totalIngresos: ingresosComp,
      totalEgresos: egresosComp,
      balance: ingresosComp - egresosComp,
      total: comprobantesFiltrados.length,
    };
  }, [comprobantesFiltrados]);

  const totalPages = Math.ceil(pagosFiltrados.length / ITEMS_PER_PAGE) || 1;
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const pagosPaginados = pagosFiltrados.slice(startIndex, endIndex);

  const totalPagesComprobantes =
    Math.ceil(comprobantesFiltrados.length / ITEMS_PER_PAGE) || 1;
  const startIndexComprobantes =
    (currentPageComprobantes - 1) * ITEMS_PER_PAGE;
  const endIndexComprobantes =
    startIndexComprobantes + ITEMS_PER_PAGE;
  const comprobantesPaginados = comprobantesFiltrados.slice(
    startIndexComprobantes,
    endIndexComprobantes
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, sortMode, dateFilter]);

  useEffect(() => {
    setCurrentPageComprobantes(1);
  }, [searchComprobantes]);

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else if (currentPage <= 3) {
      pages.push(1, 2, 3, 4, "...", totalPages);
    } else if (currentPage >= totalPages - 2) {
      pages.push(
        1,
        "...",
        totalPages - 3,
        totalPages - 2,
        totalPages - 1,
        totalPages
      );
    } else {
      pages.push(
        1,
        "...",
        currentPage - 1,
        currentPage,
        currentPage + 1,
        "...",
        totalPages
      );
    }
    return pages;
  };

  const getPageNumbersComprobantes = () => {
    const pages = [];
    const maxVisible = 5;

    if (totalPagesComprobantes <= maxVisible) {
      for (let i = 1; i <= totalPagesComprobantes; i++) pages.push(i);
    } else if (currentPageComprobantes <= 3) {
      pages.push(1, 2, 3, 4, "...", totalPagesComprobantes);
    } else if (currentPageComprobantes >= totalPagesComprobantes - 2) {
      pages.push(
        1,
        "...",
        totalPagesComprobantes - 3,
        totalPagesComprobantes - 2,
        totalPagesComprobantes - 1,
        totalPagesComprobantes
      );
    } else {
      pages.push(
        1,
        "...",
        currentPageComprobantes - 1,
        currentPageComprobantes,
        currentPageComprobantes + 1,
        "...",
        totalPagesComprobantes
      );
    }
    return pages;
  };

  const resetFiltros = () => {
    setSearch("");
    setSortMode("");
    setDateFilter("");
    setMostrarLista(false);
  };

  return (
    <Layout title="Historial de Pagos">
      <div className="ent-card" style={{ background: "#FFFFFF" }}>
        {/* Header */}
        <div className="ent-header">
          <div className="ent-header-title">
            <h2 style={{ color: "#212121" }}>Gestión de Pagos y Comprobantes</h2>
            <p style={{ color: "#757575" }}>
              Movimientos financieros y comprobantes generados automáticamente
            </p>
          </div>
          <div
            className="ent-toolbar"
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              className="ent-refresh"
              onClick={() => {
                fetchPagos();
                fetchComprobantes();
              }}
              disabled={loading || loadingComprobantes}
              style={{
                background: "#FAFAFA",
                border: "1px solid #E0E0E0",
                color: "#F57F17",
                borderRadius: 8,
                padding: "8px 12px",
                cursor: "pointer",
              }}
            >
              <RefreshCw size={16} />
            </button>

            <button
              className="ent-btn-primary"
              onClick={() => navigate("/pagos/nuevo")}
              style={{
                background: "linear-gradient(135deg, #FFD54F 0%, #FFA726 100%)",
                color: "#000",
                fontWeight: 600,
                border: "none",
                borderRadius: 10,
                padding: "10px 20px",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              + Nuevo Pago
            </button>
          </div>
        </div>

        {/* PESTAÑAS */}
        <div
          style={{
            display: "flex",
            gap: 8,
            marginBottom: 24,
            borderBottom: "2px solid #E0E0E0",
          }}
        >
          <button
            onClick={() => setActiveTab("pagos")}
            style={{
              padding: "12px 24px",
              background: activeTab === "pagos" ? "#FFF9E6" : "transparent",
              border: "none",
              borderBottom:
                activeTab === "pagos" ? "3px solid #FFD54F" : "3px solid transparent",
              color: activeTab === "pagos" ? "#F57F17" : "#757575",
              fontWeight: 600,
              fontSize: 15,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
              transition: "all 0.2s",
            }}
          >
            <DollarSign size={18} />
            Historial de Pagos
            <span
              style={{
                background: activeTab === "pagos" ? "#FFD54F" : "#E0E0E0",
                color: activeTab === "pagos" ? "#000" : "#757575",
                padding: "2px 8px",
                borderRadius: 12,
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {pagos.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("comprobantes")}
            style={{
              padding: "12px 24px",
              background: activeTab === "comprobantes" ? "#F3E5F5" : "transparent",
              border: "none",
              borderBottom:
                activeTab === "comprobantes" ? "3px solid #9FA8DA" : "3px solid transparent",
              color: activeTab === "comprobantes" ? "#5E35B1" : "#757575",
              fontWeight: 600,
              fontSize: 15,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
              transition: "all 0.2s",
            }}
          >
            <Receipt size={18} />
            Comprobantes
            <span
              style={{
                background: activeTab === "comprobantes" ? "#9FA8DA" : "#E0E0E0",
                color: activeTab === "comprobantes" ? "#FFF" : "#757575",
                padding: "2px 8px",
                borderRadius: 12,
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {comprobantes.length}
            </span>
          </button>
        </div>

        {/* ========== PESTAÑA PAGOS ========== */}
        {activeTab === "pagos" && (
          <>
            {/* Estadísticas */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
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
                  <div style={{ background: "rgba(255,255,255,0.25)", padding: 6, borderRadius: 6 }}>
                    <TrendingUp size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>Ingresos</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: "bold", margin: 0 }}>
                  ${stats.totalIngresos.toLocaleString("es-AR", { minimumFractionDigits: 2 })}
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
                  <div style={{ background: "rgba(255,255,255,0.25)", padding: 6, borderRadius: 6 }}>
                    <TrendingDown size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>Egresos</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: "bold", margin: 0 }}>
                  ${stats.totalEgresos.toLocaleString("es-AR", { minimumFractionDigits: 2 })}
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
                  <div style={{ background: "rgba(0,0,0,0.1)", padding: 6, borderRadius: 6 }}>
                    <DollarSign size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Balance</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: "bold", margin: 0 }}>
                  ${stats.balance.toLocaleString("es-AR", { minimumFractionDigits: 2 })}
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
                  <div style={{ background: "rgba(255,255,255,0.25)", padding: 6, borderRadius: 6 }}>
                    <FileText size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>Total Pagos</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: "bold", margin: 0 }}>
                  {stats.cantidadPagos}
                </p>
              </div>
            </div>

            {/* Buscador */}
            <div style={{ position: "relative", marginBottom: 16 }}>
              <Search
                size={18}
                style={{
                  position: "absolute",
                  left: 14,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#B0B0B0",
                }}
              />
              <input
                type="text"
                placeholder="Buscar por cliente, origen, referencia o notas..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  padding: "12px 12px 12px 42px",
                  borderRadius: 10,
                  border: "1px solid #E0E0E0",
                  fontSize: 14,
                  width: "100%",
                  background: "#FFFEF7",
                }}
              />
            </div>

            {/* Filtros */}
            <div
              style={{
                display: "flex",
                gap: 12,
                marginBottom: 16,
                padding: "14px 18px",
                background: "linear-gradient(135deg, #FFFBF0 0%, #FFF5E1 100%)",
                borderRadius: 10,
                alignItems: "center",
                flexWrap: "wrap",
                border: "1px solid #FFE4A3",
              }}
            >
              <button
                onClick={() => setSortMode((prev) => (prev === "RECENT" ? "" : "RECENT"))}
                style={{
                  padding: "8px 18px",
                  borderRadius: 999,
                  border:
                    sortMode === "RECENT" ? "2px solid #DEB887" : "1px solid #FFE4A3",
                  background:
                    sortMode === "RECENT"
                      ? "linear-gradient(135deg, #FFF4D6 0%, #FFE8B3 100%)"
                      : "#FFFFFF",
                  color: sortMode === "RECENT" ? "#8B4513" : "#A0522D",
                  cursor: "pointer",
                  fontSize: 14,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Clock size={16} />
                Más recientes
              </button>

              <button
                onClick={() =>
                  setSortMode((prev) => (prev === "INGRESO" ? "" : "INGRESO"))
                }
                style={{
                  padding: "8px 18px",
                  borderRadius: 999,
                  border:
                    sortMode === "INGRESO"
                      ? "2px solid #16a34a"
                      : "1px solid #BBF7D0",
                  background: sortMode === "INGRESO" ? "#DCFCE7" : "#FFFFFF",
                  color: "#166534",
                  cursor: "pointer",
                  fontSize: 14,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <TrendingUp size={16} />
                Solo ingresos
              </button>

              <button
                onClick={() =>
                  setSortMode((prev) => (prev === "EGRESO" ? "" : "EGRESO"))
                }
                style={{
                  padding: "8px 18px",
                  borderRadius: 999,
                  border:
                    sortMode === "EGRESO" ? "2px solid #f97316" : "1px solid #FED7AA",
                  background: sortMode === "EGRESO" ? "#FFEDD5" : "#FFFFFF",
                  color: "#9A3412",
                  cursor: "pointer",
                  fontSize: 14,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <TrendingDown size={16} />
                Solo egresos
              </button>

              <div
                style={{
                  width: 1,
                  height: 26,
                  background: "#FFE4A3",
                  margin: "0 4px",
                }}
              />

              {["all", "today", "week", "month"].map((opt) => {
                const label =
                  opt === "all"
                    ? "Todos"
                    : opt === "today"
                    ? "Hoy"
                    : opt === "week"
                    ? "Esta semana"
                    : "Este mes";
                const active = dateFilter === opt;
                return (
                  <button
                    key={opt}
                    onClick={() =>
                      setDateFilter((prev) => (prev === opt ? "" : opt))
                    }
                    style={{
                      padding: "8px 16px",
                      borderRadius: 999,
                      border: active ? "2px solid #DEB887" : "1px solid #FFE4A3",
                      background: active ? "#FFF4D6" : "#FFFFFF",
                      color: active ? "#8B4513" : "#A0522D",
                      cursor: "pointer",
                      fontSize: 13,
                      fontWeight: 500,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {label}
                  </button>
                );
              })}

              {(sortMode || dateFilter || search.trim()) && (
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
                <span style={{ fontWeight: 500 }}>{error}</span>
              </div>
            )}

            {/* Lista de Pagos */}
            {loading ? (
              <div style={{ textAlign: "center", padding: 60 }}>
                <RefreshCw size={20} className="spin" color="#F57F17" />
                <span style={{ fontSize: 15, fontWeight: 500, marginLeft: 12 }}>
                  Cargando pagos...
                </span>
              </div>
            ) : !mostrarLista ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "60px 20px",
                  background: "#fafafa",
                  borderRadius: 12,
                  border: "2px dashed #e8a34d",
                }}
              >
                <FileText size={48} color="#e8a34d" style={{ marginBottom: 16 }} />
                <h3 style={{ color: "#c77c2a", marginBottom: 8, fontSize: 20 }}>
                  Usa los filtros o el buscador para ver pagos
                </h3>
                <p style={{ color: "#757575", fontSize: 14, marginBottom: 20 }}>
                  Seleccioná "Más recientes", filtrá por tipo o buscá por cliente para comenzar.
                </p>
                <button
                  onClick={() => {
                    setSortMode("RECENT");
                    setMostrarLista(true);
                  }}
                  style={{
                    background: "#fff9e6",
                    color: "#c77c2a",
                    border: "2px solid #e8a34d",
                    padding: "12px 24px",
                    borderRadius: 8,
                    fontSize: 15,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Clock size={18} />
                  Ver pagos más recientes
                </button>
              </div>
            ) : pagosPaginados.length === 0 ? (
              <div style={{ textAlign: "center", padding: 60 }}>
                <DollarSign size={48} color="#E0E0E0" />
                <p style={{ margin: 0, fontWeight: 600, color: "#212121", fontSize: 16 }}>
                  No hay pagos que coincidan
                </p>
              </div>
            ) : (
              <>
                {/* Tarjetas de Pagos */}
                <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 30 }}>
                  {pagosPaginados.map((p) => (
                    <div
                      key={p.id_pago}
                      style={{
                        background:
                          p.sentido === "INGRESO"
                            ? "linear-gradient(135deg, #FFF9E6 0%, #FFF3D6 100%)"
                            : "linear-gradient(135deg, #FFE8E8 0%, #FFD6D6 100%)",
                        border: "2px solid",
                        borderColor: p.sentido === "INGRESO" ? "#FFD54F" : "#FFCDD2",
                        borderRadius: 12,
                        padding: 24,
                        transition: "all 0.3s",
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
                          marginBottom: 20,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 20, fontWeight: "bold", color: "#212121", marginBottom: 6 }}>
                            Pago #{p.id_pago}
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#757575", fontSize: 13 }}>
                            <User size={14} />
                            <span style={{ fontWeight: 500 }}>{renderCliente(p)}</span>
                          </div>
                        </div>

                        <div style={{ textAlign: "right" }}>
                          <div
                            style={{
                              fontSize: 28,
                              fontWeight: "bold",
                              color: p.sentido === "INGRESO" ? "#43A047" : "#E53935",
                              marginBottom: 4,
                            }}
                          >
                            {p.sentido === "INGRESO" ? "+" : "-"}$
                            {parseFloat(p.monto || 0).toLocaleString("es-AR", {
                              minimumFractionDigits: 2,
                            })}
                          </div>
                          <div
                            style={{
                              display: "inline-block",
                              background:
                                p.sentido === "INGRESO"
                                  ? "linear-gradient(135deg, #81C784 0%, #66BB6A 100%)"
                                  : "linear-gradient(135deg, #EF5350 0%, #E53935 100%)",
                              color: "white",
                              padding: "4px 12px",
                              borderRadius: 6,
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            {p.sentido}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                          gap: 20,
                          marginBottom: 16,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 600, marginBottom: 6, textTransform: "uppercase" }}>
                            <FileText size={12} style={{ display: "inline", marginRight: 4 }} />
                            Origen
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: "#212121" }}>
                            {renderOrigen(p)}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 600, marginBottom: 6, textTransform: "uppercase" }}>
                            <Tag size={12} style={{ display: "inline", marginRight: 4 }} />
                            Tipo
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: "#212121" }}>
                            {TIPO_PAGO_LABEL[p.tipo_pago] || p.tipo_pago || "-"}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 600, marginBottom: 6, textTransform: "uppercase" }}>
                            <CreditCard size={12} style={{ display: "inline", marginRight: 4 }} />
                            Método
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: "#212121" }}>
                            {METODO_PAGO_LABEL[p.metodo_pago] || p.metodo_pago || "-"}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 600, marginBottom: 6, textTransform: "uppercase" }}>
                            <Calendar size={12} style={{ display: "inline", marginRight: 4 }} />
                            Fecha
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: "#212121" }}>
                            {formatFecha(p.fecha_pago)}
                          </div>
                        </div>
                      </div>

                      {p.notas && (
                        <div style={{ background: "rgba(255,255,255,0.6)", padding: 12, borderRadius: 8, marginTop: 12 }}>
                          <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 600, marginBottom: 4, textTransform: "uppercase" }}>
                            Notas
                          </div>
                          <div style={{ fontSize: 13, color: "#424242" }}>{p.notas}</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Paginación Pagos */}
                {totalPages > 1 && (
                  <nav aria-label="Navegación de páginas" style={{ marginTop: 24 }}>
                    <ul
                      style={{
                        display: "flex",
                        listStyle: "none",
                        padding: 0,
                        margin: 0,
                        justifyContent: "center",
                        gap: "4px",
                        flexWrap: "wrap",
                      }}
                    >
                      <li>
                        <button
                          onClick={() => setCurrentPage(1)}
                          disabled={currentPage === 1}
                          style={{
                            padding: "8px 12px",
                            border: "1px solid #FFE4A3",
                            background: "#FFFFFF",
                            color: "#A0522D",
                            cursor: currentPage === 1 ? "not-allowed" : "pointer",
                            borderRadius: "4px",
                            fontSize: "14px",
                            fontWeight: 600,
                            opacity: currentPage === 1 ? 0.5 : 1,
                          }}
                        >
                          <ChevronLeft size={16} />
                          <ChevronLeft size={16} style={{ marginLeft: -8 }} />
                        </button>
                      </li>

                      <li>
                        <button
                          onClick={() => setCurrentPage(currentPage - 1)}
                          disabled={currentPage === 1}
                          style={{
                            padding: "8px 12px",
                            border: "1px solid #FFE4A3",
                            background: "#FFFFFF",
                            color: "#A0522D",
                            cursor: currentPage === 1 ? "not-allowed" : "pointer",
                            borderRadius: "4px",
                            fontSize: "14px",
                            fontWeight: 600,
                            opacity: currentPage === 1 ? 0.5 : 1,
                          }}
                        >
                          <ChevronLeft size={16} />
                        </button>
                      </li>

                      {getPageNumbers().map((page, index) =>
                        page === "..." ? (
                          <li key={`ellipsis-${index}`}>
                            <span style={{ padding: "8px 12px", color: "#9E9E9E", fontSize: "14px" }}>...</span>
                          </li>
                        ) : (
                          <li key={page}>
                            <button
                              onClick={() => setCurrentPage(page)}
                              style={{
                                padding: "8px 12px",
                                border: "1px solid #FFE4A3",
                                background:
                                  currentPage === page
                                    ? "linear-gradient(135deg, #FFF4D6 0%, #FFE5B3 100%)"
                                    : "#FFFFFF",
                                color: currentPage === page ? "#5D4037" : "#A0522D",
                                cursor: "pointer",
                                borderRadius: "4px",
                                fontSize: "14px",
                                fontWeight: currentPage === page ? "700" : "600",
                              }}
                            >
                              {page}
                            </button>
                          </li>
                        )
                      )}

                      <li>
                        <button
                          onClick={() => setCurrentPage(currentPage + 1)}
                          disabled={currentPage === totalPages}
                          style={{
                            padding: "8px 12px",
                            border: "1px solid #FFE4A3",
                            background: "#FFFFFF",
                            color: "#A0522D",
                            cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                            borderRadius: "4px",
                            fontSize: "14px",
                            fontWeight: 600,
                            opacity: currentPage === totalPages ? 0.5 : 1,
                          }}
                        >
                          <ChevronRight size={16} />
                        </button>
                      </li>

                      <li>
                        <button
                          onClick={() => setCurrentPage(totalPages)}
                          disabled={currentPage === totalPages}
                          style={{
                            padding: "8px 12px",
                            border: "1px solid #FFE4A3",
                            background: "#FFFFFF",
                            color: "#A0522D",
                            cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                            borderRadius: "4px",
                            fontSize: "14px",
                            fontWeight: 600,
                            opacity: currentPage === totalPages ? 0.5 : 1,
                          }}
                        >
                          <ChevronRight size={16} />
                          <ChevronRight size={16} style={{ marginLeft: -8 }} />
                        </button>
                      </li>
                    </ul>
                  </nav>
                )}
              </>
            )}
          </>
        )}

        {/* ========== PESTAÑA COMPROBANTES ========== */}
        {activeTab === "comprobantes" && (
          <>
            {/* Estadísticas Comprobantes */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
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
                  <div style={{ background: "rgba(255,255,255,0.25)", padding: 6, borderRadius: 6 }}>
                    <TrendingUp size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>Ingresos</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: "bold", margin: 0 }}>
                  ${statsComprobantes.totalIngresos.toLocaleString("es-AR", { minimumFractionDigits: 2 })}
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
                  <div style={{ background: "rgba(255,255,255,0.25)", padding: 6, borderRadius: 6 }}>
                    <TrendingDown size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>Egresos</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: "bold", margin: 0 }}>
                  ${statsComprobantes.totalEgresos.toLocaleString("es-AR", { minimumFractionDigits: 2 })}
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
                  <div style={{ background: "rgba(255,255,255,0.25)", padding: 6, borderRadius: 6 }}>
                    <DollarSign size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>Balance</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: "bold", margin: 0 }}>
                  ${statsComprobantes.balance.toLocaleString("es-AR", { minimumFractionDigits: 2 })}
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
                  <div style={{ background: "rgba(0,0,0,0.1)", padding: 6, borderRadius: 6 }}>
                    <Receipt size={20} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Total</span>
                </div>
                <p style={{ fontSize: 26, fontWeight: "bold", margin: 0 }}>
                  {statsComprobantes.total}
                </p>
              </div>
            </div>

            {/* Buscador Comprobantes */}
            <div style={{ position: "relative", marginBottom: 24 }}>
              <Search
                size={18}
                style={{
                  position: "absolute",
                  left: 14,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#B0B0B0",
                }}
              />
              <input
                type="text"
                placeholder="Buscar por número, cliente o monto..."
                value={searchComprobantes}
                onChange={(e) => setSearchComprobantes(e.target.value)}
                style={{
                  padding: "12px 12px 12px 42px",
                  borderRadius: 10,
                  border: "1px solid #E0E0E0",
                  fontSize: 14,
                  width: "100%",
                  background: "#F3E5F5",
                }}
              />
            </div>

            {/* Lista de Comprobantes */}
            {loadingComprobantes ? (
              <div style={{ textAlign: "center", padding: 60 }}>
                <RefreshCw size={20} className="spin" color="#5E35B1" />
                <span style={{ fontSize: 15, fontWeight: 500, marginLeft: 12 }}>
                  Cargando comprobantes...
                </span>
              </div>
            ) : comprobantesPaginados.length === 0 ? (
              <div style={{ textAlign: "center", padding: 60 }}>
                <Receipt size={48} color="#E0E0E0" />
                <p style={{ margin: 0, fontWeight: 600, color: "#212121", fontSize: 16 }}>
                  No hay comprobantes que coincidan
                </p>
              </div>
            ) : (
              <>
                {/* Tarjetas de Comprobantes */}
                <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 30 }}>
                  {comprobantesPaginados.map((c) => (
                    <div
                      key={c.id_comprobante}
                      style={{
                        background: "linear-gradient(135deg, #F3E5F5 0%, #E1BEE7 100%)",
                        border: "2px solid #CE93D8",
                        borderRadius: 12,
                        padding: 24,
                        transition: "all 0.3s",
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
                          marginBottom: 20,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 20, fontWeight: "bold", color: "#4A148C", marginBottom: 6 }}>
                            {c.nro_comprobante}
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#757575", fontSize: 13 }}>
                            <User size={14} />
                            <span style={{ fontWeight: 500 }}>{c.cliente_nombre || "-"}</span>
                          </div>
                        </div>

                        <div style={{ textAlign: "right" }}>
                          <div
                            style={{
                              fontSize: 28,
                              fontWeight: "bold",
                              color: c.sentido === "INGRESO" ? "#43A047" : "#E53935",
                              marginBottom: 4,
                            }}
                          >
                            {c.sentido === "INGRESO" ? "+" : "-"}$
                            {parseFloat(c.monto || 0).toLocaleString("es-AR", {
                              minimumFractionDigits: 2,
                            })}
                          </div>
                          <div
                            style={{
                              display: "inline-block",
                              background:
                                c.sentido === "INGRESO"
                                  ? "linear-gradient(135deg, #81C784 0%, #66BB6A 100%)"
                                  : "linear-gradient(135deg, #EF5350 0%, #E53935 100%)",
                              color: "white",
                              padding: "4px 12px",
                              borderRadius: 6,
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            {c.sentido}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                          gap: 20,
                          marginBottom: 16,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 600, marginBottom: 6, textTransform: "uppercase" }}>
                            <Calendar size={12} style={{ display: "inline", marginRight: 4 }} />
                            Fecha emisión
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: "#212121" }}>
                            {formatFecha(c.fecha_emision)}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 600, marginBottom: 6, textTransform: "uppercase" }}>
                            <Tag size={12} style={{ display: "inline", marginRight: 4 }} />
                            Concepto
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: "#212121" }}>
                            {c.concepto || TIPO_PAGO_LABEL[c.tipo_pago] || "-"}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 600, marginBottom: 6, textTransform: "uppercase" }}>
                            <CreditCard size={12} style={{ display: "inline", marginRight: 4 }} />
                            Método
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: "#212121" }}>
                            {METODO_PAGO_LABEL[c.metodo_pago] || c.metodo_pago || "-"}
                          </div>
                        </div>
                      </div>

                      {/* Botones de acción */}
                      <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
                        <button
                          onClick={() => handleVerComprobante(c.id_comprobante)}
                          style={{
                            flex: 1,
                            background: "linear-gradient(135deg, #9FA8DA 0%, #7986CB 100%)",
                            color: "white",
                            border: "none",
                            padding: "10px 16px",
                            borderRadius: 8,
                            fontSize: 14,
                            fontWeight: 600,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                          }}
                        >
                          <Eye size={16} />
                          Ver comprobante
                        </button>

                        <button
                          onClick={() => handleCrearPdf(c.id_comprobante)}
                          style={{
                            flex: 1,
                            background: "#FFFFFF",
                            color: "#5E35B1",
                            border: "2px solid #9FA8DA",
                            padding: "10px 16px",
                            borderRadius: 8,
                            fontSize: 14,
                            fontWeight: 600,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                          }}
                        >
                          <Download size={16} />
                          Descargar PDF
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Paginación Comprobantes */}
                {totalPagesComprobantes > 1 && (
                  <nav aria-label="Navegación de páginas de comprobantes" style={{ marginTop: 24 }}>
                    <ul
                      style={{
                        display: "flex",
                        listStyle: "none",
                        padding: 0,
                        margin: 0,
                        justifyContent: "center",
                        gap: "4px",
                        flexWrap: "wrap",
                      }}
                    >
                      <li>
                        <button
                          onClick={() => setCurrentPageComprobantes(1)}
                          disabled={currentPageComprobantes === 1}
                          style={{
                            padding: "8px 12px",
                            border: "1px solid #CE93D8",
                            background: "#FFFFFF",
                            color: "#5E35B1",
                            cursor: currentPageComprobantes === 1 ? "not-allowed" : "pointer",
                            borderRadius: "4px",
                            fontSize: "14px",
                            fontWeight: 600,
                            opacity: currentPageComprobantes === 1 ? 0.5 : 1,
                          }}
                        >
                          <ChevronLeft size={16} />
                          <ChevronLeft size={16} style={{ marginLeft: -8 }} />
                        </button>
                      </li>

                      <li>
                        <button
                          onClick={() => setCurrentPageComprobantes(currentPageComprobantes - 1)}
                          disabled={currentPageComprobantes === 1}
                          style={{
                            padding: "8px 12px",
                            border: "1px solid #CE93D8",
                            background: "#FFFFFF",
                            color: "#5E35B1",
                            cursor: currentPageComprobantes === 1 ? "not-allowed" : "pointer",
                            borderRadius: "4px",
                            fontSize: "14px",
                            fontWeight: 600,
                            opacity: currentPageComprobantes === 1 ? 0.5 : 1,
                          }}
                        >
                          <ChevronLeft size={16} />
                        </button>
                      </li>

                      {getPageNumbersComprobantes().map((page, index) =>
                        page === "..." ? (
                          <li key={`ellipsis-comp-${index}`}>
                            <span style={{ padding: "8px 12px", color: "#9E9E9E", fontSize: "14px" }}>...</span>
                          </li>
                        ) : (
                          <li key={page}>
                            <button
                              onClick={() => setCurrentPageComprobantes(page)}
                              style={{
                                padding: "8px 12px",
                                border: "1px solid #CE93D8",
                                background:
                                  currentPageComprobantes === page
                                    ? "linear-gradient(135deg, #F3E5F5 0%, #E1BEE7 100%)"
                                    : "#FFFFFF",
                                color: currentPageComprobantes === page ? "#4A148C" : "#5E35B1",
                                cursor: "pointer",
                                borderRadius: "4px",
                                fontSize: "14px",
                                fontWeight: currentPageComprobantes === page ? "700" : "600",
                              }}
                            >
                              {page}
                            </button>
                          </li>
                        )
                      )}

                      <li>
                        <button
                          onClick={() => setCurrentPageComprobantes(currentPageComprobantes + 1)}
                          disabled={currentPageComprobantes === totalPagesComprobantes}
                          style={{
                            padding: "8px 12px",
                            border: "1px solid #CE93D8",
                            background: "#FFFFFF",
                            color: "#5E35B1",
                            cursor: currentPageComprobantes === totalPagesComprobantes ? "not-allowed" : "pointer",
                            borderRadius: "4px",
                            fontSize: "14px",
                            fontWeight: 600,
                            opacity: currentPageComprobantes === totalPagesComprobantes ? 0.5 : 1,
                          }}
                        >
                          <ChevronRight size={16} />
                        </button>
                      </li>

                      <li>
                        <button
                          onClick={() => setCurrentPageComprobantes(totalPagesComprobantes)}
                          disabled={currentPageComprobantes === totalPagesComprobantes}
                          style={{
                            padding: "8px 12px",
                            border: "1px solid #CE93D8",
                            background: "#FFFFFF",
                            color: "#5E35B1",
                            cursor: currentPageComprobantes === totalPagesComprobantes ? "not-allowed" : "pointer",
                            borderRadius: "4px",
                            fontSize: "14px",
                            fontWeight: 600,
                            opacity: currentPageComprobantes === totalPagesComprobantes ? 0.5 : 1,
                          }}
                        >
                          <ChevronRight size={16} />
                          <ChevronRight size={16} style={{ marginLeft: -8 }} />
                        </button>
                      </li>
                    </ul>
                  </nav>
                )}
              </>
            )}
          </>
        )}

        {/* MODAL DE COMPROBANTE */}
        {comprobanteSeleccionado && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: "rgba(0,0,0,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 9999,
              padding: 20,
              overflowY: "auto",
            }}onClick={cerrarModal}
          >
            <div
              style={{
                background: "white",
                borderRadius: 12,
                maxWidth: 600,
                width: "100%",
                boxShadow: "0 25px 50px rgba(0,0,0,0.3)",
                marginTop: 40,
                marginBottom: 40,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "16px 24px",
                  borderBottom: "1px solid #E0E0E0",
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    color: "#212121",
                    fontSize: 18,
                    fontWeight: 700,
                  }}
                >
                  Comprobante
                </h3>
                <button
                  onClick={cerrarModal}
                  style={{
                    background: "none",
                    border: "none",
                    fontSize: 24,
                    cursor: "pointer",
                    color: "#757575",
                  }}
                >
                  ×
                </button>
              </div>

              {/* Contenido scrolleable */}
              <div style={{ maxHeight: "75vh", overflowY: "auto" }}>
                {/* Encabezado */}
                <div
                  style={{
                    background: comprobanteSeleccionado.sentido === "INGRESO"
                      ? "linear-gradient(135deg, #81C784 0%, #66BB6A 100%)"
                      : "linear-gradient(135deg, #EF5350 0%, #E53935 100%)",
                    color: "white",
                    padding: 24,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                  }}
                >
                  <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
                    <Receipt size={40} />
                    <div>
                      <h2 style={{ margin: "0 0 4px 0", fontSize: 28, fontWeight: "bold" }}>
                        Hollywood
                      </h2>
                      <h2 style={{ margin: "0 0 8px 0", fontSize: 28, fontWeight: "bold" }}>
                        Producciones
                      </h2>
                      <p style={{ margin: 0, fontSize: 13, opacity: 0.9 }}>
                        Servicios de alquiler de vajilla y ambientaciones
                      </p>
                    </div>
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 11, opacity: 0.8, marginBottom: 4, fontWeight: 600 }}>
                      COMPROBANTE
                    </div>
                    <div style={{ fontSize: 18, fontWeight: "bold", marginBottom: 12 }}>
                      {comprobanteSeleccionado.nro_comprobante}
                    </div>
                    <div style={{ fontSize: 11, opacity: 0.8 }}>
                      Fecha de emisión: {formatFecha(comprobanteSeleccionado.fecha_emision).split(",")[0]}
                    </div>
                  </div>
                </div>

                {/* Info empresa */}
                <div style={{ padding: "16px 24px", background: "#F9F9F9", fontSize: 13, color: "#424242" }}>
                  <p style={{ margin: "4px 0" }}>
                    <strong>CUIT:</strong> 30-00000000-0
                  </p>
                  <p style={{ margin: "4px 0" }}>
                    <strong>Dirección:</strong> Salta, Argentina
                  </p>
                  <p style={{ margin: "4px 0" }}>
                    <strong>Teléfono:</strong> +54 387 XXX-XXXX
                  </p>
                  <p style={{ margin: "4px 0" }}>
                    <strong>Email:</strong> contacto@hollywood.com
                  </p>
                </div>

                {/* Datos cliente */}
                <div style={{ padding: "20px 24px", borderBottom: "1px solid #E0E0E0" }}>
                  <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 700, marginBottom: 12, textTransform: "uppercase" }}>
                    Datos del cliente
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "#212121" }}>
                    {comprobanteSeleccionado.cliente_nombre || "-"}
                  </div>
                </div>

                {/* Detalles pago */}
                <div
                  style={{
                    background: "#FFF3E0",
                    border: "1px solid #FFE0B2",
                    borderRadius: 8,
                    padding: 20,
                    margin: "20px 24px",
                  }}
                >
                  <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 700, marginBottom: 16, textTransform: "uppercase" }}>
                    Detalles del pago
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 16 }}>
                    <div>
                      <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 600, marginBottom: 6 }}>
                        Tipo de pago
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: "#212121" }}>
                        {TIPO_PAGO_LABEL[comprobanteSeleccionado.tipo_pago] || comprobanteSeleccionado.concepto || "-"}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 600, marginBottom: 6 }}>
                        Método de pago
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: "#212121" }}>
                        {METODO_PAGO_LABEL[comprobanteSeleccionado.metodo_pago] || "-"}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      borderTop: "1px solid #FFE0B2",
                      paddingTop: 16,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 700, color: "#212121" }}>
                      MONTO {comprobanteSeleccionado.sentido}
                    </div>
                    <div
                      style={{
                        fontSize: 28,
                        fontWeight: "bold",
                        color: comprobanteSeleccionado.sentido === "INGRESO" ? "#43A047" : "#E53935",
                      }}
                    >
                      {comprobanteSeleccionado.sentido === "INGRESO" ? "+" : "-"}$
                      {parseFloat(comprobanteSeleccionado.monto || 0).toLocaleString("es-AR", {
                        minimumFractionDigits: 2,
                      })}
                    </div>
                  </div>
                </div>

                {/* Observaciones */}
                {comprobanteSeleccionado.observaciones && (
                  <div style={{ padding: "0 24px 20px 24px" }}>
                    <div style={{ fontSize: 11, color: "#9E9E9E", fontWeight: 700, marginBottom: 8, textTransform: "uppercase" }}>
                      Observaciones
                    </div>
                    <div style={{ fontSize: 13, color: "#424242", lineHeight: 1.6, background: "#F9F9F9", padding: 12, borderRadius: 6 }}>
                      {comprobanteSeleccionado.observaciones}
                    </div>
                  </div>
                )}

                {/* Footer */}
                <div
                  style={{
                    background: "#212121",
                    color: "white",
                    padding: "16px 24px",
                    textAlign: "center",
                    fontSize: 13,
                  }}
                >
                  <p style={{ margin: "0 0 4px 0", fontWeight: 600 }}>
                    Gracias por confiar en Hollywood Producciones
                  </p>
                  <p style={{ margin: 0, opacity: 0.8, fontSize: 12 }}>
                    Comprobante generado digitalmente - {formatFecha(comprobanteSeleccionado.fecha_emision)}
                  </p>
                </div>
              </div>

              {/* Botones */}
              <div
                style={{
                  display: "flex",
                  gap: 12,
                  padding: "16px 24px",
                  borderTop: "1px solid #E0E0E0",
                  background: "#FAFAFA",
                }}
              >
                <button
                  onClick={() => handleCrearPdf(comprobanteSeleccionado.id_comprobante)}
                  style={{
                    flex: 1,
                    background: "#FFD54F",
                    color: "#000",
                    border: "none",
                    padding: "12px 16px",
                    borderRadius: 8,
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  <Download size={16} />
                  Descargar PDF
                </button>

                <button
                  onClick={cerrarModal}
                  style={{
                    flex: 1,
                    background: "#E0E0E0",
                    color: "#212121",
                    border: "none",
                    padding: "12px 16px",
                    borderRadius: 8,
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}