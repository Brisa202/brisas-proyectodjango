import { useEffect, useState, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import axios from "../api/axios";
import {
  ArrowLeft,
  Save,
  CheckCircle2,
  AlertCircle,
  PackageCheck,
  PackageX,
  Clock,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { confirm } from "./alerts";

// Estilos para scrollbar personalizado
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement("style");
  styleSheet.textContent = `
    .custom-scrollbar::-webkit-scrollbar {
      width: 8px;
    }
    .custom-scrollbar::-webkit-scrollbar-track {
      background: #f1f5f9;
      border-radius: 10px;
    }
    .custom-scrollbar::-webkit-scrollbar-thumb {
      background: #cbd5e1;
      border-radius: 10px;
      transition: background 0.2s;
    }
    .custom-scrollbar::-webkit-scrollbar-thumb:hover {
      background: #94a3b8;
    }
  `;
  if (!document.head.querySelector('style[data-scrollbar]')) {
    styleSheet.setAttribute('data-scrollbar', 'true');
    document.head.appendChild(styleSheet);
  }
}

// ====================== HELPERS ======================
const formatInputDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
};

const ESTADOS_CONFIG = {
  pendiente: {
    color: "#f59e0b",
    bg: "#fef3c7",
    label: "Pendiente",
    icon: CheckCircle2,
  },
  entregado: {
    color: "#10b981",
    bg: "#d1fae5",
    label: "Entregado",
    icon: CheckCircle2,
  },
  no_entregado: {
    color: "#ef4444",
    bg: "#fee2e2",
    label: "No entregado",
    icon: AlertCircle,
  },
  cancelado: {
    color: "#6b7280",
    bg: "#f3f4f6",
    label: "Cancelado",
    icon: AlertCircle,
  },
};

const initialFormState = {
  alquiler_id: "",
  tipo_operacion: "entrega",
  fecha_hora_entrega: "",
  direccion: "",
  responsable_principal_id: "",
  responsable_principal_nombre: "",
  estado_entrega: "pendiente",
  fecha_hora_entrega_real: "",
};

