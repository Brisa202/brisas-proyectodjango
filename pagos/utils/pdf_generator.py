# pagos/utils/pdf_generator.py

from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from io import BytesIO

def generar_comprobante_pdf(comprobante):
    """
    Genera un PDF con diseño moderno estilo Hollywood Producciones
    """
    buffer = BytesIO()
    
    # Crear el PDF
    pdf = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=40,
        bottomMargin=40,
    )
    
    # Contenedor para los elementos
    elements = []
    
    # Estilos base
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
    
    comprobante_label_style = ParagraphStyle(
        'ComprobanteLabel',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.white,
        alignment=TA_RIGHT,
        fontName='Helvetica-Bold',
    )
    
    comprobante_number_style = ParagraphStyle(
        'ComprobanteNumber',
        parent=styles['Normal'],
        fontSize=18,
        textColor=colors.white,
        alignment=TA_RIGHT,
        fontName='Helvetica-Bold',
    )
    
    fecha_style = ParagraphStyle(
        'FechaStyle',
        parent=styles['Normal'],
        fontSize=9,
        textColor=colors.white,
        alignment=TA_RIGHT,
    )
    
    # === ENCABEZADO CON COLOR ===
    header_color = colors.HexColor('#EF5350') if comprobante.sentido == 'EGRESO' else colors.HexColor('#66BB6A')
    
    # Formatear fecha
    fecha_emision = comprobante.fecha_emision.strftime("%d/%m/%Y")
    
    # Tabla del encabezado
    header_data = [
        [
            Paragraph('<b>Hollywood<br/>Producciones</b>', header_title_style),
            Paragraph('<b>COMPROBANTE</b>', comprobante_label_style)
        ],
        [
            Paragraph('Servicios de alquiler de vajilla y ambientaciones', header_subtitle_style),
            Paragraph(f'<b>{comprobante.numero_comprobante}</b>', comprobante_number_style)
        ],
        [
            Paragraph('', header_subtitle_style),
            Paragraph(f'Fecha de emisión: {fecha_emision}', fecha_style)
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
        ('TOPPADDING', (0, 0), (0, 0), 20),
        ('BOTTOMPADDING', (0, 2), (0, 2), 20),
        ('TOPPADDING', (1, 0), (1, 0), 20),
        ('BOTTOMPADDING', (1, 2), (1, 2), 20),
    ]))
    
    elements.append(header_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # === INFORMACIÓN DE LA EMPRESA ===
    info_style = ParagraphStyle(
        'InfoStyle',
        parent=styles['Normal'],
        fontSize=9,
        textColor=colors.HexColor('#424242'),
    )
    
    empresa_data = [
        [
            Paragraph('<b>CUIT:</b> 30-00000000-0', info_style), 
            Paragraph('<b>Dirección:</b> Salta, Argentina', info_style)
        ],
        [
            Paragraph('<b>Teléfono:</b> +54 387 XXX-XXXX', info_style),
            Paragraph('<b>Email:</b> contacto@hollywood.com', info_style)
        ],
    ]
    
    empresa_table = Table(empresa_data, colWidths=[3.5*inch, 3.5*inch])
    empresa_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F9F9F9')),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 15),
        ('RIGHTPADDING', (0, 0), (-1, -1), 15),
        ('TOPPADDING', (0, 0), (-1, -1), 12),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
    ]))
    
    elements.append(empresa_table)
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
        fontSize=11,
        textColor=colors.HexColor('#212121'),
        fontName='Helvetica-Bold',
    )
    
    elements.append(Paragraph('DATOS DEL CLIENTE', section_title_style))
    elements.append(Spacer(1, 0.1*inch))
    
    cliente_nombre = comprobante.cliente_nombre or '-'
    elements.append(Paragraph(cliente_nombre, data_style))
    elements.append(Spacer(1, 0.3*inch))
    
    # === DETALLES DEL PAGO ===
    detail_box_data = [
        [Paragraph('DETALLES DEL PAGO', section_title_style), ''],
        ['', ''],
        [Paragraph('<b>Tipo de pago</b>', info_style), Paragraph('<b>Método de pago</b>', info_style)],
        [
            Paragraph(comprobante.tipo_pago_display or '-', data_style),
            Paragraph(comprobante.metodo_pago_display or '-', data_style)
        ],
        ['', ''],
        [Paragraph('<b>MONTO ' + comprobante.sentido + '</b>', data_style), ''],
    ]
    
    # Formatear monto
    monto_color = colors.HexColor('#43A047') if comprobante.sentido == 'INGRESO' else colors.HexColor('#E53935')
    signo = '+' if comprobante.sentido == 'INGRESO' else '-'
    monto_formatted = f'{signo}${float(comprobante.monto):,.2f}'
    
    monto_style = ParagraphStyle(
        'MontoStyle',
        parent=styles['Normal'],
        fontSize=24,
        textColor=monto_color,
        alignment=TA_RIGHT,
        fontName='Helvetica-Bold',
    )
    
    detail_box_data.append(['', Paragraph(monto_formatted, monto_style)])
    
    detail_table = Table(detail_box_data, colWidths=[3.5*inch, 3.5*inch])
    detail_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#FFF3E0')),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#FFE0B2')),
        ('SPAN', (0, 0), (-1, 0)),
        ('SPAN', (0, 5), (-1, 5)),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 15),
        ('RIGHTPADDING', (0, 0), (-1, -1), 15),
        ('TOPPADDING', (0, 0), (0, 0), 15),
        ('BOTTOMPADDING', (0, 0), (0, 0), 10),
        ('TOPPADDING', (0, 5), (-1, 6), 15),
        ('BOTTOMPADDING', (0, 6), (-1, 6), 15),
        ('LINEABOVE', (0, 5), (-1, 5), 1, colors.HexColor('#FFE0B2')),
    ]))
    
    elements.append(detail_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # === OBSERVACIONES (si existen) ===
    if comprobante.observaciones:
        elements.append(Paragraph('OBSERVACIONES', section_title_style))
        elements.append(Spacer(1, 0.1*inch))
        
        obs_style = ParagraphStyle(
            'ObsStyle',
            parent=styles['Normal'],
            fontSize=10,
            textColor=colors.HexColor('#424242'),
        )
        
        obs_data = [[Paragraph(comprobante.observaciones, obs_style)]]
        obs_table = Table(obs_data, colWidths=[7*inch])
        obs_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F9F9F9')),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 12),
            ('RIGHTPADDING', (0, 0), (-1, -1), 12),
            ('TOPPADDING', (0, 0), (-1, -1), 12),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
            ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#E0E0E0')),
        ]))
        
        elements.append(obs_table)
        elements.append(Spacer(1, 0.3*inch))
    
    # === FOOTER ===
    footer_style = ParagraphStyle(
        'FooterStyle',
        parent=styles['Normal'],
        fontSize=10,
        textColor=colors.white,
        alignment=TA_LEFT,
        fontName='Helvetica-Bold',
    )
    
    footer_small_style = ParagraphStyle(
        'FooterSmallStyle',
        parent=styles['Normal'],
        fontSize=8,
        textColor=colors.white,
        alignment=TA_LEFT,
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
    
    # === CONSTRUIR EL PDF ===
    pdf.build(elements)
    
    buffer.seek(0)
    return buffer