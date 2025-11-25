// src/pages/ComprobanteDetail.jsx
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "../api/axios";
import {
  ArrowLeft,
  Download,
  FileText,
  Calendar,
  User,
  DollarSign,
  CreditCard,
  Package,
  Phone,
  Mail,
  MapPin,
  Printer,
  Share2
} from "lucide-react";

export default function ComprobanteDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [comprobante, setComprobante] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchComprobante();
  }, [id]);

  async function fetchComprobante() {
    try {
      const res = await axios.get(`/api/comprobantes/${id}/`);
      setComprobante(res.data);
    } catch (err) {
      console.error(err);
      alert("Error al cargar el comprobante");
    } finally {
      setLoading(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  function handleDownloadPDF() {
    // TODO: Implementar descarga de PDF
    alert("Función de descarga de PDF próximamente");
  }

  function formatFecha(f) {
    if (!f) return "-";
    const d = new Date(f);
    return d.toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  function formatFechaHora(f) {
    if (!f) return "-";
    const d = new Date(f);
    return d.toLocaleString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
        <div style={{ textAlign: "center" }}>
          <FileText size={48} color="#F57F17" />
          <p style={{ marginTop: 16, color: "#757575" }}>Cargando comprobante...</p>
        </div>
      </div>
    );
  }

  if (!comprobante) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
        <div style={{ textAlign: "center" }}>
          <FileText size={48} color="#E0E0E0" />
          <p style={{ marginTop: 16, color: "#757575" }}>Comprobante no encontrado</p>
          <button
            onClick={() => navigate("/comprobantes")}
            style={{
              marginTop: 16,
              padding: "10px 20px",
              background: "#F57F17",
              color: "white",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            Volver al historial
          </button>
        </div>
      </div>
    );
  }

  const c = comprobante;

  return (
    <div style={{ minHeight: "100vh", background: "#f5f5f5", padding: "20px 0" }}>
      {/* Botones de acción (no se imprimen) */}
      <div className="no-print" style={{ maxWidth: 800, margin: "0 auto 20px", display: "flex", gap: 12 }}>
        <button
          onClick={() => navigate("/comprobantes")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 20px",
            background: "white",
            border: "2px solid #E0E0E0",
            borderRadius: 8,
            color: "#616161",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <ArrowLeft size={18} />
          Volver
        </button>

        <button
          onClick={handlePrint}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 20px",
            background: "white",
            border: "2px solid #E0E0E0",
            borderRadius: 8,
            color: "#616161",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Printer size={18} />
          Imprimir
        </button>

        <button
          onClick={handleDownloadPDF}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 20px",
            background: "linear-gradient(135deg, #FFD54F 0%, #FFA726 100%)",
            border: "none",
            borderRadius: 8,
            color: "#000",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Download size={18} />
          Descargar PDF
        </button>
      </div>

      {/* Comprobante */}
      <div
        style={{
          maxWidth: 800,
          margin: "0 auto",
          background: "white",
          borderRadius: 12,
          boxShadow: "0 4px 20px rgba(0,0,0,0.1)",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            background: c.sentido === "INGRESO" 
              ? "linear-gradient(135deg, #81C784 0%, #66BB6A 100%)"
              : "linear-gradient(135deg, #EF5350 0%, #E53935 100%)",
            color: "white",
            padding: 40,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                <div
                  style={{
                    width: 60,
                    height: 60,
                    background: "rgba(255,255,255,0.2)",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <FileText size={32} />
                </div>
                <div>
                  <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700 }}>
                    {c.empresa_nombre}
                  </h1>
                  <p style={{ margin: "4px 0 0 0", fontSize: 14, opacity: 0.9 }}>
                    Servicios de alquiler de vajilla y ambientaciones
                  </p>
                </div>
              </div>
            </div>

            <div style={{ textAlign: "right" }}>
              <div
                style={{
                  background: "rgba(255,255,255,0.2)",
                  padding: "8px 16px",
                  borderRadius: 8,
                  marginBottom: 12,
                }}
              >
                <div style={{ fontSize: 12, opacity: 0.9 }}>COMPROBANTE</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>
                  {c.numero_comprobante}
                </div>
              </div>
              <div style={{ fontSize: 13, opacity: 0.9 }}>
                Fecha de emisión: {formatFecha(c.fecha_emision)}
              </div>
            </div>
          </div>
        </div>

        {/* Datos de la empresa */}
        <div style={{ padding: "20px 40px", background: "#f9f9f9", borderBottom: "1px solid #e0e0e0" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
            <div style={{ fontSize: 13, color: "#616161" }}>
              <strong>CUIT:</strong> {c.empresa_cuit}
            </div>
            <div style={{ fontSize: 13, color: "#616161" }}>
              <strong>Dirección:</strong> {c.empresa_direccion}
            </div>
            <div style={{ fontSize: 13, color: "#616161" }}>
              <strong>Teléfono:</strong> {c.empresa_telefono}
            </div>
            <div style={{ fontSize: 13, color: "#616161" }}>
              <strong>Email:</strong> {c.empresa_email}
            </div>
          </div>
        </div>

        {/* Datos del cliente */}
        <div style={{ padding: 40 }}>
          <div style={{ marginBottom: 30 }}>
            <h3 style={{ fontSize: 14, color: "#9E9E9E", fontWeight: 600, marginBottom: 12, textTransform: "uppercase" }}>
              Datos del Cliente
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
              {c.cliente_nombre && (
                <div>
                  <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Nombre</div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "#212121" }}>
                    {c.cliente_nombre}
                  </div>
                </div>
              )}
              {c.cliente_documento && (
                <div>
                  <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Documento</div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "#212121" }}>
                    {c.cliente_documento}
                  </div>
                </div>
              )}
              {c.cliente_telefono && (
                <div>
                  <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Teléfono</div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "#212121" }}>
                    {c.cliente_telefono}
                  </div>
                </div>
              )}
              {c.cliente_email && (
                <div>
                  <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Email</div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "#212121" }}>
                    {c.cliente_email}
                  </div>
                </div>
              )}
              {c.cliente_domicilio && (
                <div style={{ gridColumn: "1 / -1" }}>
                  <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Domicilio</div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "#212121" }}>
                    {c.cliente_domicilio}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Datos del servicio */}
          {(c.alquiler_id || c.pedido_id) && (
            <div style={{ marginBottom: 30 }}>
              <h3 style={{ fontSize: 14, color: "#9E9E9E", fontWeight: 600, marginBottom: 12, textTransform: "uppercase" }}>
                Detalles del Servicio
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
                {c.alquiler_id && (
                  <div>
                    <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Alquiler</div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: "#F57F17" }}>
                      ALQ-{c.alquiler_id}
                    </div>
                  </div>
                )}
                {c.pedido_id && (
                  <div>
                    <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Pedido</div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: "#F57F17" }}>
                      PED-{c.pedido_id}
                    </div>
                  </div>
                )}
                {c.fecha_evento && (
                  <div>
                    <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Fecha del evento</div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: "#212121" }}>
                      {formatFecha(c.fecha_evento)}
                    </div>
                  </div>
                )}
                {c.fecha_devolucion && (
                  <div>
                    <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Fecha de devolución</div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: "#212121" }}>
                      {formatFecha(c.fecha_devolucion)}
                    </div>
                  </div>
                )}
                {c.tipo_servicio && (
                  <div>
                    <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Tipo de servicio</div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: "#212121" }}>
                      {c.tipo_servicio}
                    </div>
                  </div>
                )}
                {c.estado_pedido && (
                  <div>
                    <div style={{ fontSize: 12, color: "#9E9E9E", marginBottom: 4 }}>Estado</div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: "#212121" }}>
                      {c.estado_pedido}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Items / Productos */}
          {c.items_json && c.items_json.length > 0 && (
            <div style={{ marginBottom: 30 }}>
              <h3 style={{ fontSize: 14, color: "#9E9E9E", fontWeight: 600, marginBottom: 12, textTransform: "uppercase" }}>
                Detalle de Productos / Servicios
              </h3>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#f9f9f9", borderBottom: "2px solid #e0e0e0" }}>
                    <th style={{ padding: 12, textAlign: "left", fontSize: 13, color: "#616161", fontWeight: 600 }}>
                      #
                    </th>
                    <th style={{ padding: 12, textAlign: "left", fontSize: 13, color: "#616161", fontWeight: 600 }}>
                      Descripción
                    </th>
                    <th style={{ padding: 12, textAlign: "center", fontSize: 13, color: "#616161", fontWeight: 600 }}>
                      Cant.
                    </th>
                    <th style={{ padding: 12, textAlign: "right", fontSize: 13, color: "#616161", fontWeight: 600 }}>
                      Precio Unit.
                    </th>
                    <th style={{ padding: 12, textAlign: "right", fontSize: 13, color: "#616161", fontWeight: 600 }}>
                      Importe
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {c.items_json.map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: "1px solid #f0f0f0" }}>
                      <td style={{ padding: 12, fontSize: 14, color: "#757575" }}>{idx + 1}</td>
                      <td style={{ padding: 12, fontSize: 14, color: "#212121" }}>
                        {item.descripcion}
                      </td>
                      <td style={{ padding: 12, fontSize: 14, color: "#212121", textAlign: "center" }}>
                        {item.cantidad}
                      </td>
                      <td style={{ padding: 12, fontSize: 14, color: "#212121", textAlign: "right" }}>
                        ${Number(item.precio_unitario).toLocaleString("es-AR")}
                      </td>
                      <td style={{ padding: 12, fontSize: 14, color: "#212121", textAlign: "right", fontWeight: 600 }}>
                        ${Number(item.importe).toLocaleString("es-AR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Detalles del pago */}
          <div
            style={{
              background: c.sentido === "INGRESO" ? "#f0fdf4" : "#fef2f2",
              border: c.sentido === "INGRESO" ? "2px solid #bbf7d0" : "2px solid #fecaca",
              borderRadius: 12,
              padding: 24,
              marginBottom: 30,
            }}
          >
            <h3 style={{ fontSize: 14, color: "#9E9E9E", fontWeight: 600, marginBottom: 16, textTransform: "uppercase" }}>
              Detalles del Pago
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: "#616161", marginBottom: 4 }}>Tipo de pago</div>
                <div style={{ fontSize: 16, fontWeight: 600, color: "#212121" }}>
                  {c.tipo_pago_display}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: "#616161", marginBottom: 4 }}>Método de pago</div>
                <div style={{ fontSize: 16, fontWeight: 600, color: "#212121" }}>
                  {c.metodo_pago_display}
                </div>
              </div>
              {c.comprobante_referencia && (
                <div>
                  <div style={{ fontSize: 12, color: "#616161", marginBottom: 4 }}>Referencia</div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: "#212121", fontFamily: "monospace" }}>
                    {c.comprobante_referencia}
                  </div>
                </div>
              )}
            </div>

            <div
              style={{
                marginTop: 24,
                paddingTop: 24,
                borderTop: "2px solid rgba(0,0,0,0.1)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ fontSize: 20, fontWeight: 600, color: "#212121" }}>
                MONTO {c.sentido}
              </div>
              <div
                style={{
                  fontSize: 36,
                  fontWeight: 700,
                  color: c.sentido === "INGRESO" ? "#16a34a" : "#dc2626",
                }}
              >
                {c.sentido === "INGRESO" ? "+" : "-"}${Number(c.monto).toLocaleString("es-AR")}
              </div>
            </div>
          </div>

          {/* Resumen financiero */}
          {c.total_servicio > 0 && (
            <div
              style={{
                background: "#fffbeb",
                border: "2px solid #fde68a",
                borderRadius: 12,
                padding: 24,
                marginBottom: 30,
              }}
            >
              <h3 style={{ fontSize: 14, color: "#9E9E9E", fontWeight: 600, marginBottom: 16, textTransform: "uppercase" }}>
                Resumen de Pagos
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#616161" }}>Subtotal productos:</span>
                  <span style={{ fontWeight: 600 }}>
                    ${Number(c.subtotal_productos).toLocaleString("es-AR")}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#616161" }}>Total del servicio:</span>
                  <span style={{ fontWeight: 600 }}>
                    ${Number(c.total_servicio).toLocaleString("es-AR")}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#616161" }}>Seña pagada:</span>
                  <span style={{ fontWeight: 600, color: "#16a34a" }}>
                    ${Number(c.senia_pagada).toLocaleString("es-AR")}
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    paddingTop: 12,
                    borderTop: "2px solid #fde68a",
                  }}
                >
                  <span style={{ fontSize: 16, fontWeight: 600 }}>Saldo pendiente:</span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: "#dc2626" }}>
                    ${Number(c.saldo_pendiente).toLocaleString("es-AR")}
                  </span>
                </div>
                {c.garantia_monto > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#616161" }}>Garantía:</span>
                    <span style={{ fontWeight: 600, color: "#2563eb" }}>
                      ${Number(c.garantia_monto).toLocaleString("es-AR")}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Observaciones */}
          {c.observaciones && (
            <div
              style={{
                background: "#f9f9f9",
                border: "1px solid #e0e0e0",
                borderRadius: 8,
                padding: 20,
                marginBottom: 30,
              }}
            >
              <h3 style={{ fontSize: 14, color: "#9E9E9E", fontWeight: 600, marginBottom: 8, textTransform: "uppercase" }}>
                Observaciones
              </h3>
              <p style={{ fontSize: 14, color: "#616161", lineHeight: 1.6, margin: 0 }}>
                {c.observaciones}
              </p>
            </div>
          )}

          {/* Notas adicionales */}
          {c.notas && (
            <div
              style={{
                background: "#f9f9f9",
                border: "1px solid #e0e0e0",
                borderRadius: 8,
                padding: 20,
              }}
            >
              <h3 style={{ fontSize: 14, color: "#9E9E9E", fontWeight: 600, marginBottom: 8, textTransform: "uppercase" }}>
                Notas
              </h3>
              <p style={{ fontSize: 14, color: "#616161", lineHeight: 1.6, margin: 0 }}>
                {c.notas}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            background: "#212121",
            color: "white",
            padding: "20px 40px",
            textAlign: "center",
            fontSize: 13,
          }}
        >
          <p style={{ margin: 0 }}>
            Gracias por confiar en <strong>Hollywood Producciones</strong>
          </p>
          <p style={{ margin: "8px 0 0 0", opacity: 0.7 }}>
            Comprobante generado digitalmente • {formatFechaHora(c.created_at)}
          </p>
        </div>
      </div>

      <style>{`
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            margin: 0;
            padding: 0;
          }
        }
      `}</style>
    </div>
  );
}