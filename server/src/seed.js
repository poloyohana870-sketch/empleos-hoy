const bcrypt = require('bcryptjs');
const { db } = require('./db');

async function seedInitialMessagesIfEmpty() {
  const row = await db.queryOne('SELECT COUNT(*) as c FROM application_messages');
  if (Number(row?.c || 0) > 0) return;

  const firstApp = await db.queryOne(
    `SELECT a.id, a.candidate_id, c.user_id as company_user_id
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     JOIN companies c ON c.id = j.company_id
     WHERE a.status = 'entrevista'
     ORDER BY a.id ASC LIMIT 1`
  );

  if (firstApp) {
    const created = new Date(Date.now() - 3 * 3600000).toISOString();
    await db.execute(
      `INSERT INTO application_messages (application_id, sender_id, sender_role, body, is_read, created_at)
       VALUES (?, ?, 'company', ?, 0, ?)`,
      [
        firstApp.id,
        firstApp.company_user_id,
        '¡Hola María Fernanda! Revisamos tu Hoja de Vida y tu experiencia con Saint Administrativo nos parece excelente. ¿Tendrías disponibilidad para una entrevista este martes a las 9:00 AM en la Av. Unda?',
        created,
      ]
    );
  }
}

async function migrateBrandEmailsIfLegacy() {
  const map = [
    ['admin@empleosguanare.com', 'admin@empleoshoy.com', 'Equipo Empleos Hoy'],
    ['candidato@empleosguanare.com', 'candidato@empleoshoy.com', null],
    ['empresa@empleosguanare.com', 'empresa@empleoshoy.com', null],
  ];
  for (const [oldEmail, newEmail, newName] of map) {
    const legacy = await db.queryOne('SELECT id FROM users WHERE email = ?', [oldEmail]);
    const target = await db.queryOne('SELECT id FROM users WHERE email = ?', [newEmail]);
    if (legacy && !target) {
      if (newName) {
        await db.execute('UPDATE users SET email = ?, full_name = ? WHERE id = ?', [
          newEmail,
          newName,
          legacy.id,
        ]);
      } else {
        await db.execute('UPDATE users SET email = ? WHERE id = ?', [newEmail, legacy.id]);
      }
    }
  }
}

async function ensureDefaultPlatformSettings() {
  const defaults = [
    ['require_payment_per_job', 'false'],
    ['price_standard_job', '5'],
    ['price_featured_job', '10'],
    ['price_pack_5', '20'],
    [
      'payment_instructions',
      'Pago Móvil: 0412-1548785 • Actualiza tus datos bancarios en Admin → Cobros y Planes | Binance Pay / Zelle / Efectivo en Guanare: coordina por WhatsApp.',
    ],
    ['billing_whatsapp', '584121548785'],
  ];
  for (const [key, value] of defaults) {
    const exists = await db.queryOne('SELECT key, value FROM platform_settings WHERE key = ?', [key]);
    if (!exists) {
      await db.execute('INSERT INTO platform_settings (key, value) VALUES (?, ?)', [key, value]);
    } else if (key === 'billing_whatsapp' && exists.value === '584145550000') {
      await db.execute('UPDATE platform_settings SET value = ? WHERE key = ?', [value, key]);
    } else if (
      key === 'payment_instructions' &&
      String(exists.value || '').includes('0414-5550000')
    ) {
      await db.execute('UPDATE platform_settings SET value = ? WHERE key = ?', [value, key]);
    }
  }
}

