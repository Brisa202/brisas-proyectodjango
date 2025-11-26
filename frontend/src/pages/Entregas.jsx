// src/pages/Entregas.jsx
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import axios from "../api/axios";
import {
  Plus,
  RefreshCw,
  Trash2,
  Eye,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  Truck,
  TrendingUp,
  Search,
  Filter as FilterIcon,
  PackageCheck,  // 🔹 NUEVO: para entregas
  PackageX,      // 🔹 NUEVO: para retiros 
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const ESTADOS = [
  { value: "pendiente",    label: "Pendiente",    color: "#f59e0b" },
  { value: "entregado",    label: "Entregado",    color: "#10b981" },
  { value: "no_entregado", label: "No entregado", color: "#ef4444" },
  { value: "cancelado",    label: "Cancelado",    color: "#6b7280" },
];

// 🔹 NUEVO: Tipos de operación
const TIPOS_OPERACION = [
  { value: "todos",    label: "Todos",    color: "#64748b", icon: null },
  { value: "entrega",  label: "Entregas", color: "#10b981", icon: PackageCheck },
  { value: "retiro",   label: "Retiros",  color: "#f59e0b", icon: PackageX },
];

const getEstadoConfig = (estado) => {
  switch (estado) {
    case "pendiente":
      return { color: "#f59e0b", bg: "#fef3c7", icon: Clock,       label: "Pendiente" };
    case "entregado":
      return { color: "#10b981", bg: "#d1fae5", icon: CheckCircle2, label: "Entregado" };
    case "no_entregado":
      return { color: "#ef4444", bg: "#fee2e2", icon: XCircle,    label: "No entregado" };
    case "cancelado":
      return { color: "#6b7280", bg: "#f3f4f6", icon: XCircle,    label: "Cancelado" };
    default:
      return { color: "#64748b", bg: "#f1f5f9", icon: Clock,      label: estado };
  }
};

// 🔹 NUEVO: Función para obtener config del tipo de operación
const getTipoOperacionConfig = (tipo) => {
  switch (tipo) {
    case "entrega":
      return { 
        color: "#10b981", 
        bg: "#d1fae5", 
        icon: PackageCheck, 
        label: "Entrega",
        emoji: "📦"
      };
    case "retiro":
      return { 
        color: "#f59e0b", 
        bg: "#fef3c7", 
        icon: PackageX, 
        label: "Retiro",
        emoji: "🔄"
      };
    default:
      return { 
        color: "#64748b", 
        bg: "#f1f5f9", 
        icon: PackageCheck, 
        label: "Operación",
        emoji: "📋"
      };
  }
};

/* =========================================================
   TARJETA DE ENTREGA/RETIRO (ACTUALIZADA)
   ========================================================= */
function EntregaCard({ entrega, onView, onDelete, onMap, isAdmin }) {
  const estadoConfig = getEstadoConfig(entrega.estado_entrega);
  const tipoConfig = getTipoOperacionConfig(entrega.tipo_operacion); // 🔹 NUEVO
  const IconoEstado = estadoConfig.icon;
  const IconoTipo = tipoConfig.icon; // 🔹 NUEVO

  const fecha = new Date(entrega.fecha_hora_entrega);
  const hora = fecha.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const dia = fecha.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "short",
  });

  const entregaId = entrega.id ?? entrega.id_entrega;

  return (
    <div
      style={{
        background: "#FFFFFF",
        borderRadius: 16,
        padding: 20,
        border: `2px solid ${estadoConfig.color}`,
        boxShadow: "0 4px 8px rgba(0,0,0,0.08)",
        transition: "all 0.3s ease",
        position: "relative",
        overflow: "hidden",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-2px)";
        e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.14)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.boxShadow = "0 4px 8px rgba(0,0,0,0.08)";
      }}
    >
      {/* Barra lateral */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 6,
          background: estadoConfig.color,
        }}
      />

      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              background: estadoConfig.bg,
              borderRadius: 12,
              padding: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Clock size={24} color={estadoConfig.color} />
          </div>
          <div>
            <div
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: "#1e293b",
              }}
            >
              {hora}
            </div>
            <div
              style={{
                fontSize: 13,
                color: "#64748b",
                textTransform: "capitalize",
              }}
            >
              {dia}
            </div>
          </div>
        </div>

        <div
          style={{
            background: estadoConfig.bg,
            color: estadoConfig.color,
            padding: "8px 16px",
            borderRadius: 20,
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <IconoEstado size={14} />
          {estadoConfig.label}
        </div>
      </div>

      {/* 🔹 NUEVO: Badge de tipo de operación */}
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          background: tipoConfig.bg,
          color: tipoConfig.color,
          padding: "6px 12px",
          borderRadius: 12,
          fontSize: 12,
          fontWeight: 600,
          marginBottom: 12,
        }}
      >
        {IconoTipo && <IconoTipo size={14} />}
        {tipoConfig.emoji} {tipoConfig.label}
      </div>

      {/* Info principal (sin datos sensibles) */}
      <div style={{ marginBottom: 16 }}>
        <div
          style={{
            fontSize: 18,
            fontWeight: 600,
            color: "#1e293b",
            marginBottom: 4,
          }}
        >
          {tipoConfig.label} #{entregaId}
        </div>
        <div
          style={{
            fontSize: 13,
            color: "#64748b",
          }}
        >
          Detalles completos (dirección y responsable) solo al abrir la operación.
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          paddingTop: 16,
          borderTop: "1px solid #f1f5f9",
        }}
      >
        <span
          style={{
            fontSize: 13,
            color: "#64748b",
            fontWeight: 500,
          }}
        >
          Alquiler #{entrega.alquiler?.id || entrega.alquiler_id}
        </span>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => onView(entregaId)}
            style={{
              background: "#3b82f6",
              color: "white",
              border: "none",
              borderRadius: 8,
              padding: "6px 12px",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 500,
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Eye size={14} />
            Ver
          </button>

          <button
            onClick={() => onMap(entrega)}
            disabled={!entrega.direccion}
            style={{
              background: entrega.direccion ? "#10b981" : "#e2e8f0",
              color: "white",
              border: "none",
              borderRadius: 8,
              padding: "6px 12px",
              cursor: entrega.direccion ? "pointer" : "not-allowed",
              fontSize: 13,
              fontWeight: 500,
              opacity: entrega.direccion ? 1 : 0.5,
            }}
          >
            🗺️
          </button>

          {isAdmin && (
            <button
              onClick={() => onDelete(entregaId)}
              style={{
                background: "#fee2e2",
                color: "#ef4444",
                border: "none",
                borderRadius: 8,
                padding: "6px 12px",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   VISTA AGENDA (sin cambios necesarios)
   ========================================================= */
function AgendaView({ entregas, onView, onDelete, onMap, isAdmin }) {
  const entregasPorFecha = useMemo(() => {
    const grupos = {};
    entregas.forEach((e) => {
      if (!e.fecha_hora_entrega) return;
      const fecha = new Date(e.fecha_hora_entrega).toLocaleDateString("es-AR");
      if (!grupos[fecha]) grupos[fecha] = [];
      grupos[fecha].push(e);
    });
    return grupos;
  }, [entregas]);

  const fechasOrdenadas = Object.keys(entregasPorFecha).sort(
    (a, b) =>
      new Date(a.split("/").reverse().join("-")) -
      new Date(b.split("/").reverse().join("-"))
  );

  return (
    <div style={{ padding: 24 }}>
      {fechasOrdenadas.map((fecha) => (
        <div key={fecha} style={{ marginBottom: 32 }}>
          <h3
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: "#1e293b",
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Calendar size={20} />
            {fecha}
          </h3>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
              gap: 20,
            }}
          >
            {entregasPorFecha[fecha]
              .sort(
                (a, b) =>
                  new Date(a.fecha_hora_entrega) -
                  new Date(b.fecha_hora_entrega)
              )
              .map((entrega) => (
                <EntregaCard
                  key={entrega.id}
                  entrega={entrega}
                  onView={onView}
                  onDelete={onDelete}
                  onMap={onMap}
                  isAdmin={isAdmin}
                />
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
/* =========================================================
   COMPONENTE PRINCIPAL
   ========================================================= */
export default function Entregas() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();

  const [items, setItems] = useState([]);
  const [estadoFiltro, setEstadoFiltro] = useState("todos");
  const [tipoOperacionFiltro, setTipoOperacionFiltro] = useState("todos"); // 🔹 NUEVO
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [filtroRecientes, setFiltroRecientes] = useState(false);
  const [mostrarLista, setMostrarLista] = useState(false);

  const [mapEntrega, setMapEntrega] = useState(null);

  // 🔹 ACTUALIZADO: Estadísticas que incluyen tipo de operación
  const stats = useMemo(() => {
    const base = {
      total: items.length,
      pendiente: 0,
      entregado: 0,
      no_entregado: 0,
      cancelado: 0,
      // Nuevas estadísticas por tipo
      entregas: 0,
      retiros: 0,
    };

    items.forEach((e) => {
      // Contar por estado
      if (e.estado_entrega && base.hasOwnProperty(e.estado_entrega)) {
        base[e.estado_entrega] += 1;
      }
      
      // Contar por tipo de operación
      if (e.tipo_operacion === 'entrega') {
        base.entregas += 1;
      } else if (e.tipo_operacion === 'retiro') {
        base.retiros += 1;
      }
    });

    return base;
  }, [items]);

  // 🔹 ACTUALIZADO: Fetch con filtro de tipo de operación
  const fetchData = async () => {
    try {
      setLoading(true);
      setErr("");
      const params = {};
      
      if (estadoFiltro !== "todos") params.estado = estadoFiltro;
      if (tipoOperacionFiltro !== "todos") params.tipo_operacion = tipoOperacionFiltro; // 🔹 NUEVO
      
      const { data } = await axios.get("/api/entregas/", { params });
      setItems(Array.isArray(data) ? data : data.results || []);
    } catch (error) {
      console.error(error);
      setErr("No se pudo cargar el listado de entregas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estadoFiltro, tipoOperacionFiltro]); // 🔹 AGREGADO tipoOperacionFiltro

  // Mostrar lista cuando hay filtros/búsqueda o "Más recientes"
  useEffect(() => {
    if (search.trim() || estadoFiltro !== "todos" || tipoOperacionFiltro !== "todos" || filtroRecientes) {
      setMostrarLista(true);
    }
  }, [search, estadoFiltro, tipoOperacionFiltro, filtroRecientes]); // 🔹 AGREGADO tipoOperacionFiltro

  // Más recientes (top 20)
  const recientes = useMemo(() => {
    if (!filtroRecientes) return items;
    return [...items]
      .sort(
        (a, b) =>
          new Date(b.fecha_hora_entrega || b.id) -
          new Date(a.fecha_hora_entrega || a.id)
      )
      .slice(0, 20);
  }, [items, filtroRecientes]);

  // Filtro por búsqueda + estado + tipo
  const filtrados = useMemo(() => {
    const base = filtroRecientes ? recientes : items;
    const q = search.trim().toLowerCase();
    if (!q) return base;

    return base.filter((e) => {
      const dir = (e.direccion || "").toLowerCase();
      const idtxt = `#${e.id}`.toLowerCase();
      const alq = e.alquiler
        ? `#${e.alquiler.id} ${e.alquiler.cliente || ""}`.toLowerCase()
        : "";
      const tipo = (e.tipo_operacion || "").toLowerCase(); // 🔹 NUEVO
      
      return dir.includes(q) || idtxt.includes(q) || alq.includes(q) || tipo.includes(q);
    });
  }, [items, recientes, filtroRecientes, search]);

  const handleView = (id) => {
    navigate(`/entregas/${id}/editar`);
  };

  const handleDelete = async (id) => {
    if (!isAdmin) return;
    if (!window.confirm("¿Borrar esta entrega/retiro?")) return;

    try {
      await axios.delete(`/api/entregas/${id}/`);
      setItems((prev) => prev.filter((e) => e.id !== id));
    } catch (error) {
      console.error(error);
      alert("No se pudo borrar la entrega.");
    }
  };

  const openMap = (entrega) => {
    if (!entrega || !entrega.direccion) return;
    setMapEntrega(entrega);
  };

  const closeMap = () => setMapEntrega(null);

  return (
    <Layout>
      <div className="card">
        {/* HEADER */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 16,
            marginBottom: 20,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h3
              style={{
                margin: "0 0 6px 0",
                fontSize: 20,
                fontWeight: 700,
                color: "#111",
              }}
            >
              Entregas y Retiros
            </h3>
            <p className="muted">Gestión eficiente y privada de entregas y retiros</p>
          </div>

          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
              justifyContent: "flex-end",
            }}
          >
            {/* Buscador */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                background: "#fffdf2",
                borderRadius: 12,
                padding: "8px 14px",
                border: "1px solid #e2d18a",
                minWidth: 260,
              }}
            >
              <Search size={16} style={{ color: "#B0B0B0" }} />
              <input
                placeholder="Buscar por dirección, #entrega o #alquiler…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  border: "none",
                  outline: "none",
                  background: "transparent",
                  fontSize: 14,
                  paddingLeft: 8,
                  width: "100%",
                }}
              />
            </div>

            {/* Botón nueva entrega */}
            {isAdmin && (
              <button
                onClick={() => navigate("/entregas/nueva")}
                className="btn"
                style={{
                  background: "#ffd700",
                  color: "#111",
                  border: "1px solid #d6b73f",
                  padding: "8px 16px",
                  borderRadius: 12,
                  fontWeight: 500,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <Plus size={16} /> Nueva entrega/retiro
              </button>
            )}
          </div>
        </div>
{/* 🔹 BARRA DE FILTROS - DOS FILAS */}
<div
  style={{
    display: "flex",
    flexDirection: "column",
    gap: 12,
    marginBottom: 20,
    padding: "16px 20px",
    background: "linear-gradient(135deg, #FFFBF0 0%, #FFF5E1 100%)",
    borderRadius: 8,
    border: "1px solid #FFE4A3",
  }}
>
  {/* ========== PRIMERA FILA: Más recientes + Todos + Entregas + Retiros ========== */}
  <div
    style={{
      display: "flex",
      gap: 12,
      alignItems: "center",
      flexWrap: "wrap",
    }}
  >
    {/* Más recientes */}
    <button
      onClick={() => {
        const next = !filtroRecientes;
        setFiltroRecientes(next);
        if (next) {
          setEstadoFiltro("todos");
          setTipoOperacionFiltro("todos");
        }
      }}
      style={{
        padding: "10px 20px",
        borderRadius: 24,
        border: filtroRecientes
          ? "2px solid #DEB887"
          : "1px solid #FFE4A3",
        background: filtroRecientes
          ? "linear-gradient(135deg, #FFF4D6 0%, #FFE8B3 100%)"
          : "#FFF9E6",
        color: filtroRecientes ? "#8B4513" : "#C77C2A",
        cursor: "pointer",
        fontSize: 14,
        fontWeight: 500,
        display: "flex",
        alignItems: "center",
        gap: 8,
        transition: "all 0.2s",
        boxShadow: filtroRecientes
          ? "0 4px 12px rgba(222,184,135,0.25)"
          : "none",
      }}
    >
      <TrendingUp size={16} />
      Más recientes
    </button>

    {/* Filtros por tipo de operación */}
    {TIPOS_OPERACION.map((tipo) => {
      const active = tipoOperacionFiltro === tipo.value;
      const IconoTipo = tipo.icon;
      const count = tipo.value === "entrega" ? stats.entregas : stats.retiros;

      return (
        <button
          key={tipo.value}
          onClick={() => {
            setTipoOperacionFiltro(tipo.value);
            setFiltroRecientes(false);
          }}
          style={{
            padding: "10px 20px",
            borderRadius: 24,
            border: active
              ? "2px solid #DEB887"
              : "1px solid #FFE4A3",
            background: active
              ? "linear-gradient(135deg, #FFF4D6 0%, #FFE8B3 100%)"
              : "#FFFFFF",
            color: active ? "#8B4513" : "#A0522D",
            cursor: "pointer",
            fontSize: 14,
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            gap: 8,
            transition: "all 0.2s",
            boxShadow: active
              ? "0 4px 12px rgba(222,184,135,0.25)"
              : "none",
          }}
        >
          {IconoTipo && <IconoTipo size={16} />}
          {tipo.label}
          <span style={{ fontSize: 12, opacity: 0.8 }}>
            ({count})
          </span>
        </button>
      );
    })}

    {/* Refrescar */}
    <button
      onClick={fetchData}
      style={{
        padding: "10px",
        borderRadius: 12,
        border: "1px solid #FFE4A3",
        background: "#FFFFFF",
        color: "#A0522D",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        marginLeft: "auto",
      }}
    >
      <RefreshCw size={18} />
    </button>
  </div>

  {/* ========== SEGUNDA FILA: Estados + Limpiar ========== */}
  <div
    style={{
      display: "flex",
      gap: 12,
      alignItems: "center",
      flexWrap: "wrap",
    }}
  >
    {/* Botones por estado */}
    {ESTADOS.map((estado) => {
      const active = estadoFiltro === estado.value;
      const count = stats[estado.value] || 0;

      return (
        <button
          key={estado.value}
          onClick={() => {
            setEstadoFiltro(estado.value);
            setFiltroRecientes(false);
          }}
          style={{
            padding: "10px 20px",
            borderRadius: 24,
            border: active
              ? "2px solid #DEB887"
              : "1px solid #FFE4A3",
            background: active
              ? "linear-gradient(135deg, #FFF4D6 0%, #FFE8B3 100%)"
              : "#FFFFFF",
            color: active ? "#8B4513" : "#A0522D",
            cursor: "pointer",
            fontSize: 14,
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            gap: 8,
            transition: "all 0.2s",
            boxShadow: active
              ? "0 4px 12px rgba(222,184,135,0.25)"
              : "none",
          }}
        >
          {estado.label}
          <span style={{ fontSize: 12, opacity: 0.8 }}>
            ({count})
          </span>
        </button>
      );
    })}

    {/* Botón limpiar filtros */}
    {(estadoFiltro !== "todos" ||
      tipoOperacionFiltro !== "todos" ||
      filtroRecientes ||
      search.trim()) && (
      <button
        onClick={() => {
          setEstadoFiltro("todos");
          setTipoOperacionFiltro("todos");
          setFiltroRecientes(false);
          setSearch("");
          setMostrarLista(false);
        }}
        style={{
          padding: "10px 20px",
          borderRadius: 24,
          border: "2px solid #fecaca",
          background: "#fff",
          color: "#ef4444",
          fontWeight: 600,
          fontSize: 14,
          cursor: "pointer",
          transition: "all 0.25s ease",
        }}
      >
        Limpiar filtros
      </button>
    )}
  </div>
</div>

        {/* CONTENIDO */}
        <div>
          {loading && (
            <p
              className="muted"
              style={{ textAlign: "center", padding: 40 }}
            >
              Cargando entregas y retiros…
            </p>
          )}

          {!loading && err && (
            <p
              className="muted"
              style={{
                textAlign: "center",
                padding: 40,
                color: "#E53935",
              }}
            >
              {err}
            </p>
          )}

          {/* Mensaje sin filtros */}
          {!loading && !err && !mostrarLista && (
            <div
              style={{
                textAlign: "center",
                padding: "60px 20px",
                background: "#fafafa",
                borderRadius: 12,
                border: "2px dashed #e8a34d",
              }}
            >
              <FilterIcon
                size={48}
                color="#e8a34d"
                style={{ marginBottom: 16 }}
              />
              <h3
                style={{
                  color: "#c77c2a",
                  marginBottom: 8,
                  fontSize: 20,
                }}
              >
                Usa los filtros o el buscador para ver entregas/retiros
              </h3>
              <p
                style={{
                  color: "#757575",
                  fontSize: 14,
                  marginBottom: 20,
                }}
              >
                Selecciona &quot;Más recientes&quot;, filtrá por tipo o estado
                para comenzar.
              </p>
              <button
                onClick={() => setFiltroRecientes(true)}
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
                <TrendingUp size={18} />
                Ver más recientes
              </button>
            </div>
          )}

          {!loading && mostrarLista && filtrados.length === 0 && (
            <p
              className="muted"
              style={{ textAlign: "center", padding: 40 }}
            >
              No se encontraron entregas/retiros con los filtros aplicados.
            </p>
          )}

          {!loading && mostrarLista && filtrados.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <AgendaView
                entregas={filtrados}
                onView={handleView}
                onDelete={handleDelete}
                onMap={openMap}
                isAdmin={isAdmin}
              />
            </div>
          )}
        </div>
      </div>

      {/* MODAL MAPA */}
      {mapEntrega && (
        <>
          <div
            onClick={closeMap}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.5)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
              zIndex: 50,
            }}
          />
          <div
            style={{
              position: "fixed",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              background: "#FFFFFF",
              borderRadius: 20,
              padding: 24,
              maxWidth: 800,
              width: "90%",
              maxHeight: "90vh",
              boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
              zIndex: 51,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <h3
                style={{
                  fontSize: 24,
                  fontWeight: 700,
                  color: "#1e293b",
                  margin: 0,
                }}
              >
                📍 Ubicación {mapEntrega.tipo_operacion === 'retiro' ? 'retiro' : 'entrega'} #{mapEntrega.id}
              </h3>
              <button
                onClick={closeMap}
                style={{
                  background: "transparent",
                  border: "none",
                  fontSize: 32,
                  color: "#64748b",
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>

            <p
              style={{
                color: "#64748b",
                marginBottom: 16,
                fontSize: 16,
              }}
            >
              {mapEntrega.direccion}
            </p>

            <div style={{ borderRadius: 12, overflow: "hidden", flex: 1 }}>
              <iframe
                title="Mapa entrega"
                src={`https://www.google.com/maps?q=${encodeURIComponent(
                  mapEntrega.direccion
                )}&output=embed`}
                width="100%"
                height="100%"
                style={{ border: "none" }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}