# pedidos/utils/pdf_generator.py

from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_RIGHT, TA_CENTER
from io import BytesIO
from datetime import datetime


def generar_presupuesto_pdf(pedido):
    """
    Genera un PDF de PRESUPUESTO para pedidos en estado PENDIENTE
    """
    buffer = BytesIO()
    
    pdf = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=40,
        bottomMargin=40,
    )
    
    elements = []
    styles = getSampleStyleSheet()
    
    # === ESTILOS PERSONALIZADOS ===
    
    header_title_style = ParagraphStyle(
        'HeaderTitle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor=colors.HexColor('#5D4037'),
        alignment=TA_LEFT,
        fontName='Helvetica-Bold',
        leading=28,
    )
    
    header_subtitle_style = ParagraphStyle(
        'HeaderSubtitle',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.HexColor('#6D4C41'),
        alignment=TA_LEFT,
    )
    
    doc_label_style = ParagraphStyle(
        'DocLabel',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.HexColor('#8D6E63'),
        alignment=TA_RIGHT,
        fontName='Helvetica-Bold',
    )
    
    doc_type_style = ParagraphStyle(
        'DocType',
        parent=styles['Normal'],
        fontSize=20,
        textColor=colors.HexColor('#5D4037'),
        alignment=TA_RIGHT,
        fontName='Helvetica-Bold',
    )
    
    doc_number_style = ParagraphStyle(
        'DocNumber',
        parent=styles['Normal'],
        fontSize=14,
        textColor=colors.HexColor('#8D6E63'),
        alignment=TA_RIGHT,
    )
    
    fecha_style = ParagraphStyle(
        'FechaStyle',
        parent=styles['Normal'],
        fontSize=9,
        textColor=colors.HexColor('#8D6E63'),
        alignment=TA_RIGHT,
    )
    
    # === ENCABEZADO ===
    header_color = colors.HexColor('#FFF3E0')
    
    fecha_emision = pedido.creado_en.strftime("%d/%m/%Y") if pedido.creado_en else datetime.now().strftime("%d/%m/%Y")
    
    header_data = [
        [
            Paragraph('<b>Hollywood<br/>Producciones</b>', header_title_style),
            Paragraph('<b>DOCUMENTO</b>', doc_label_style)
        ],
        [
            Paragraph('Servicios de alquiler de vajilla y ambientaciones', header_subtitle_style),
            Paragraph('<b>PRESUPUESTO</b>', doc_type_style)
        ],
        [
            Paragraph('CUIT: 30-00000000-0 - Av. Siempre Viva 123, Salta, Argentina', header_subtitle_style),
            Paragraph(f'N° 0001-{str(pedido.id).zfill(8)}', doc_number_style)
        ],
        [
            Paragraph('', header_subtitle_style),
            Paragraph(f'Fecha de emisión: {fecha_emision}', fecha_style)
        ],
        [
            Paragraph('', header_subtitle_style),
            Paragraph(f'Pedido asociado: #{pedido.id}', fecha_style)
        ]
    ]
    
    header_table = Table(header_data, colWidths=[4*inch, 3*inch])
    header_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), header_color),
        ('ALIGN', (0, 0), (0, -1), 'LEFT'),
        ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 20),
        ('RIGHTPADDING', (0, 0), (-1, -1), 20),
        ('TOPPADDING', (0, 0), (-1, 0), 20),
        ('BOTTOMPADDING', (0, 4), (-1, 4), 20),
    ]))
    
    elements.append(header_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # === DATOS DEL CLIENTE ===
    section_title_style = ParagraphStyle(
        'SectionTitle',
        parent=styles['Normal'],
        fontSize=9,
        textColor=colors.HexColor('#9E9E9E'),
        fontName='Helvetica-Bold',
    )
    
    data_style = ParagraphStyle(
        'DataStyle',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.HexColor('#212121'),
    )
    
    cliente_info = []
    if pedido.cliente:
        cliente_info.append([
            Paragraph('DATOS DEL CLIENTE', section_title_style), 
            Paragraph('DETALLES DEL EVENTO', section_title_style)
        ])
        
        nombre_cliente = getattr(pedido.cliente, 'nombre_completo', None) or f"{getattr(pedido.cliente, 'nombre', '')} {getattr(pedido.cliente, 'apellido', '')}".strip() or 'Cliente'
        
        cliente_data = [
            f"<b>Nombre:</b> {nombre_cliente}",
            f"<b>Teléfono:</b> {getattr(pedido.cliente, 'telefono', '-')}",
            f"<b>Email:</b> {getattr(pedido.cliente, 'email', '-')}",
            f"<b>Domicilio:</b> {getattr(pedido.cliente, 'direccion', '-')}",
        ]
        
        evento_data = [
            f"<b>Fecha del evento:</b> {pedido.fecha_hora_evento.strftime('%d/%m/%Y') if pedido.fecha_hora_evento else '-'}",
            f"<b>Fecha de devolución:</b> {pedido.fecha_hora_devolucion.strftime('%d/%m/%Y') if pedido.fecha_hora_devolucion else '-'}",
            f"<b>Tipo de servicio:</b> {pedido.tipo_entrega.capitalize() if hasattr(pedido, 'tipo_entrega') else 'Retiro'}",
            f"<b>Estado del pedido:</b> {pedido.estado.capitalize()}",
        ]
        
        for i in range(max(len(cliente_data), len(evento_data))):
            row = []
            row.append(Paragraph(cliente_data[i] if i < len(cliente_data) else '', data_style))
            row.append(Paragraph(evento_data[i] if i < len(evento_data) else '', data_style))
            cliente_info.append(row)
    
    if cliente_info:
        cliente_table = Table(cliente_info, colWidths=[3.5*inch, 3.5*inch])
        cliente_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 10),
            ('RIGHTPADDING', (0, 0), (-1, -1), 10),
            ('TOPPADDING', (0, 0), (-1, 0), 10),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            ('TOPPADDING', (0, 1), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 4),
        ]))
        
        elements.append(cliente_table)
        elements.append(Spacer(1, 0.3*inch))
    
    # === DETALLE DE PRODUCTOS ===
    elements.append(Paragraph('DETALLE DE PRODUCTOS / SERVICIOS', section_title_style))
    elements.append(Spacer(1, 0.15*inch))
    
    productos_data = [
        [
            Paragraph('<b>#</b>', data_style),
            Paragraph('<b>Descripción</b>', data_style),
            Paragraph('<b>Cant.</b>', data_style),
            Paragraph('<b>Precio unitario</b>', data_style),
            Paragraph('<b>Importe</b>', data_style),
        ]
    ]
    
    subtotal_productos = 0
    if hasattr(pedido, 'detalles') and pedido.detalles.exists():
        for idx, detalle in enumerate(pedido.detalles.all(), 1):
            precio_unit = float(detalle.precio_unit)
            cantidad = detalle.cantidad
            subtotal = precio_unit * cantidad
            subtotal_productos += subtotal
            
            nombre_producto = detalle.producto.nombre if hasattr(detalle, 'producto') else 'Producto'
            
            productos_data.append([
                Paragraph(str(idx), data_style),
                Paragraph(nombre_producto, data_style),
                Paragraph(str(cantidad), data_style),
                Paragraph(f'$ {precio_unit:,.2f}', data_style),
                Paragraph(f'$ {subtotal:,.2f}', data_style),
            ])
    
    costo_flete = float(pedido.costo_flete or 0)
    if costo_flete > 0:
        productos_data.append([
            Paragraph('—', data_style),
            Paragraph('Flete a domicilio', data_style),
            Paragraph('1', data_style),
            Paragraph(f'$ {costo_flete:,.2f}', data_style),
            Paragraph(f'$ {costo_flete:,.2f}', data_style),
        ])
    
    productos_table = Table(productos_data, colWidths=[0.4*inch, 3.5*inch, 0.8*inch, 1.3*inch, 1*inch])
    productos_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#FFF3E0')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor('#5D4037')),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (1, 0), (1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 9),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 10),
        ('TOPPADDING', (0, 0), (-1, 0), 10),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E0E0E0')),
        ('FONTSIZE', (0, 1), (-1, -1), 9),
        ('TOPPADDING', (0, 1), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 6),
    ]))
    
    elements.append(productos_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # === CONDICIONES ECONÓMICAS ===
    condiciones_data = [
        [Paragraph('<b>CONDICIONES ECONÓMICAS</b>', section_title_style), '']
    ]
    
    total_con_flete = subtotal_productos + costo_flete
    seña_requerida = total_con_flete * 0.20
    garantia = subtotal_productos * 0.15
    
    condiciones_data.append([
        Paragraph('• Seña requerida (20%)', data_style),
        Paragraph(f'<b>$ {seña_requerida:,.2f}</b>', data_style)
    ])
    condiciones_data.append([
        Paragraph('• Garantía (15% s/productos)', data_style),
        Paragraph(f'<b>$ {garantia:,.2f}</b>', data_style)
    ])
    condiciones_data.append([
        Paragraph('<i>(La garantía es reembolsable y se calcula solo sobre productos, sin flete)</i>', 
                  ParagraphStyle('Italic', parent=data_style, fontSize=8, textColor=colors.HexColor('#F57F17'))),
        ''
    ])
    
    condiciones_table = Table(condiciones_data, colWidths=[5*inch, 2*inch])
    condiciones_table.setStyle(TableStyle([
        ('SPAN', (0, 0), (-1, 0)),
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#FFF9E6')),
        ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor('#FFFEF7')),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#FFE4A3')),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 12),
        ('TOPPADDING', (0, 0), (0, 0), 10),
        ('BOTTOMPADDING', (0, 0), (0, 0), 8),
        ('TOPPADDING', (0, 1), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 6),
        ('ALIGN', (1, 1), (1, -1), 'RIGHT'),
    ]))
    
    elements.append(condiciones_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # === RESUMEN DEL PRESUPUESTO ===
    resumen_data = [
        [Paragraph('<b>RESUMEN DEL PRESUPUESTO</b>', section_title_style), ''],
        [Paragraph('Subtotal productos', data_style), Paragraph(f'$ {subtotal_productos:,.2f}', data_style)],
    ]
    
    if costo_flete > 0:
        resumen_data.append([Paragraph('Flete a domicilio', data_style), Paragraph(f'$ {costo_flete:,.2f}', data_style)])
    
    resumen_data.append(['', ''])
    resumen_data.append([
        Paragraph('<b>Total del servicio</b>', ParagraphStyle('TotalBold', parent=data_style, fontSize=14, fontName='Helvetica-Bold')),
        Paragraph(f'<b>$ {total_con_flete:,.2f}</b>', ParagraphStyle('TotalAmount', parent=data_style, fontSize=16, fontName='Helvetica-Bold', textColor=colors.HexColor('#F57F17')))
    ])
    
    resumen_table = Table(resumen_data, colWidths=[5*inch, 2*inch])
    resumen_table.setStyle(TableStyle([
        ('SPAN', (0, 0), (-1, 0)),
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#FFF3E0')),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#FFF9E6')),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#FFE0B2')),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 12),
        ('TOPPADDING', (0, 0), (0, 0), 10),
        ('BOTTOMPADDING', (0, 0), (0, 0), 8),
        ('TOPPADDING', (0, 1), (-1, -2), 6),
        ('BOTTOMPADDING', (0, 1), (-1, -2), 6),
        ('TOPPADDING', (0, -1), (-1, -1), 12),
        ('BOTTOMPADDING', (0, -1), (-1, -1), 12),
        ('ALIGN', (1, 1), (1, -1), 'RIGHT'),
    ]))
    
    elements.append(resumen_table)
    elements.append(Spacer(1, 0.2*inch))
    
    # === FOOTER ===
    footer_style = ParagraphStyle(
        'FooterStyle',
        parent=styles['Normal'],
        fontSize=8,
        textColor=colors.HexColor('#757575'),
        alignment=TA_CENTER,
    )
    
    elements.append(Paragraph('Gracias por confiar en Hollywood Producciones.', footer_style))
    elements.append(Paragraph('Este presupuesto no requiere firma manuscrita para su validez.', footer_style))
    
    pdf.build(elements)
    buffer.seek(0)
    return buffer

def generar_factura_pdf(pedido):
    """
    Genera un PDF de FACTURA para pedidos en estado CONFIRMADO o ENTREGADO
    """
    buffer = BytesIO()
    
    pdf = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=40,
        bottomMargin=40,
    )
    
    elements = []
    styles = getSampleStyleSheet()
    
    # === ESTILOS PERSONALIZADOS ===
    
    header_title_style = ParagraphStyle(
        'HeaderTitle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor=colors.white,
        alignment=TA_LEFT,
        fontName='Helvetica-Bold',
        leading=28,
    )
    
    header_subtitle_style = ParagraphStyle(
        'HeaderSubtitle',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.white,
        alignment=TA_LEFT,
    )
    
    doc_label_style = ParagraphStyle(
        'DocLabel',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.white,
        alignment=TA_RIGHT,
        fontName='Helvetica-Bold',
    )
    
    doc_type_style = ParagraphStyle(
        'DocType',
        parent=styles['Normal'],
        fontSize=20,
        textColor=colors.white,
        alignment=TA_RIGHT,
        fontName='Helvetica-Bold',
    )
    
    doc_number_style = ParagraphStyle(
        'DocNumber',
        parent=styles['Normal'],
        fontSize=14,
        textColor=colors.white,
        alignment=TA_RIGHT,
    )
    
    fecha_style = ParagraphStyle(
        'FechaStyle',
        parent=styles['Normal'],
        fontSize=9,
        textColor=colors.white,
        alignment=TA_RIGHT,
    )
    
    # === ENCABEZADO ===
    header_color = colors.HexColor('#42A5F5')
    
    fecha_emision = pedido.creado_en.strftime("%d/%m/%Y") if pedido.creado_en else datetime.now().strftime("%d/%m/%Y")
    
    header_data = [
        [
            Paragraph('<b>Hollywood<br/>Producciones</b>', header_title_style),
            Paragraph('<b>COMPROBANTE</b>', doc_label_style)
        ],
        [
            Paragraph('Servicios de alquiler de vajilla y ambientaciones', header_subtitle_style),
            Paragraph('<b>FACTURA</b>', doc_type_style)
        ],
        [
            Paragraph('CUIT: 30-00000000-0 - Av. Siempre Viva 123, Salta, Argentina', header_subtitle_style),
            Paragraph(f'N° 0001-{str(pedido.id).zfill(8)}', doc_number_style)
        ],
        [
            Paragraph('', header_subtitle_style),
            Paragraph(f'Fecha de emisión: {fecha_emision}', fecha_style)
        ],
        [
            Paragraph('', header_subtitle_style),
            Paragraph(f'Pedido asociado: #{pedido.id}', fecha_style)
        ]
    ]
    
    header_table = Table(header_data, colWidths=[4*inch, 3*inch])
    header_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), header_color),
        ('ALIGN', (0, 0), (0, -1), 'LEFT'),
        ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 20),
        ('RIGHTPADDING', (0, 0), (-1, -1), 20),
        ('TOPPADDING', (0, 0), (-1, 0), 20),
        ('BOTTOMPADDING', (0, 4), (-1, 4), 20),
    ]))
    
    elements.append(header_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # === DATOS DEL CLIENTE ===
    section_title_style = ParagraphStyle(
        'SectionTitle',
        parent=styles['Normal'],
        fontSize=9,
        textColor=colors.HexColor('#9E9E9E'),
        fontName='Helvetica-Bold',
    )
    
    data_style = ParagraphStyle(
        'DataStyle',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.HexColor('#212121'),
    )
    
    cliente_info = []
    if pedido.cliente:
        cliente_info.append([
            Paragraph('DATOS DEL CLIENTE', section_title_style), 
            Paragraph('DETALLES DEL EVENTO', section_title_style)
        ])
        
        nombre_cliente = getattr(pedido.cliente, 'nombre_completo', None) or f"{getattr(pedido.cliente, 'nombre', '')} {getattr(pedido.cliente, 'apellido', '')}".strip() or 'Cliente'
        
        cliente_data = [
            f"<b>Nombre:</b> {nombre_cliente}",
            f"<b>Teléfono:</b> {getattr(pedido.cliente, 'telefono', '-')}",
            f"<b>Email:</b> {getattr(pedido.cliente, 'email', '-')}",
            f"<b>Domicilio:</b> {getattr(pedido.cliente, 'direccion', '-')}",
        ]
        
        evento_data = [
            f"<b>Fecha del evento:</b> {pedido.fecha_hora_evento.strftime('%d/%m/%Y') if pedido.fecha_hora_evento else '-'}",
            f"<b>Fecha de devolución:</b> {pedido.fecha_hora_devolucion.strftime('%d/%m/%Y') if pedido.fecha_hora_devolucion else '-'}",
            f"<b>Tipo de servicio:</b> {pedido.tipo_entrega.capitalize() if hasattr(pedido, 'tipo_entrega') else 'Retiro'}",
            f"<b>Estado del pedido:</b> {pedido.estado.capitalize()}",
        ]
        
        for i in range(max(len(cliente_data), len(evento_data))):
            row = []
            row.append(Paragraph(cliente_data[i] if i < len(cliente_data) else '', data_style))
            row.append(Paragraph(evento_data[i] if i < len(evento_data) else '', data_style))
            cliente_info.append(row)
    
    if cliente_info:
        cliente_table = Table(cliente_info, colWidths=[3.5*inch, 3.5*inch])
        cliente_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 10),
            ('RIGHTPADDING', (0, 0), (-1, -1), 10),
            ('TOPPADDING', (0, 0), (-1, 0), 10),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            ('TOPPADDING', (0, 1), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 4),
        ]))
        
        elements.append(cliente_table)
        elements.append(Spacer(1, 0.3*inch))
    
    # === DETALLE DE PRODUCTOS ===
    elements.append(Paragraph('DETALLE DE PRODUCTOS / SERVICIOS', section_title_style))
    elements.append(Spacer(1, 0.15*inch))
    
    productos_data = [
        [
            Paragraph('<b>#</b>', data_style),
            Paragraph('<b>Descripción</b>', data_style),
            Paragraph('<b>Cant.</b>', data_style),
            Paragraph('<b>Precio unitario</b>', data_style),
            Paragraph('<b>Importe</b>', data_style),
        ]
    ]
    
    subtotal_productos = 0
    if hasattr(pedido, 'detalles') and pedido.detalles.exists():
        for idx, detalle in enumerate(pedido.detalles.all(), 1):
            precio_unit = float(detalle.precio_unit)
            cantidad = detalle.cantidad
            subtotal = precio_unit * cantidad
            subtotal_productos += subtotal
            
            nombre_producto = detalle.producto.nombre if hasattr(detalle, 'producto') else 'Producto'
            
            productos_data.append([
                Paragraph(str(idx), data_style),
                Paragraph(nombre_producto, data_style),
                Paragraph(str(cantidad), data_style),
                Paragraph(f'$ {precio_unit:,.2f}', data_style),
                Paragraph(f'$ {subtotal:,.2f}', data_style),
            ])
    
    costo_flete = float(pedido.costo_flete or 0)
    if costo_flete > 0:
        productos_data.append([
            Paragraph('—', data_style),
            Paragraph('Flete a domicilio', data_style),
            Paragraph('1', data_style),
            Paragraph(f'$ {costo_flete:,.2f}', data_style),
            Paragraph(f'$ {costo_flete:,.2f}', data_style),
        ])
    
    productos_table = Table(productos_data, colWidths=[0.4*inch, 3.5*inch, 0.8*inch, 1.3*inch, 1*inch])
    productos_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#E3F2FD')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor('#1976D2')),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (1, 0), (1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 9),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 10),
        ('TOPPADDING', (0, 0), (-1, 0), 10),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E0E0E0')),
        ('FONTSIZE', (0, 1), (-1, -1), 9),
        ('TOPPADDING', (0, 1), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 6),
    ]))
    
    elements.append(productos_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # === RESUMEN DE PAGOS ===
    total_servicio = subtotal_productos + costo_flete
    
    # ✅ CORREGIDO: Manejo seguro de total_pagado
    try:
        total_pagado = float(pedido.total_pagos)
    except (AttributeError, TypeError, ValueError):
        total_pagado = 0.0
    
    saldo_pendiente = total_servicio - total_pagado
    
    resumen_data = [
        [Paragraph('<b>RESUMEN DE PAGOS</b>', section_title_style), ''],
        [Paragraph('Subtotal productos', data_style), Paragraph(f'$ {subtotal_productos:,.2f}', data_style)],
    ]
    
    if costo_flete > 0:
        resumen_data.append([Paragraph('Flete a domicilio', data_style), Paragraph(f'$ {costo_flete:,.2f}', data_style)])
    
    resumen_data.append(['', ''])
    resumen_data.append([
        Paragraph('<b>Total del servicio</b>', ParagraphStyle('TotalBold', parent=data_style, fontSize=14, fontName='Helvetica-Bold')),
        Paragraph(f'<b>$ {total_servicio:,.2f}</b>', ParagraphStyle('TotalAmount', parent=data_style, fontSize=16, fontName='Helvetica-Bold', textColor=colors.HexColor('#1976D2')))
    ])
    
    resumen_data.append(['', ''])
    resumen_data.append([
        Paragraph('Pagos realizados:', data_style),
        Paragraph(f'$ {total_pagado:,.2f}', ParagraphStyle('Positive', parent=data_style, textColor=colors.HexColor('#43A047')))
    ])
    
    resumen_data.append(['', ''])
    resumen_data.append([
        Paragraph('<b>Saldo pendiente:</b>', ParagraphStyle('SaldoBold', parent=data_style, fontName='Helvetica-Bold', fontSize=12)),
        Paragraph(f'<b>$ {saldo_pendiente:,.2f}</b>', ParagraphStyle('SaldoAmount', parent=data_style, fontSize=14, fontName='Helvetica-Bold', textColor=colors.HexColor('#F57F17')))
    ])
    
    resumen_table = Table(resumen_data, colWidths=[5*inch, 2*inch])
    resumen_table.setStyle(TableStyle([
        ('SPAN', (0, 0), (-1, 0)),
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#E3F2FD')),
        ('BACKGROUND', (0, 3), (-1, 3), colors.HexColor('#FFF9E6')),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#FFF3E0')),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#BBDEFB')),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 12),
        ('TOPPADDING', (0, 0), (0, 0), 10),
        ('BOTTOMPADDING', (0, 0), (0, 0), 8),
        ('TOPPADDING', (0, 1), (-1, -2), 6),
        ('BOTTOMPADDING', (0, 1), (-1, -2), 6),
        ('TOPPADDING', (0, 3), (-1, 3), 12),
        ('BOTTOMPADDING', (0, 3), (-1, 3), 12),
        ('TOPPADDING', (0, -1), (-1, -1), 12),
        ('BOTTOMPADDING', (0, -1), (-1, -1), 12),
        ('ALIGN', (1, 1), (1, -1), 'RIGHT'),
    ]))
    
    elements.append(resumen_table)
    elements.append(Spacer(1, 0.2*inch))
    
    # === FOOTER ===
    footer_style = ParagraphStyle(
        'FooterStyle',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.white,
        alignment=TA_CENTER,
        fontName='Helvetica-Bold',
    )
    
    footer_small_style = ParagraphStyle(
        'FooterSmallStyle',
        parent=styles['Normal'],
        fontSize=8,
        textColor=colors.white,
        alignment=TA_CENTER,
    )
    
    footer_data = [
        [Paragraph('Gracias por confiar en Hollywood Producciones', footer_style)],
        [Paragraph(f'Comprobante generado digitalmente - {fecha_emision}', footer_small_style)],
    ]
    
    footer_table = Table(footer_data, colWidths=[7*inch])
    footer_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#212121')),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 20),
        ('RIGHTPADDING', (0, 0), (-1, -1), 20),
        ('TOPPADDING', (0, 0), (-1, -1), 15),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 15),
    ]))
    
    elements.append(footer_table)
    
    pdf.build(elements)
    buffer.seek(0)
    return buffer