async function seedIfEmpty() {
  await ensureDefaultPlatformSettings();
  const row = await db.queryOne('SELECT COUNT(*) as c FROM users');
  if (Number(row?.c || 0) > 0) {
    await migrateBrandEmailsIfLegacy();
    await seedInitialMessagesIfEmpty();
    return;
  }

  const hash = bcrypt.hashSync('Guanare2026!', 10);

  await db.transaction(async (tx) => {
    // 1. Admin account
    await tx.execute(
      'INSERT INTO users (email, password_hash, role, full_name, phone) VALUES (?, ?, ?, ?, ?)',
      ['admin@empleoshoy.com', hash, 'admin', 'Equipo Empleos Hoy', '+58 414-5550000']
    );

    // 2. Candidate demo accounts
    const cand1Res = await tx.execute(
      'INSERT INTO users (email, password_hash, role, full_name, phone) VALUES (?, ?, ?, ?, ?)',
      ['candidato@empleoshoy.com', hash, 'candidate', 'María Fernanda Rodríguez', '+58 414-5678901']
    );
    const cand1Id = cand1Res.lastInsertRowid;

    await tx.execute(
      `INSERT INTO candidate_profiles (
        user_id, headline, summary, zone, address, desired_salary, salary_currency,
        availability, experience_years, skills, languages, experiences, education
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cand1Id,
        'Licenciada en Administración | Analista Contable y Administrativo',
        'Profesional con 4 años de experiencia en facturación, conciliaciones bancarias, control de inventario y atención al cliente en comercios de Guanare. Manejo avanzado de Excel y sistemas Saint / Profit Plus.',
        'Centro de Guanare',
        'Carrera 5ta con Calle 15, Guanare',
        380,
        'USD',
        'Inmediata',
        4,
        JSON.stringify([
          'Contabilidad General',
          'Saint Administrativo',
          'Excel Avanzado',
          'Facturación',
          'Atención al Cliente',
          'Retenciones IVA / ISLR',
        ]),
        JSON.stringify([
          { name: 'Español', level: 'Nativo' },
          { name: 'Inglés', level: 'Básico / Lectura técnica' },
        ]),
        JSON.stringify([
          {
            company: 'Comercializadora El Llano C.A.',
            title: 'Asistente Administrativo y Contable',
            start_date: '2023-02',
            end_date: 'Actualidad',
            current: true,
            description:
              'Registro de compras y ventas, cálculo de retenciones, manejo de caja chica y reportes semanales a gerencia.',
          },
          {
            company: 'Distribuidora Portuguesa',
            title: 'Auxiliar de Facturación',
            start_date: '2021-04',
            end_date: '2023-01',
            current: false,
            description:
              'Emisión de facturas, notas de entrega y seguimiento de cuentas por cobrar.',
          },
        ]),
        JSON.stringify([
          {
            institution: 'UNELLEZ - Vicerrectorado de Producción Agrícola',
            degree: 'Licenciatura en Administración',
            field: 'Ciencias Sociales y Económicas',
            year: '2021',
          },
        ]),
      ]
    );

    const cand2Res = await tx.execute(
      'INSERT INTO users (email, password_hash, role, full_name, phone) VALUES (?, ?, ?, ?, ?)',
      ['carlos.mendez@correo.com', hash, 'candidate', 'Carlos Eduardo Méndez', '+58 412-8891122']
    );
    const cand2Id = cand2Res.lastInsertRowid;

    await tx.execute(
      `INSERT INTO candidate_profiles (
        user_id, headline, summary, zone, desired_salary, salary_currency,
        availability, experience_years, skills, languages, experiences, education
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cand2Id,
        'Técnico Superior en Informática | Soporte TI & Desarrollo Web',
        'Especialista en soporte técnico, redes LAN/WiFi, puntos de venta y desarrollo de aplicaciones web en React y Node.js.',
        'Mesa de Cavacas',
        450,
        'USD',
        'Inmediata',
        3,
        JSON.stringify(['Soporte Técnico', 'Redes MikroTik', 'React', 'Node.js', 'SQL', 'Mantenimiento PC']),
        JSON.stringify([
          { name: 'Español', level: 'Nativo' },
          { name: 'Inglés', level: 'Intermedio (B1)' },
        ]),
        JSON.stringify([
          {
            company: 'Soluciones Digitales Guanare',
            title: 'Técnico de Soporte y Redes',
            start_date: '2022-06',
            end_date: 'Actualidad',
            current: true,
            description:
              'Instalación de redes locales, configuración de routers, soporte a sistemas administrativos y mantenimiento preventivo.',
          },
        ]),
        JSON.stringify([
          {
            institution: 'UPTP J.J. Montilla (Extensión Guanare)',
            degree: 'TSU en Informática',
            field: 'Tecnología',
            year: '2022',
          },
        ]),
      ]
    );

    const cand3Res = await tx.execute(
      'INSERT INTO users (email, password_hash, role, full_name, phone) VALUES (?, ?, ?, ?, ?)',
      ['luis.torres@correo.com', hash, 'candidate', 'Luis Alejandro Torres', '+58 424-3345566']
    );
    const cand3Id = cand3Res.lastInsertRowid;

    await tx.execute(
      `INSERT INTO candidate_profiles (
        user_id, headline, summary, zone, desired_salary, salary_currency,
        availability, experience_years, skills, experiences, education
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cand3Id,
        'Ingeniero Agrónomo | Supervisión de Cultivos y Maquinaria',
        'Experiencia en manejo de cultivos extensivos (maíz, arroz, caña de azúcar), control fitosanitario y coordinación de cuadrillas en fincas del estado Portuguesa.',
        'Los Cortijos',
        550,
        'USD',
        'Con preaviso (15 días)',
        5,
        JSON.stringify(['Agronomía', 'Control Fitosanitario', 'Riego', 'Maquinaria Agrícola', 'Liderazgo']),
        JSON.stringify([
          {
            company: 'Agropecuaria Santa Rosalía',
            title: 'Ingeniero de Campo',
            start_date: '2021-01',
            end_date: 'Actualidad',
            current: true,
            description:
              'Planificación de siembra, calibración de fertilización y supervisión de 350 hectáreas.',
          },
        ]),
        JSON.stringify([
          {
            institution: 'UNELLEZ Guanare',
            degree: 'Ingeniería Agronómica',
            field: 'Producción Vegetal',
            year: '2020',
          },
        ]),
      ]
    );

    // 3. Company accounts & profiles
    const companiesData = [
      {
        email: 'empresa@empleoshoy.com',
        full_name: 'Ana Carolina Pérez (RRHH)',
        phone: '+58 414-5001122',
        name: 'Hipermercado La Espiga de Guanare C.A.',
        rif: 'J-40192837-5',
        sector: 'Comercio y Ventas',
        size: '51-200 empleados',
        zone: 'Centro de Guanare',
        address: 'Av. Unda con Carrera 6ta, Edif. La Espiga, Guanare',
        website: 'https://laespigaguanare.example.com',
        whatsapp: '584145001122',
        description:
          'Cadena de supermercados y víveres líder en la capital de Portuguesa, comprometida con el empleo formal, el bienestar del equipo y la excelencia en el servicio.',
        logo_color: '#0d3878',
        is_verified: 1,
      },
      {
        email: 'talento@agrollanoportuguesa.com',
        full_name: 'Roberto Briceño',
        phone: '+58 414-5112233',
        name: 'Agroindustrial Los Llanos S.A.',
        rif: 'J-30847291-2',
        sector: 'Agroindustria y Campo',
        size: '201-500 empleados',
        zone: 'Zona Industrial de Guanare',
        address: 'Autopista José Antonio Páez, Km 5, Zona Industrial, Guanare',
        website: 'https://agrollanos.example.com',
        whatsapp: '584145112233',
        description:
          'Procesadora y comercializadora de granos, harinas y alimentos balanceados en el eje Guanare - Acarigua. Impulsamos el desarrollo agrícola de Portuguesa.',
        logo_color: '#0f766e',
        is_verified: 1,
      },
      {
        email: 'rrhh@farmasaludguanare.com',
        full_name: 'Dra. Patricia Valero',
        phone: '+58 424-5223344',
        name: 'Red de Farmacias Salud Portuguesa',
        rif: 'J-41293847-0',
        sector: 'Salud y Farmacia',
        size: '11-50 empleados',
        zone: 'Mesa de Cavacas',
        address: 'Av. Simón Bolívar, C.C. Cavacas Plaza, Local 4, Guanare',
        website: '',
        whatsapp: '584245223344',
        description:
          'Farmacia integral con atención 24 horas en Guanare. Contamos con servicio de laboratorio básico, asesoría farmacéutica y entregas a domicilio.',
        logo_color: '#0052cc',
        is_verified: 1,
      },
      {
        email: 'contacto@conectaportuguesa.com',
        full_name: 'Ing. Diego Zambrano',
        phone: '+58 412-5334455',
        name: 'Conecta Fibra Portuguesa C.A.',
        rif: 'J-50112233-8',
        sector: 'Tecnología e Informática',
        size: '11-50 empleados',
        zone: 'Los Cortijos',
        address: 'Av. Juan Fernández de León, Urb. Los Cortijos, Guanare',
        website: 'https://conectafibra.example.com',
        whatsapp: '584125334455',
        description:
          'Proveedor regional de internet por fibra óptica FTTH para hogares y empresas en Guanare, Biscucuy y Ospino.',
        logo_color: '#6d28d9',
        is_verified: 1,
      },
      {
        email: 'rrhh@posadacoromoto.com',
        full_name: 'Elena Sequera',
        phone: '+58 414-5445566',
        name: 'Hotel & Restaurante Villa Coromoto',
        rif: 'J-31998877-4',
        sector: 'Gastronomía, Turismo y Hotelería',
        size: '11-50 empleados',
        zone: 'La Colonia',
        address: 'Vía Santuario Nacional, Sector La Colonia, Guanare',
        website: '',
        whatsapp: '584145445566',
        description:
          'Hospedaje turístico y restaurante familiar que recibe visitantes y peregrinos de todo el país en un ambiente cálido llanero.',
        logo_color: '#b45309',
        is_verified: 0,
      },
    ];

    const companyIds = {};
    for (const c of companiesData) {
      const uRes = await tx.execute(
        'INSERT INTO users (email, password_hash, role, full_name, phone) VALUES (?, ?, ?, ?, ?)',
        [c.email, hash, 'company', c.full_name, c.phone]
      );
      const cidRes = await tx.execute(
        `INSERT INTO companies (user_id, name, rif, sector, size, zone, address, website, whatsapp, description, logo_color, is_verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uRes.lastInsertRowid,
          c.name,
          c.rif,
          c.sector,
          c.size,
          c.zone,
          c.address,
          c.website,
          c.whatsapp,
          c.description,
          c.logo_color,
          c.is_verified,
        ]
      );
      companyIds[c.email] = cidRes.lastInsertRowid;
    }

    // 4. Jobs
    const jobsData = [
      {
        company_email: 'empresa@empleoshoy.com',
        title: 'Analista Contable y Administrativo (Saint / Excel)',
        category: 'Administración y Contabilidad',
        zone: 'Centro de Guanare',
        modality: 'Presencial',
        contract_type: 'Tiempo completo',
        experience_level: '2-3 años',
        salary_min: 320,
        salary_max: 420,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 1,
        is_urgent: 1,
        is_featured: 1,
        hours_ago: 3,
        description:
          'Buscamos Analista Contable y Administrativo para nuestra sede principal en el Centro de Guanare. Será responsable de conciliaciones bancarias diarias, registro de facturas de proveedores, cálculo de retenciones de IVA/ISLR y apoyo en cierres mensuales.',
        requirements: [
          'TSU o Licenciatura en Contaduría Pública, Administración o carrera afín.',
          'Experiencia mínima de 2 años en empresas comerciales.',
          'Dominio comprobable de Saint Administrativo / Contable y Excel intermedio-avanzado.',
          'Residencia en Guanare (indispensable).',
        ],
        benefits: [
          'Salario base competitivo indexado + bono de alimentación.',
          'Cestaticket y beneficios de ley completos.',
          'Descuento especial para empleados en compras del hipermercado.',
          'Estabilidad laboral y horario de lunes a viernes.',
        ],
        screening_questions: [
          { id: 1, question: '¿Cuántos años de experiencia tienes usando el sistema Saint?', required: true },
          { id: 2, question: '¿Vives actualmente en Guanare y tienes disponibilidad inmediata?', required: true },
        ],
      },
      {
        company_email: 'empresa@empleoshoy.com',
        title: 'Cajero(a) Integral y Atención al Cliente',
        category: 'Comercio y Ventas',
        zone: 'Centro de Guanare',
        modality: 'Presencial',
        contract_type: 'Tiempo completo',
        experience_level: 'Sin experiencia / Junior',
        salary_min: 180,
        salary_max: 240,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 4,
        is_urgent: 1,
        is_featured: 0,
        hours_ago: 6,
        description:
          'Únete a nuestro equipo de piso de ventas en el Centro de Guanare. Buscamos personas amables, responsables y ágiles para manejo de caja registradora, puntos de venta, pago móvil y atención cordial al cliente.',
        requirements: [
          'Bachiller graduado (indispensable).',
          'Buena presencia, dicción y orientación al servicio.',
          'Disponibilidad para trabajar en turnos rotativos (incluyendo fines de semana con día libre en semana).',
        ],
        benefits: [
          'Ingreso semanal + bono por asistencia perfecta.',
          'Capacitación paga desde el primer día.',
          'Uniformes corporativos suministrados por la empresa.',
        ],
        screening_questions: [
          { id: 1, question: '¿Tienes disponibilidad para turnos rotativos?', required: true },
        ],
      },
      {
        company_email: 'talento@agrollanoportuguesa.com',
        title: 'Ingeniero Agrónomo de Campo (Asistencia Técnica)',
        category: 'Agroindustria y Campo',
        zone: 'Zona Industrial de Guanare',
        modality: 'Presencial',
        contract_type: 'Tiempo completo',
        experience_level: '3-5 años',
        salary_min: 500,
        salary_max: 680,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 2,
        is_urgent: 0,
        is_featured: 1,
        hours_ago: 12,
        description:
          'Importante agroindustria de Portuguesa requiere Ingeniero Agrónomo para seguimiento técnico de productores aliados en el eje Guanare - Papelón - Guanarito, evaluación de cosechas de maíz y arroz, y elaboración de informes agronómicos.',
        requirements: [
          'Ingeniero Agrónomo colegiado.',
          'Experiencia mínima de 3 años en cultivos extensivos de los Llanos.',
          'Licencia de conducir vigente (vehículo asignado para visitas de campo).',
        ],
        benefits: [
          'Paquete salarial atractivo + bonificación por metas de cosecha.',
          'Asignación de vehículo y viáticos de ruta.',
          'Póliza de seguro médico (HCM) para trabajador y núcleo familiar.',
        ],
        screening_questions: [
          { id: 1, question: '¿Posees licencia de conducir de 3ra o superior vigente?', required: true },
          { id: 2, question: 'Describe brevemente tu experiencia en maíz o arroz.', required: false },
        ],
      },
      {
        company_email: 'talento@agrollanoportuguesa.com',
        title: 'Operador de Montacargas y Almacén de Granos',
        category: 'Logística, Transporte y Almacén',
        zone: 'Zona Industrial de Guanare',
        modality: 'Presencial',
        contract_type: 'Tiempo completo',
        experience_level: '1-2 años',
        salary_min: 240,
        salary_max: 300,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 2,
        is_urgent: 1,
        is_featured: 0,
        hours_ago: 18,
        description:
          'Se solicita operador de montacargas certificado para carga y descarga de materia prima y producto terminado en nuestra planta de la Zona Industrial de Guanare.',
        requirements: [
          'Certificado de operador de montacargas vigente.',
          'Experiencia comprobada en almacenes industriales.',
          'Compromiso con las normas de seguridad industrial.',
        ],
        benefits: [
          'Transporte de personal desde el Centro de Guanare.',
          'Comedor subsidiado en planta.',
          'Dotación completa de implementos de seguridad.',
        ],
        screening_questions: [],
      },
      {
        company_email: 'rrhh@farmasaludguanare.com',
        title: 'Regente de Farmacia / Farmacéutico Titular',
        category: 'Salud y Farmacia',
        zone: 'Mesa de Cavacas',
        modality: 'Presencial',
        contract_type: 'Tiempo completo',
        experience_level: '1-2 años',
        salary_min: 450,
        salary_max: 580,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 1,
        is_urgent: 1,
        is_featured: 1,
        hours_ago: 22,
        description:
          'Buscamos Farmacéutico titulado e inscrito en el MPPS para ejercer la regencia de nuestra sucursal en Mesa de Cavacas, supervisar la dispensación de medicamentos psicotrópicos y capacitar a los auxiliares.',
        requirements: [
          'Título de Farmacéutico debidamente registrado.',
          'Inscripción activa en el Colegio de Farmacéuticos y MPPS.',
          'Trato empático y vocación de servicio.',
        ],
        benefits: [
          'Excelente ambiente laboral en sede moderna.',
          'Bonos por cumplimiento de indicadores de calidad.',
          'Descuentos en medicamentos para familiares directos.',
        ],
        screening_questions: [
          { id: 1, question: '¿Cuentas con disponibilidad para ejercer regencia activa inmediata?', required: true },
        ],
      },
      {
        company_email: 'rrhh@farmasaludguanare.com',
        title: 'Auxiliar de Farmacia (Turno Tarde/Noche)',
        category: 'Salud y Farmacia',
        zone: 'Mesa de Cavacas',
        modality: 'Presencial',
        contract_type: 'Tiempo completo',
        experience_level: '1-2 años',
        salary_min: 210,
        salary_max: 270,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 2,
        is_urgent: 0,
        is_featured: 0,
        hours_ago: 36,
        description:
          'Solicitamos Auxiliar de Farmacia con conocimientos en principios activos, inventarios, reposición de anaqueles y atención farmacéutica al público.',
        requirements: [
          'Certificado de Auxiliar de Farmacia (preferible) o estudiante de carreras de salud.',
          'Experiencia mínima de 1 año en farmacias.',
          'Manejo básico de sistemas de facturación.',
        ],
        benefits: [
          'Bono nocturno acorde a la ley.',
          'Bonificación por ventas.',
          'Estabilidad y crecimiento interno.',
        ],
        screening_questions: [],
      },
      {
        company_email: 'contacto@conectaportuguesa.com',
        title: 'Técnico Instalador de Fibra Óptica FTTH',
        category: 'Tecnología e Informática',
        zone: 'Los Cortijos',
        modality: 'Presencial',
        contract_type: 'Tiempo completo',
        experience_level: '1-2 años',
        salary_min: 300,
        salary_max: 420,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 3,
        is_urgent: 1,
        is_featured: 1,
        hours_ago: 28,
        description:
          '¡Estamos expandiendo nuestra red en Guanare! Buscamos técnicos para tendido de acometidas de fibra óptica, fusión mecánica/arco, instalación de ONT/routers y pruebas de potencia óptica en hogares y comercios.',
        requirements: [
          'Conocimientos en redes, cableado estructurado o fibra óptica (FTTH).',
          'Trabajo en altura (uso de escalera y arnés de seguridad).',
          'Licencia de conducir (deseable).',
        ],
        benefits: [
          'Salario base + comisiones por cada instalación completada.',
          'Internet gratuito en tu hogar luego del período de prueba.',
          'Herramientas y equipos de fusión nuevos.',
        ],
        screening_questions: [
          { id: 1, question: '¿Tienes experiencia previa con fusionadora o instalación FTTH?', required: true },
        ],
      },
      {
        company_email: 'contacto@conectaportuguesa.com',
        title: 'Ejecutivo(a) de Atención al Cliente y Soporte N1',
        category: 'Atención al Cliente y Call Center',
        zone: 'Remoto (Venezuela)',
        modality: 'Híbrido',
        contract_type: 'Tiempo completo',
        experience_level: 'Sin experiencia / Junior',
        salary_min: 220,
        salary_max: 280,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 2,
        is_urgent: 0,
        is_featured: 0,
        hours_ago: 48,
        description:
          'Atiende solicitudes de clientes de Guanare vía WhatsApp Business, teléfono y oficina sobre planes de fibra óptica, reportes de falla nivel 1 y seguimiento de pagos.',
        requirements: [
          'Excelente ortografía y comunicación cordial.',
          'Residencia en Guanare para días presenciales en Los Cortijos.',
          'Conocimiento básico de redes WiFi y routers.',
        ],
        benefits: [
          'Esquema híbrido (3 días oficina, 2 días teletrabajo).',
          'Servicio de internet fibra subsidiado en casa.',
          'Bono por satisfacción del cliente.',
        ],
        screening_questions: [],
      },
      {
        company_email: 'rrhh@posadacoromoto.com',
        title: 'Recepcionista Bilingüe / Atención Turística',
        category: 'Gastronomía, Turismo y Hotelería',
        zone: 'La Colonia',
        modality: 'Presencial',
        contract_type: 'Tiempo completo',
        experience_level: '1-2 años',
        salary_min: 230,
        salary_max: 290,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 1,
        is_urgent: 0,
        is_featured: 0,
        hours_ago: 72,
        description:
          'Buscamos Recepcionista responsable para gestión de reservas, check-in y check-out de huéspedes, atención telefónica y coordinación con el área de habitaciones en nuestra posada en La Colonia.',
        requirements: [
          'Experiencia en hoteles, posadas o atención al público.',
          'Conocimientos de inglés conversacional básico-intermedio (valorado).',
          'Manejo de herramientas de oficina y WhatsApp.',
        ],
        benefits: [
          'Alimentación incluida durante la jornada.',
          'Propinas y bonos por ocupación.',
          'Ambiente campestre y agradable.',
        ],
        screening_questions: [],
      },
      {
        company_email: 'rrhh@posadacoromoto.com',
        title: 'Cocinero(a) Especialista en Comida Criolla y Parrillas',
        category: 'Gastronomía, Turismo y Hotelería',
        zone: 'La Colonia',
        modality: 'Presencial',
        contract_type: 'Tiempo completo',
        experience_level: '2-3 años',
        salary_min: 260,
        salary_max: 340,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 1,
        is_urgent: 1,
        is_featured: 0,
        hours_ago: 96,
        description:
          'Para nuestro restaurante familiar solicitamos cocinero con experiencia comprobada en platos típicos llaneros, sopas, parrillas, control de porciones e higiene alimentaria.',
        requirements: [
          'Certificado de salud y manipulación de alimentos vigentes.',
          'Mínimo 2 años de experiencia en restaurantes.',
          'Capacidad para trabajar bajo presión los fines de semana.',
        ],
        benefits: [
          'Salario competitivo + porcentaje de servicio.',
          'Transporte nocturno garantizado hasta el Centro de Guanare.',
        ],
        screening_questions: [],
      },
      {
        company_email: 'contacto@conectaportuguesa.com',
        title: 'Desarrollador Web Full-Stack (React / Node.js) - Remoto',
        category: 'Tecnología e Informática',
        zone: 'Remoto (Venezuela)',
        modality: 'Remoto',
        contract_type: 'Por contrato',
        experience_level: '2-3 años',
        salary_min: 600,
        salary_max: 900,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 1,
        is_urgent: 0,
        is_featured: 1,
        hours_ago: 120,
        description:
          'Buscamos desarrollador web para mantener y evolucionar nuestro portal de autogestión de clientes, pasarela de pago móvil y panel administrativo de soporte técnico.',
        requirements: [
          'Experiencia sólida con React, TypeScript y Node.js / Express.',
          'Manejo de bases de datos SQL (PostgreSQL / SQLite).',
          'Buena conexión a internet y disponibilidad para reuniones diarias.',
        ],
        benefits: [
          '100% Remoto desde Guanare o cualquier ciudad de Venezuela.',
          'Horario flexible por objetivos.',
          'Pago quincenal en divisas.',
        ],
        screening_questions: [
          { id: 1, question: 'Comparte el enlace a tu portafolio o GitHub (opcional).', required: false },
        ],
      },
      {
        company_email: 'empresa@empleoshoy.com',
        title: 'Pasante de Recursos Humanos / Administración (UNELLEZ / UPTP)',
        category: 'Educación y Docencia',
        zone: 'Centro de Guanare',
        modality: 'Presencial',
        contract_type: 'Pasantía',
        experience_level: 'Sin experiencia / Junior',
        salary_min: 120,
        salary_max: 150,
        salary_currency: 'USD',
        show_salary: 1,
        vacancies_count: 2,
        is_urgent: 0,
        is_featured: 0,
        hours_ago: 144,
        description:
          'Programa de pasantías remuneradas para estudiantes de últimos semestres de Administración, Contaduría o Relaciones Industriales en Guanare. Apoyo en reclutamiento, expedientes y nómina.',
        requirements: [
          'Estudiante activo con carta de postulación universitaria.',
          'Ganas de aprender y excelente actitud.',
        ],
        benefits: [
          'Ayuda económica mensual.',
          'Posibilidad real de contratación fija al finalizar las pasantías.',
        ],
        screening_questions: [],
      },
    ];

    const insertedJobIds = [];
    for (const j of jobsData) {
      const cid = companyIds[j.company_email];
      const createdIso = new Date(Date.now() - j.hours_ago * 3600000).toISOString();
      const res = await tx.execute(
        `INSERT INTO jobs (
          company_id, title, category, zone, modality, contract_type, experience_level,
          salary_min, salary_max, salary_currency, show_salary, vacancies_count,
          is_urgent, is_featured, description, requirements, benefits, screening_questions,
          status, views_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
        [
          cid,
          j.title,
          j.category,
          j.zone,
          j.modality,
          j.contract_type,
          j.experience_level,
          j.salary_min,
          j.salary_max,
          j.salary_currency,
          j.show_salary,
          j.vacancies_count,
          j.is_urgent,
          j.is_featured,
          j.description,
          JSON.stringify(j.requirements),
          JSON.stringify(j.benefits),
          JSON.stringify(j.screening_questions),
          Math.floor(Math.random() * 140) + 25,
          createdIso,
          createdIso,
        ]
      );
      insertedJobIds.push(res.lastInsertRowid);
    }

    // 5. Sample applications
    const viewedIso = new Date(Date.now() - 24 * 3600000).toISOString();
    await tx.execute(
      `INSERT INTO applications (job_id, candidate_id, status, cover_note, answers, candidate_feedback, viewed_at)
       VALUES (?, ?, 'entrevista', ?, ?, ?, ?)`,
      [
        insertedJobIds[0],
        cand1Id,
        'Cuento con más de 4 años manejando Saint Administrativo en empresas de Guanare.',
        JSON.stringify([
          { question: '¿Cuántos años de experiencia tienes usando el sistema Saint?', answer: '4 años completos.' },
          { question: '¿Vives actualmente en Guanare y tienes disponibilidad inmediata?', answer: 'Sí, vivo en el Centro de Guanare.' },
        ]),
        '¡Hola María Fernanda! Revisamos tu perfil y nos gustaría coordinar una entrevista presencial este martes a las 9:00 AM en nuestra sede.',
        viewedIso,
      ]
    );

    await tx.execute(
      `INSERT INTO applications (job_id, candidate_id, status, cover_note, answers)
       VALUES (?, ?, 'postulado', ?, ?)`,
      [
        insertedJobIds[1],
        cand2Id,
        'Tengo excelente trato con el público y disponibilidad inmediata.',
        JSON.stringify([{ question: '¿Tienes disponibilidad para turnos rotativos?', answer: 'Sí, sin inconvenientes.' }]),
      ]
    );

    await tx.execute(
      `INSERT INTO applications (job_id, candidate_id, status, cover_note, answers)
       VALUES (?, ?, 'cv_visto', ?, ?)`,
      [
        insertedJobIds[2],
        cand3Id,
        'Ingeniero Agrónomo con 5 años en maíz y arroz en Portuguesa.',
        JSON.stringify([
          { question: '¿Posees licencia de conducir de 3ra o superior vigente?', answer: 'Sí, licencia de 4ta vigente.' },
        ]),
      ]
    );

    await tx.execute(
      `INSERT INTO applications (job_id, candidate_id, status, cover_note)
       VALUES (?, ?, 'en_proceso', ?)`,
      [
        insertedJobIds[6],
        cand2Id,
        'Tengo experiencia instalando redes FTTH y configuración de routers en Mesa de Cavacas.',
      ]
    );

    // 6. Saved job & alert
    await tx.execute('INSERT INTO saved_jobs (candidate_id, job_id) VALUES (?, ?)', [
      cand1Id,
      insertedJobIds[11],
    ]);
    await tx.execute(
      'INSERT INTO job_alerts (candidate_id, query, category, zone, modality) VALUES (?, ?, ?, ?, ?)',
      [cand1Id, 'Contable', 'Administración y Contabilidad', 'Centro de Guanare', '']
    );

    // 7. Company reviews
    await tx.execute(
      `INSERT INTO company_reviews (company_id, author_id, rating, title, pros, cons, position)
       VALUES (?, ?, 5, 'Excelente ambiente y pagos puntuales', 'Buen equipo humano, ubicación céntrica en Guanare y beneficios de alimentos.', 'Los días de quincena hay bastante movimiento en caja.', 'Analista Administrativo')`,
      [companyIds['empresa@empleoshoy.com'], cand1Id]
    );

    await tx.execute(
      `INSERT INTO company_reviews (company_id, author_id, rating, title, pros, cons, position)
       VALUES (?, ?, 4, 'Empresa sólida para crecer en el agro', 'Capacitación constante y vehículos en buen estado para campo.', 'Jornadas exigentes en temporada de cosecha.', 'Ingeniero de Campo')`,
      [companyIds['talento@agrollanoportuguesa.com'], cand3Id]
    );

    await tx.execute(
      `INSERT INTO company_reviews (company_id, author_id, rating, title, pros, cons, position)
       VALUES (?, ?, 5, 'Tecnología moderna y buen trato', 'Escuchan al equipo técnico y dan internet subsidiado.', 'Guardias eventuales cuando hay fallas por lluvias.', 'Técnico de Soporte')`,
      [companyIds['contacto@conectaportuguesa.com'], cand2Id]
    );
  });

  await seedInitialMessagesIfEmpty();
  console.log('Base de datos de Empleos Hoy inicializada con datos semilla.');
}

if (require.main === module) {
  const { initSchema } = require('./db');
  initSchema()
    .then(() => seedIfEmpty())
    .catch((err) => {
      console.error('Error al inicializar datos semilla:', err);
      process.exit(1);
    });
}

module.exports = { seedIfEmpty };