// ====================== COMPONENTE ======================
export default function EntregaForm() {
  const navigate = useNavigate();
  const { id: rawId } = useParams();
  const id = rawId && rawId !== "undefined" ? rawId : null;
  const isEdit = !!id;
  const { isAdmin } = useAuth();

  // -------- Estados --------
  const [alquileres, setAlquileres] = useState([]);
  const [empleados, setEmpleados] = useState([]);
  const [form, setForm] = useState(initialFormState);
  const [initialData, setInitialData] = useState(initialFormState);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // 🔹 NUEVO: Estados para validación de horarios
  const [horariosOcupados, setHorariosOcupados] = useState([]);
  const [checkingHorario, setCheckingHorario] = useState(false);
  const [horarioConflicto, setHorarioConflicto] = useState(false);

  // 🔹 Estado para DEVOLUCIÓN
  const [showDevolucionModal, setShowDevolucionModal] = useState(false);
  const [devolucionObservaciones, setDevolucionObservaciones] = useState("");
  const [savingDevolucion, setSavingDevolucion] = useState(false);
  const [devolucionError, setDevolucionError] = useState("");

  // 🔹 Items del alquiler
  const [alquilerItems, setAlquilerItems] = useState([]);
  const [devolucionDetalles, setDevolucionDetalles] = useState([]);

  // -------- Memos y Helpers --------
  const choferes = useMemo(() => {
    const detect = (emp) => {
      const raw = `${emp.rol || emp.cargo || emp.puesto || ""}`.toLowerCase();
      return raw.includes("chofer") || raw.includes("driver");
    };
    const filt = empleados.filter(detect);
    return filt.length ? filt : empleados;
  }, [empleados]);

  const selectedAlquiler = useMemo(
    () => alquileres.find((a) => a.id === Number(form.alquiler_id)),
    [alquileres, form.alquiler_id]
  );

  const isRetiro = form.tipo_operacion === "retiro";
  const isEntrega = form.tipo_operacion === "entrega";
  const isEnvio = selectedAlquiler?.tipo_entrega === "envio";

  // 🔹 NUEVO: Función para verificar si un horario está ocupado
  const verificarHorarioOcupado = (fechaHora) => {
    if (!fechaHora) return false;
    
    // Si estamos editando, excluir el horario actual
    if (isEdit && initialData.fecha_hora_entrega === fechaHora) {
      return false;
    }

    return horariosOcupados.some(horario => {
      const horarioOcupado = new Date(horario).getTime();
      const horarioSeleccionado = new Date(fechaHora).getTime();
      return horarioOcupado === horarioSeleccionado;
    });
  };

  // 🔹 NUEVO: Cargar horarios ocupados cuando cambia la fecha
  useEffect(() => {
    const cargarHorariosOcupados = async () => {
      if (!form.fecha_hora_entrega) {
        setHorariosOcupados([]);
        return;
      }

      try {
        setCheckingHorario(true);
        const fecha = form.fecha_hora_entrega.split('T')[0];
        const { data } = await axios.get('/api/entregas/horarios_ocupados/', {
          params: { fecha }
        });
        
        setHorariosOcupados(data.horarios_ocupados || []);
        
        // Verificar si el horario actual está ocupado
        const ocupado = verificarHorarioOcupado(form.fecha_hora_entrega);
        setHorarioConflicto(ocupado);
        
        if (ocupado) {
          setErrorMsg("⚠️ Ya existe una entrega/retiro programada para este horario. Por favor selecciona otro.");
        }
      } catch (err) {
        console.error("Error al verificar horarios:", err);
      } finally {
        setCheckingHorario(false);
      }
    };

    // Solo verificar si no estamos en modo loading inicial
    if (!loading) {
      const timeoutId = setTimeout(cargarHorariosOcupados, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [form.fecha_hora_entrega, loading]);

  // Lógica para detectar si hay cambios o datos en el formulario
  const hasDataOrChanges = useMemo(() => {
    if (!isEdit) {
      return (
        !!form.alquiler_id ||
        !!form.fecha_hora_entrega ||
        !!form.direccion ||
        !!form.responsable_principal_id ||
        form.estado_entrega !== "pendiente" ||
        form.tipo_operacion !== "entrega"
      );
    }
    const currentFormCmp = { ...form, fecha_hora_entrega_real: undefined };
    const initialDataCmp = { ...initialData, fecha_hora_entrega_real: undefined };
    return JSON.stringify(currentFormCmp) !== JSON.stringify(initialDataCmp);
  }, [form, initialData, isEdit]);

  // -------- Carga de datos --------
  useEffect(() => {
    (async () => {
      try {
        if (!isEdit && !isAdmin) {
          navigate("/entregas", { replace: true });
          return;
        }

        if (isAdmin) {
          const [alqRes, empRes] = await Promise.all([
            axios.get("/api/alquileres/"),
            axios.get("/api/gestion-empleados/"),
          ]);
          setAlquileres(alqRes.data);
          setEmpleados(empRes.data);
        }

        if (isEdit && id) {
          const { data } = await axios.get(`/api/entregas/${id}/`);
          const loadedForm = {
            alquiler_id: String(data.alquiler_id || ""),
            tipo_operacion: data.tipo_operacion || "entrega",
            fecha_hora_entrega: formatInputDate(data.fecha_hora_entrega),
            direccion: data.direccion || "",
            responsable_principal_id: String(
              data.responsable_principal?.id_empleados || ""
            ),
            responsable_principal_nombre: data.responsable_principal
              ? `${data.responsable_principal.apellido}, ${data.responsable_principal.nombre}`
              : "",
            estado_entrega: data.estado_entrega || "pendiente",
            fecha_hora_entrega_real: data.fecha_hora_entrega_real || "",
          };
          setForm(loadedForm);
          setInitialData(loadedForm);

          if (data.alquiler_detalles && Array.isArray(data.alquiler_detalles)) {
            setAlquilerItems(data.alquiler_detalles);
          }
        }

        setLoading(false);
      } catch (err) {
        console.error(err);
        setErrorMsg("Error al cargar datos de la entrega.");
        setLoading(false);
      }
    })();
  }, [id, isAdmin, isEdit, navigate]);

  const disableFields = !isAdmin && isEdit;

  // -------- Handlers --------
  const handleChange = (e) => {
    if (disableFields) return;
    const { name, value } = e.target;

    // Limpiar error de horario al cambiar
    if (name === "fecha_hora_entrega") {
      setErrorMsg("");
      setHorarioConflicto(false);
    }

    if (name === "tipo_operacion") {
      const newIsRetiro = value === "retiro";
      setForm((prev) => ({
        ...prev,
        tipo_operacion: value,
        direccion: newIsRetiro ? "Retiro en local" : prev.direccion,
        responsable_principal_id: newIsRetiro ? "" : prev.responsable_principal_id,
      }));
      return;
    }

    if (name === "alquiler_id") {
      const alq = alquileres.find((a) => a.id === Number(value));
      const isAlqEnvio = alq?.tipo_entrega === "envio";
      const isAlqRetiro = alq?.tipo_entrega === "retiro";

      let newDireccion = form.direccion;
      let newFechaHora = form.fecha_hora_entrega;
      let newResponsable = form.responsable_principal_id;

      if (isAlqEnvio) {
        newDireccion = alq?.direccion_evento || "";
        newFechaHora = alq?.fecha_hora_evento
          ? formatInputDate(alq.fecha_hora_evento)
          : "";
      } else if (isAlqRetiro) {
        newDireccion = "Retiro en local";
        newFechaHora = alq?.fecha_hora_evento
          ? formatInputDate(alq.fecha_hora_evento)
          : form.fecha_hora_entrega;
        newResponsable = "";
      }

      setForm((prev) => ({
        ...prev,
        alquiler_id: value,
        direccion: newDireccion,
        fecha_hora_entrega: newFechaHora,
        responsable_principal_id: newResponsable,
      }));
      return;
    }

    setForm((prev) => ({ ...prev, [name]: value }));
  };
  const handleAttemptBack = async () => {
    if (!isEdit) {
      if (!hasDataOrChanges) {
        navigate("/entregas");
        return;
      }
      const ok = await confirm({
        title: "Tenés datos cargados en el formulario",
        message:
          "Si salís ahora, los datos cargados se van a perder.\n\n¿Seguro que querés volver a entregas?",
        okText: "Salir igualmente",
        cancelText: "Cancelar",
        tone: "warn",
      });
      if (ok) navigate("/entregas");
      return;
    }

    if (!hasDataOrChanges) {
      navigate("/entregas");
      return;
    }

    const ok = await confirm({
      title: "Tenés cambios sin guardar",
      message:
        "Si salís ahora, las modificaciones realizadas se van a perder.\n\n¿Seguro que querés volver a entregas?",
      okText: "Salir igualmente",
      cancelText: "Cancelar",
      tone: "warn",
    });
    if (ok) navigate("/entregas");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!isAdmin) {
      setErrorMsg("Solo un administrador puede guardar cambios de entrega.");
      return;
    }

    // 🔹 NUEVO: Validar horario ocupado antes de enviar
    if (horarioConflicto) {
      setErrorMsg("⚠️ No se puede guardar: el horario seleccionado ya está ocupado. Por favor selecciona otro horario.");
      return;
    }

    const isDirectionRequired = !isRetiro;
    if (
      !form.alquiler_id ||
      !form.fecha_hora_entrega ||
      (isDirectionRequired && !form.direccion)
    ) {
      setErrorMsg(
        "Completá alquiler, fecha/hora, y dirección (si no es retiro en local)."
      );
      return;
    }

    const payload = {
      alquiler_id: form.alquiler_id,
      tipo_operacion: form.tipo_operacion,
      fecha_hora_entrega: form.fecha_hora_entrega,
      direccion: isRetiro ? "Retiro en local" : form.direccion,
      estado_entrega: form.estado_entrega,
      responsable_principal_id: isRetiro
        ? null
        : form.responsable_principal_id || null,
    };

    try {
      setSaving(true);
      if (isEdit) {
        await axios.put(`/api/entregas/${id}/`, payload);
      } else {
        await axios.post("/api/entregas/", payload);
      }
      navigate("/entregas");
    } catch (err) {
      console.error(err);
      
      // 🔹 NUEVO: Manejo específico de error de horario duplicado
      if (err?.response?.status === 400) {
        const errorData = err.response.data;
        if (errorData.field === 'fecha_hora_entrega' || errorData.error === 'Conflicto de horario') {
          setErrorMsg("⚠️ " + (errorData.detail || "Ya existe una entrega/retiro en este horario. Por favor selecciona otro."));
          setHorarioConflicto(true);
          return;
        }
      }
      
      setErrorMsg(err?.response?.data?.detail || "No se pudo guardar la entrega.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmarEntrega = async () => {
    setErrorMsg("");
    try {
      setUpdating(true);
      const { data } = await axios.post(`/api/entregas/${id}/confirmar/`);
      const updatedForm = {
        ...form,
        estado_entrega: data.estado_entrega || "entregado",
        fecha_hora_entrega_real: data.fecha_hora_entrega_real,
      };
      setForm(updatedForm);
      setInitialData(updatedForm);
    } catch (err) {
      console.error(err);
      setErrorMsg(
        err?.response?.data?.detail ||
          "No se pudo marcar como entregada (permiso o responsable incorrecto)."
      );
    } finally {
      setUpdating(false);
    }
  };

  const handleAbrirModalDevolucion = () => {
    if (!alquilerItems.length) {
      setDevolucionError(
        "Este alquiler no tiene ítems cargados para armar el detalle de devolución."
      );
    } else {
      setDevolucionError("");
    }

    const detalles = alquilerItems.map((item) => ({
      producto_id: item.producto_id,
      producto_nombre: item.producto_nombre,
      cantidad_alquilada: item.cantidad,
      cantidad_devuelta: item.cantidad - (item.cantidad_con_incidentes || 0),
      tiene_incidentes: item.tiene_incidentes || false,
    }));
    setDevolucionDetalles(detalles);
    setShowDevolucionModal(true);
  };

  const handleGuardarDevolucion = async () => {
    setDevolucionError("");

    if (!form.alquiler_id) {
      setDevolucionError("No se encontró el alquiler asociado a esta entrega.");
      return;
    }

    if (!devolucionDetalles.length) {
      setDevolucionError("No hay productos para registrar devolución.");
      return;
    }

    try {
      setSavingDevolucion(true);
      await axios.post("/api/devoluciones/", {
        alquiler_id: form.alquiler_id,
        observaciones: devolucionObservaciones || "",
        detalles: devolucionDetalles.map((d) => ({
          producto_id: d.producto_id,
          cantidad_alquilada: d.cantidad_alquilada,
          cantidad_devuelta: d.cantidad_devuelta,
          cantidad_rotas_perdidas: 0,
        })),
      });

      setShowDevolucionModal(false);
      setDevolucionObservaciones("");
      setDevolucionDetalles([]);
    } catch (err) {
      console.error(err);
      setDevolucionError(
        err?.response?.data?.detail || "No se pudo registrar la devolución."
      );
    } finally {
      setSavingDevolucion(false);
    }
  };

  const isFormValid =
    !!form.alquiler_id && 
    !!form.fecha_hora_entrega && 
    (isRetiro || !!form.direccion) &&
    !horarioConflicto; // 🔹 NUEVO: También validar que no haya conflicto

  // -------- Render Loading/Restricción --------
  if (loading) {
    return (
      <Layout title="Entregas">
        <div
          style={{
            minHeight: "100vh",
            background: "#f8fafc",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <p style={{ color: "#64748b", fontSize: "18px" }}>Cargando...</p>
        </div>
      </Layout>
    );
  }

  const puedeConfirmar =
    isEdit &&
    !!id &&
    form.estado_entrega !== "entregado" &&
    form.estado_entrega !== "cancelado" &&
    (isRetiro || !!form.responsable_principal_id);

  const shouldDisableDireccion = isEnvio || isRetiro;
  const shouldDisableFechaHora = isEnvio;

  const operacionTexto = isRetiro ? "Retiro" : "Entrega";
  const operacionIcon = isRetiro ? PackageX : PackageCheck;
  const OperacionIconComponent = operacionIcon;

  // -------- Estilos Inline --------
  const styles = {
    backButton: {
      background: "transparent",
      border: "none",
      padding: "8px 0px",
      cursor: saving || updating ? "not-allowed" : "pointer",
      display: "flex",
      alignItems: "center",
      gap: "8px",
      color: "#475569",
      fontSize: "14px",
      fontWeight: "600",
      opacity: saving || updating ? 0.5 : 1,
    },
    headerTitle: {
      fontSize: "32px",
      fontWeight: "800",
      color: "#1e293b",
      margin: 0,
      display: "flex",
      alignItems: "center",
      gap: "12px",
    },
    card: {
      background: "white",
      borderRadius: "20px",
      padding: "32px",
      boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
      marginBottom: "24px",
    },
    label: {
      display: "block",
      fontSize: "14px",
      fontWeight: "600",
      color: "#1e293b",
      marginBottom: "8px",
    },
    input: (disabled) => ({
      width: "100%",
      padding: "12px 16px",
      borderRadius: "12px",
      border: horarioConflicto && !disabled ? "2px solid #ef4444" : "1px solid #e2e8f0",
      fontSize: "14px",
      outline: "none",
      background: disabled ? "#f8fafc" : "white",
      cursor: disabled ? "not-allowed" : "text",
      color: "#1e293b",
    }),
    textarea: (disabled) => ({
      width: "100%",
      minHeight: "100px",
      padding: "12px 16px",
      borderRadius: "12px",
      border: "1px solid #e2e8f0",
      fontSize: "14px",
      outline: "none",
      background: disabled ? "#f8fafc" : "white",
      resize: "vertical",
      color: "#1e293b",
    }),
    select: (disabled) => ({
      width: "100%",
      padding: "12px 16px",
      borderRadius: "12px",
      border: "1px solid #e2e8f0",
      fontSize: "14px",
      outline: "none",
      background: disabled ? "#f8fafc" : "white",
      cursor: disabled ? "not-allowed" : "pointer",
      color: "#1e293b",
    }),
    errorAlert: {
      marginTop: "24px",
      background: "#fee2e2",
      border: "2px solid #ef4444",
      borderRadius: "12px",
      padding: "16px",
      display: "flex",
      alignItems: "center",
      gap: "12px",
      fontSize: "14px",
      fontWeight: "500",
      color: "#991b1b",
    },
    // 🔹 NUEVO: Alerta de verificación de horario
    checkingAlert: {
      marginTop: "12px",
      background: "#dbeafe",
      border: "2px solid #3b82f6",
      borderRadius: "12px",
      padding: "12px 16px",
      display: "flex",
      alignItems: "center",
      gap: "12px",
      fontSize: "13px",
      fontWeight: "500",
      color: "#1e40af",
    },
    buttonPrimary: (disabled) => ({
      padding: "12px 24px",
      borderRadius: "12px",
      border: "none",
      background: "linear-gradient(135deg, #FFC107 0%, #FFA000 100%)",
      color: "black",
      fontSize: "15px",
      fontWeight: "600",
      cursor: disabled ? "not-allowed" : "pointer",
      display: "flex",
      alignItems: "center",
      gap: "8px",
      boxShadow: "0 4px 12px rgba(255, 193, 7, 0.4)",
      opacity: disabled ? 0.5 : 1,
    }),
    buttonSecondary: (disabled) => ({
      padding: "12px 24px",
      borderRadius: "12px",
      border: "1px solid #ccc",
      background: "white",
      color: "#64748b",
      fontSize: "15px",
      fontWeight: "600",
      cursor: disabled ? "not-allowed" : "pointer",
      opacity: disabled ? 0.5 : 1,
    }),
    buttonConfirm: (disabled) => ({
      padding: "12px 24px",
      borderRadius: "12px",
      border: "none",
      background: "#10b981",
      color: "white",
      fontSize: "15px",
      fontWeight: "600",
      cursor: disabled ? "not-allowed" : "pointer",
      display: "flex",
      alignItems: "center",
      gap: "8px",
      boxShadow: "0 4px 12px rgba(16, 185, 129, 0.4)",
      opacity: disabled ? 0.7 : 1,
    }),
    infoBox: {
      marginTop: "16px",
      background: "#dbeafe",
      border: "2px solid #3b82f6",
      borderRadius: "12px",
      padding: "12px 16px",
      fontSize: "13px",
      color: "#1e40af",
      fontWeight: "500",
    },
    modalOverlay: {
      position: "fixed",
      inset: 0,
      background: "rgba(15,23,42,0.45)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 50,
      padding: "20px",
    },
    modalCard: {
      width: "100%",
      maxWidth: "900px",
      maxHeight: "90vh",
      background: "white",
      borderRadius: "16px",
      padding: "24px",
      boxShadow: "0 20px 60px rgba(15,23,42,0.45)",
      overflowY: "auto",
      scrollbarWidth: "thin",
      scrollbarColor: "#cbd5e1 #f1f5f9",
    },
    modalTitle: {
      fontSize: "20px",
      fontWeight: "700",
      marginBottom: "16px",
      color: "#0f172a",
    },
    modalFooter: {
      marginTop: "20px",
      display: "flex",
      justifyContent: "flex-end",
      gap: "12px",
      flexWrap: "wrap",
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: "14px",
      marginBottom: "16px",
    },
    th: {
      textAlign: "left",
      padding: "8px",
      borderBottom: "1px solid #e2e8f0",
      fontWeight: "600",
      color: "#475569",
      background: "#f8fafc",
    },
    td: {
      padding: "8px",
      borderBottom: "1px solid #e2e8f0",
      color: "#0f172a",
    },
    numberInput: {
      width: "100%",
      padding: "6px 8px",
      borderRadius: "8px",
      border: "1px solid #e2e8f0",
      fontSize: "13px",
      textAlign: "right",
      outline: "none",
    },
    tipoBadge: {
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      padding: "6px 14px",
      borderRadius: "12px",
      fontSize: "13px",
      fontWeight: "600",
      background: isRetiro ? "#fef3c7" : "#d1fae5",
      color: isRetiro ? "#f59e0b" : "#10b981",
      border: `2px solid ${isRetiro ? "#f59e0b" : "#10b981"}`,
    },
  };

  // -------- JSX Render --------
  return (
    <Layout title="Entregas y Retiros">
      <div
        style={{
          minHeight: "100vh",
          background: "#f8fafc",
          padding: "24px",
        }}
      >
        <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
          <div
            style={{
              marginBottom: "24px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <button
              type="button"
              onClick={handleAttemptBack}
              disabled={saving || updating}
              style={styles.backButton}
            >
              <ArrowLeft size={16} />
              Volver a entregas
            </button>
            <h1 style={styles.headerTitle}>
              <OperacionIconComponent size={32} />
              {isEdit && id ? `${operacionTexto} #${id}` : `Nuevo ${operacionTexto.toLowerCase()}`}
            </h1>
          </div>

          <form onSubmit={handleSubmit}>
            <div style={styles.card}>
              {!isEdit && (
                <div style={{ marginBottom: "24px" }}>
                  <label style={styles.label}>Tipo de operación</label>
                  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => handleChange({ target: { name: "tipo_operacion", value: "entrega" } })}
                      disabled={disableFields}
                      style={{
                        padding: "12px 24px",
                        borderRadius: "12px",
                        border: form.tipo_operacion === "entrega" ? "2px solid #10b981" : "1px solid #e2e8f0",
                        background: form.tipo_operacion === "entrega" ? "#d1fae5" : "white",
                        color: form.tipo_operacion === "entrega" ? "#10b981" : "#64748b",
                        fontSize: "14px",
                        fontWeight: "600",
                        cursor: disableFields ? "not-allowed" : "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        transition: "all 0.2s",
                      }}
                    >
                      <PackageCheck size={18} />
                      📦 Entrega
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => handleChange({ target: { name: "tipo_operacion", value: "retiro" } })}
                      disabled={disableFields}
                      style={{
                        padding: "12px 24px",
                        borderRadius: "12px",
                        border: form.tipo_operacion === "retiro" ? "2px solid #f59e0b" : "1px solid #e2e8f0",
                        background: form.tipo_operacion === "retiro" ? "#fef3c7" : "white",
                        color: form.tipo_operacion === "retiro" ? "#f59e0b" : "#64748b",
                        fontSize: "14px",
                        fontWeight: "600",
                        cursor: disableFields ? "not-allowed" : "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        transition: "all 0.2s",
                      }}
                    >
                      <PackageX size={18} />
                      🔄 Retiro
                    </button>
                  </div>
                </div>
              )}

              {isEdit && (
                <div style={{ marginBottom: "24px" }}>
                  <span style={styles.tipoBadge}>
                    <OperacionIconComponent size={14} />
                    {isRetiro ? "🔄" : "📦"} {operacionTexto}
                  </span>
                </div>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                  gap: "24px",
                  marginBottom: "24px",
                }}
              >
                <div>
                  <label style={styles.label}>Alquiler asociado</label>
                  <select
                    name="alquiler_id"
                    value={form.alquiler_id}
                    onChange={handleChange}
                    disabled={isEdit || disableFields}
                    style={styles.select(isEdit || disableFields)}
                  >
                    {!isEdit && (
                      <option value="">Seleccionar alquiler...</option>
                    )}
                    {isEdit ? (
                      <option value={form.alquiler_id}>
                        {`Alquiler #${form.alquiler_id}`}
                      </option>
                    ) : (
                      alquileres.map((a) => (
                        <option key={a.id} value={a.id}>
                          {`Alquiler #${a.id} - ${a.cliente_nombre || a.cliente || "Sin nombre"}`}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label style={styles.label}>
                    Fecha y hora {isRetiro ? "de retiro" : "planificada"}
                  </label>
                  <input
                    type="datetime-local"
                    name="fecha_hora_entrega"
                    value={form.fecha_hora_entrega}
                    onChange={handleChange}
                    disabled={shouldDisableFechaHora || disableFields}
                    style={styles.input(shouldDisableFechaHora || disableFields)}
                  />
                  
                  {/* 🔹 NUEVO: Indicador de verificación */}
                  {checkingHorario && form.fecha_hora_entrega && (
                    <div style={styles.checkingAlert}>
                      <Clock size={16} className="animate-spin" />
                      Verificando disponibilidad...
                    </div>
                  )}
                  
                  {/* 🔹 NUEVO: Alerta de conflicto */}
                  {horarioConflicto && !checkingHorario && (
                    <div style={styles.errorAlert}>
                      <AlertCircle size={20} />
                      <div>
                        Este horario ya está ocupado. Por favor selecciona otro.
                      </div>
                    </div>
                  )}
                  
                  {/* 🔹 NUEVO: Confirmación de disponibilidad */}
                  {!horarioConflicto && !checkingHorario && form.fecha_hora_entrega && !loading && (
                    <div style={{
                      marginTop: "8px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "13px",
                      color: "#10b981",
                      fontWeight: "500"
                    }}>
                      <CheckCircle2 size={16} />
                      Horario disponible
                    </div>
                  )}
                </div>
              </div>
              <div style={{ marginBottom: "24px" }}>
                <label style={styles.label}>
                  {isRetiro ? "Lugar de retiro" : "Dirección de entrega"}
                </label>
                <input
                  type="text"
                  name="direccion"
                  value={form.direccion}
                  onChange={handleChange}
                  disabled={shouldDisableDireccion || disableFields}
                  placeholder={
                    isRetiro
                      ? "El cliente retira en el local"
                      : "Ej: Av. Belgrano 1234"
                  }
                  style={styles.input(shouldDisableDireccion || disableFields)}
                />
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                  gap: "24px",
                }}
              >
                {!isRetiro && (
                  <div>
                    <label style={styles.label}>Responsable (chofer)</label>
                    {isAdmin ? (
                      <select
                        name="responsable_principal_id"
                        value={form.responsable_principal_id}
                        onChange={handleChange}
                        style={styles.select(false)}
                      >
                        <option value="">Seleccionar responsable...</option>
                        {choferes.map((emp) => (
                          <option
                            key={emp.id_empleados}
                            value={emp.id_empleados}
                          >
                            {emp.apellido}, {emp.nombre}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        readOnly
                        value={
                          form.responsable_principal_nombre ||
                          "Sin responsable asignado"
                        }
                        disabled
                        style={styles.input(true)}
                      />
                    )}
                  </div>
                )}

                <div>
                  <label style={styles.label}>Estado</label>
                  {isAdmin ? (
                    <select
                      name="estado_entrega"
                      value={form.estado_entrega}
                      onChange={handleChange}
                      style={styles.select(false)}
                    >
                      <option value="pendiente">Pendiente</option>
                      <option value="entregado">Entregado</option>
                      <option value="no_entregado">No entregado</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  ) : (
                    <input
                      readOnly
                      value={
                        ESTADOS_CONFIG[form.estado_entrega]?.label ||
                        form.estado_entrega
                      }
                      disabled
                      style={styles.input(true)}
                    />
                  )}
                </div>
              </div>

              {isRetiro && (
                <div style={styles.infoBox}>
                  ℹ️ El cliente retira en el local, por lo que no se requiere
                  asignar chofer.
                </div>
              )}

              {form.fecha_hora_entrega_real && (
                <div
                  style={{
                    marginTop: "24px",
                    background: "#d1fae5",
                    border: "2px solid #10b981",
                    borderRadius: "12px",
                    padding: "16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <CheckCircle2 size={24} color="#10b981" />
                  <div>
                    <div
                      style={{
                        fontSize: "14px",
                        fontWeight: "600",
                        color: "#065f46",
                      }}
                    >
                      {operacionTexto} confirmada
                    </div>
                    <div style={{ fontSize: "13px", color: "#047857" }}>
                      {new Date(
                        form.fecha_hora_entrega_real
                      ).toLocaleString("es-AR")}
                    </div>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div style={styles.errorAlert}>
                  <AlertCircle size={24} color="#ef4444" />
                  <div>{errorMsg}</div>
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={handleAttemptBack}
                disabled={saving || updating}
                style={styles.buttonSecondary(saving || updating)}
              >
                Cancelar
              </button>

              {isAdmin && (
                <button
                  type="submit"
                  disabled={
                    saving ||
                    updating ||
                    !isFormValid ||
                    (isEdit && !hasDataOrChanges) ||
                    checkingHorario // 🔹 NUEVO: Deshabilitar mientras verifica
                  }
                  style={styles.buttonPrimary(
                    saving ||
                      updating ||
                      !isFormValid ||
                      (isEdit && !hasDataOrChanges) ||
                      checkingHorario
                  )}
                >
                  <Save size={18} />
                  {saving
                    ? "Guardando..."
                    : checkingHorario
                    ? "Verificando..."
                    : isEdit
                    ? "Guardar cambios"
                    : `Crear ${operacionTexto.toLowerCase()}`}
                </button>
              )}

              {puedeConfirmar && (
                <button
                  type="button"
                  onClick={handleConfirmarEntrega}
                  disabled={saving || updating}
                  style={styles.buttonConfirm(saving || updating)}
                >
                  <CheckCircle2 size={18} />
                  {updating ? "Confirmando..." : `Marcar como ${operacionTexto.toLowerCase()} ahora`}
                </button>
              )}

              {isEdit && form.estado_entrega === "entregado" && (
                <button
                  type="button"
                  onClick={handleAbrirModalDevolucion}
                  style={styles.buttonSecondary(false)}
                  disabled={saving || updating}
                >
                  Registrar devolución
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* 🔹 MODAL DE DEVOLUCIÓN */}
      {showDevolucionModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard} className="custom-scrollbar">
            <h2 style={styles.modalTitle}>Registrar devolución</h2>

            <p style={{ fontSize: "14px", color: "#475569", marginBottom: 12 }}>
              Alquiler asociado:{" "}
              <strong>
                {form.alquiler_id ? `#${form.alquiler_id}` : "No disponible"}
              </strong>
            </p>

            <div style={{ overflowX: "auto" }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Producto</th>
                    <th style={styles.th}>Cant. alquilada</th>
                    <th style={styles.th}>Cant. devuelta</th>
                  </tr>
                </thead>
                <tbody>
                  {devolucionDetalles.map((det, idx) => (
                    <tr key={idx} style={{ background: det.tiene_incidentes ? '#fef3c7' : 'white' }}>
                      <td style={styles.td}>
                        {det.producto_nombre}
                        {det.tiene_incidentes && (
                          <span style={{ marginLeft: '8px', color: '#f59e0b', fontSize: '12px', fontWeight: '600' }}>
                            ⚠️ Tiene incidentes registrados
                          </span>
                        )}
                      </td>
                      <td style={{ ...styles.td, textAlign: "right" }}>
                        {det.cantidad_alquilada}
                      </td>
                      <td style={{ ...styles.td, textAlign: "right" }}>
                        <input
                          type="number"
                          min={0}
                          max={det.cantidad_alquilada}
                          value={det.cantidad_devuelta}
                          onChange={(e) => {
                            const value = Number(e.target.value);
                            setDevolucionDetalles((prev) =>
                              prev.map((d, i) =>
                                i === idx
                                  ? {
                                      ...d,
                                      cantidad_devuelta:
                                        value < 0
                                          ? 0
                                          : value > d.cantidad_alquilada
                                          ? d.cantidad_alquilada
                                          : value,
                                    }
                                  : d
                              )
                            );
                          }}
                          style={styles.numberInput}
                        />
                      </td>
                    </tr>
                  ))}
                  {!devolucionDetalles.length && (
                    <tr>
                      <td
                        colSpan={3}
                        style={{
                          ...styles.td,
                          textAlign: "center",
                          fontStyle: "italic",
                          color: "#6b7280",
                        }}
                      >
                        No hay ítems para este alquiler.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div style={{ 
              marginTop: '16px', 
              padding: '16px', 
              background: '#eff6ff', 
              borderRadius: '12px', 
              border: '2px solid #3b82f6' 
            }}>
              <p style={{ 
                fontSize: '14px', 
                color: '#1e40af', 
                margin: '0 0 8px 0',
                fontWeight: '600'
              }}>
                💡 ¿Hay productos rotos, dañados o perdidos?
              </p>
              <p style={{ 
                fontSize: '13px', 
                color: '#1e40af', 
                marginBottom: '12px',
                lineHeight: '1.5'
              }}>
                Si detectaste productos con problemas, primero debés registrar los incidentes correspondientes.
              </p>
              <button
                type="button"
                onClick={() => {
                  navigate(`/incidentes/nuevo?alquiler=${form.alquiler_id}`);
                }}
                style={{
                  padding: '10px 20px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#3b82f6',
                  color: 'white',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                📝 Registrar incidente
              </button>
            </div>

            <div style={{ marginBottom: "16px", marginTop: "16px" }}>
              <label style={styles.label}>Observaciones generales</label>
              <textarea
                value={devolucionObservaciones}
                onChange={(e) => setDevolucionObservaciones(e.target.value)}
                placeholder="Ej: Todo en buen estado, devolución sin problemas..."
                style={styles.textarea(false)}
              />
            </div>

            {devolucionError && (
              <div style={styles.errorAlert}>
                <AlertCircle size={24} color="#ef4444" />
                <div>{devolucionError}</div>
              </div>
            )}

            <div style={styles.modalFooter}>
              <button
                type="button"
                onClick={() => {
                  if (!savingDevolucion) {
                    setShowDevolucionModal(false);
                    setDevolucionObservaciones("");
                    setDevolucionError("");
                  }
                }}
                style={styles.buttonSecondary(savingDevolucion)}
                disabled={savingDevolucion}
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={handleGuardarDevolucion}
                style={styles.buttonPrimary(savingDevolucion)}
                disabled={savingDevolucion || !devolucionDetalles.length}
              >
                {savingDevolucion ? "Guardando..." : "Guardar devolución"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}