// ============================================================================
// MÓDULO INDEPENDIENTE V3 (investigacion_pro-v3.js):
// 1) SERIES DE INVESTIGACIÓN POR PROTOCOLO (Excel / SPSS — 1 fila por paciente)
//    - Crea múltiples series independientes (ej. "Escoliosis Sagital", "ASC-R",
//      "Cervical ACDF") para nunca mezclar protocolos distintos en el mismo Excel.
//    - 4 Plantillas fijas de columnas (Sagital/Escoliosis, Coronal/ASC-R,
//      Cervical/ACDF y Personalizada) + editor de columnas por serie.
//    - Flujo caso por caso (#1, #2, ..., #N):
//      * Alerta inteligente si falta algún parámetro clave del protocolo activo
//      * "+ Agregar paciente actual" guarda la fila siguiente con sus mediciones
//      * Botón "+ Post-Op" en cada fila para actualizar días/meses después el
//        Post-Op del mismo paciente y recalcular automáticamente todos los Deltas
//      * Opción "Importar desde Bóveda" para traer casos guardados en memoria
//    - Guardado persistente en localStorage ("sp_research_series_v2"), respaldado
//      automáticamente por el Respaldo Masivo (.spvault.json) de quirofano_movil.js
//    - Exportación limpia a CSV (SPSS / R) y Excel (.xls con fila resumen N / Media / DE)
// 2) PLANTILLAS DE CAPTURA HD PARA CONGRESOS Y REDES (16:9 · 9:16 · 4:5 · 1:1)
// ============================================================================

(function() {
    try {
        const STORAGE_KEY = 'sp_research_series_v2';

        const KNOWN_DB_CANDIDATES = [
            'SpinePlanDB', 'SpinePlanMobileDB', 'SpinePlanStudiesDB', 'SpinePlanVaultDB',
            'SpinePlanStorage', 'spineplan_db', 'spineplan_studies', 'SpinePlanLocalDB'
        ];

        // ====================================================================
        // CATÁLOGO MAESTRO DE COLUMNAS Y PLANTILLAS DE PROTOCOLO
        // ====================================================================
        const COLUMN_CATALOG = [
            // Identificación / Demografía
            { id: 'Grupo',              grp: 'meta',    lblEs: 'Grupo / Nota',       lblEn: 'Group / Note',     numeric: false },
            // Sagital Pre-Op
            { id: 'Pre_PI',             grp: 'sag',     lblEs: 'Pre PI (°)',         lblEn: 'Pre PI (°)',       numeric: true, reqKey: 'PI',     stage: 'pre' },
            { id: 'Pre_PT',             grp: 'sag',     lblEs: 'Pre PT (°)',         lblEn: 'Pre PT (°)',       numeric: true, reqKey: 'PT',     stage: 'pre' },
            { id: 'Pre_SS',             grp: 'sag',     lblEs: 'Pre SS (°)',         lblEn: 'Pre SS (°)',       numeric: true, reqKey: 'SS',     stage: 'pre' },
            { id: 'Pre_L1_S1',          grp: 'sag',     lblEs: 'Pre L1-S1 (°)',      lblEn: 'Pre L1-S1 (°)',    numeric: true, reqKey: 'L1-S1',  stage: 'pre' },
            { id: 'Pre_L4_S1',          grp: 'sag',     lblEs: 'Pre L4-S1 (°)',      lblEn: 'Pre L4-S1 (°)',    numeric: true, reqKey: 'L4-S1',  stage: 'pre' },
            { id: 'Pre_L1_PA',          grp: 'sag',     lblEs: 'Pre L1-PA (°)',      lblEn: 'Pre L1-PA (°)',    numeric: true, reqKey: 'L1-PA',  stage: 'pre' },
            { id: 'Pre_T4_PA',          grp: 'sag',     lblEs: 'Pre T4-PA (°)',      lblEn: 'Pre T4-PA (°)',    numeric: true, reqKey: 'T4-PA',  stage: 'pre' },
            { id: 'Pre_Mismatch_T4_L1', grp: 'sag',     lblEs: 'Pre T4-L1 Mis (°)',  lblEn: 'Pre T4-L1 Mis',    numeric: true, stage: 'pre' },
            { id: 'Pre_C2_Tilt',        grp: 'sag',     lblEs: 'Pre C2 Tilt (°)',    lblEn: 'Pre C2 Tilt (°)',  numeric: true, stage: 'pre' },
            { id: 'Pre_GT',             grp: 'sag',     lblEs: 'Pre GT (°)',         lblEn: 'Pre GT (°)',       numeric: true, reqKey: 'GT',     stage: 'pre' },
            { id: 'Pre_SVA',            grp: 'sag',     lblEs: 'Pre SVA (cm)',       lblEn: 'Pre SVA (cm)',     numeric: true, reqKey: 'SVA',    stage: 'pre' },
            { id: 'Pre_Roussouly',      grp: 'sag',     lblEs: 'Pre Roussouly',      lblEn: 'Pre Roussouly',    numeric: false, stage: 'pre' },
            { id: 'Pre_GAP',            grp: 'sag',     lblEs: 'Pre GAP Score',      lblEn: 'Pre GAP Score',    numeric: true, stage: 'pre' },
            // Sagital Post-Op & Deltas
            { id: 'Post_PI',            grp: 'sag',     lblEs: 'Post PI (°)',        lblEn: 'Post PI (°)',      numeric: true, stage: 'post' },
            { id: 'Post_PT',            grp: 'sag',     lblEs: 'Post PT (°)',        lblEn: 'Post PT (°)',      numeric: true, stage: 'post' },
            { id: 'Post_SS',            grp: 'sag',     lblEs: 'Post SS (°)',        lblEn: 'Post SS (°)',      numeric: true, stage: 'post' },
            { id: 'Post_L1_S1',         grp: 'sag',     lblEs: 'Post L1-S1 (°)',     lblEn: 'Post L1-S1 (°)',   numeric: true, stage: 'post' },
            { id: 'Post_L4_S1',         grp: 'sag',     lblEs: 'Post L4-S1 (°)',     lblEn: 'Post L4-S1 (°)',   numeric: true, stage: 'post' },
            { id: 'Post_L1_PA',         grp: 'sag',     lblEs: 'Post L1-PA (°)',     lblEn: 'Post L1-PA (°)',   numeric: true, stage: 'post' },
            { id: 'Post_T4_PA',         grp: 'sag',     lblEs: 'Post T4-PA (°)',     lblEn: 'Post T4-PA (°)',   numeric: true, stage: 'post' },
            { id: 'Post_Mismatch_T4_L1',grp: 'sag',     lblEs: 'Post T4-L1 Mis (°)', lblEn: 'Post T4-L1 Mis',   numeric: true, stage: 'post' },
            { id: 'Post_GT',            grp: 'sag',     lblEs: 'Post GT (°)',        lblEn: 'Post GT (°)',      numeric: true, stage: 'post' },
            { id: 'Post_SVA',           grp: 'sag',     lblEs: 'Post SVA (cm)',      lblEn: 'Post SVA (cm)',    numeric: true, stage: 'post' },
            { id: 'Post_GAP',           grp: 'sag',     lblEs: 'Post GAP Score',     lblEn: 'Post GAP Score',   numeric: true, stage: 'post' },
            { id: 'Delta_L1_S1',        grp: 'sag',     lblEs: 'Δ L1-S1 (°)',        lblEn: 'Δ L1-S1 (°)',      numeric: true },
            { id: 'Delta_L4_S1',        grp: 'sag',     lblEs: 'Δ L4-S1 (°)',        lblEn: 'Δ L4-S1 (°)',      numeric: true },
            { id: 'Delta_T4_PA',        grp: 'sag',     lblEs: 'Δ T4-PA (°)',        lblEn: 'Δ T4-PA (°)',      numeric: true },
            { id: 'Delta_SVA',          grp: 'sag',     lblEs: 'Δ SVA (cm)',         lblEn: 'Δ SVA (cm)',       numeric: true },
            { id: 'Delta_GAP',          grp: 'sag',     lblEs: 'Δ GAP',              lblEn: 'Δ GAP',            numeric: true },
            // Coronal / Bending / Rotación Axial
            { id: 'Pre_Cobb_Coronal',   grp: 'cor',     lblEs: 'Pre Cobb Cor (°)',   lblEn: 'Pre Cor Cobb (°)', numeric: true, reqKey: 'Cobb Coronal', stage: 'pre' },
            { id: 'Pre_Plomada_Cor',    grp: 'cor',     lblEs: 'Pre Plomada Cor',    lblEn: 'Pre Cor Plumb',    numeric: true, reqKey: 'Plomada C7/T7-S1', stage: 'pre' },
            { id: 'Pre_AVT_T_cm',       grp: 'cor',     lblEs: 'Pre AVT-T (cm)',     lblEn: 'Pre AVT-T (cm)',   numeric: true, reqKey: 'AVT Torácica',     stage: 'pre' },
            { id: 'Pre_AVT_L_cm',       grp: 'cor',     lblEs: 'Pre AVT-L (cm)',     lblEn: 'Pre AVT-L (cm)',   numeric: true, stage: 'pre' },
            { id: 'Pre_Long_T1_T12_cm', grp: 'cor',     lblEs: 'Pre T1–T12 (cm)',    lblEn: 'Pre T1–T12 (cm)',  numeric: true, stage: 'pre' },
            { id: 'Pre_Long_T1_L5_cm',  grp: 'cor',     lblEs: 'Pre T1–L5 (cm)',     lblEn: 'Pre T1–L5 (cm)',   numeric: true, stage: 'pre' },
            { id: 'Pre_T1_Tilt',        grp: 'cor',     lblEs: 'Pre T1 Tilt (°)',    lblEn: 'Pre T1 Tilt (°)',  numeric: true, stage: 'pre' },
            { id: 'Pre_Hombros_CA',     grp: 'cor',     lblEs: 'Pre Hombros (°)',    lblEn: 'Pre Shoulders (°)',numeric: true, stage: 'pre' },
            { id: 'Pre_Oblic_Pelvica',  grp: 'cor',     lblEs: 'Pre Oblic. Pelv (°)',lblEn: 'Pre Pelvic Obl (°)',numeric: true, stage: 'pre' },
            { id: 'Bending_MT_Pie',     grp: 'cor',     lblEs: 'Bend MT Pie (°)',    lblEn: 'Bend MT Stand (°)',numeric: true },
            { id: 'Bending_MT_Bend',    grp: 'cor',     lblEs: 'Bend MT Incl (°)',   lblEn: 'Bend MT Bend (°)', numeric: true },
            { id: 'Flexibilidad_MT_Pct',grp: 'cor',     lblEs: 'Flexib. MT (%)',     lblEn: 'MT Flexib. (%)',   numeric: true },
            { id: 'Pre_Rot_Apice_Niv',  grp: 'cor',     lblEs: 'Pre Ápice Rot',      lblEn: 'Pre Rot Apex',     numeric: false, stage: 'pre' },
            { id: 'Pre_Rot_Apice_Deg',  grp: 'cor',     lblEs: 'Pre Rot (°)',        lblEn: 'Pre Rot (°)',      numeric: true, reqKey: 'Rotación Axial', stage: 'pre' },
            { id: 'Pre_Rot_NashMoe',    grp: 'cor',     lblEs: 'Pre Nash-Moe',       lblEn: 'Pre Nash-Moe',     numeric: false, stage: 'pre' },
            { id: 'Post_Cobb_Coronal',  grp: 'cor',     lblEs: 'Post Cobb Cor (°)',  lblEn: 'Post Cor Cobb (°)',numeric: true, stage: 'post' },
            { id: 'Post_Plomada_Cor',   grp: 'cor',     lblEs: 'Post Plomada Cor',   lblEn: 'Post Cor Plumb',   numeric: true, stage: 'post' },
            { id: 'Post_AVT_T_cm',      grp: 'cor',     lblEs: 'Post AVT-T (cm)',    lblEn: 'Post AVT-T (cm)',  numeric: true, stage: 'post' },
            { id: 'Post_AVT_L_cm',      grp: 'cor',     lblEs: 'Post AVT-L (cm)',    lblEn: 'Post AVT-L (cm)',  numeric: true, stage: 'post' },
            { id: 'Post_Long_T1_T12_cm',grp: 'cor',     lblEs: 'Post T1–T12 (cm)',   lblEn: 'Post T1–T12 (cm)', numeric: true, stage: 'post' },
            { id: 'Post_Long_T1_L5_cm', grp: 'cor',     lblEs: 'Post T1–L5 (cm)',    lblEn: 'Post T1–L5 (cm)',  numeric: true, stage: 'post' },
            { id: 'Post_Rot_Apice_Deg', grp: 'cor',     lblEs: 'Post Rot (°)',       lblEn: 'Post Rot (°)',     numeric: true, stage: 'post' },
            { id: 'Delta_Cobb_Coronal', grp: 'cor',     lblEs: 'Δ Cobb Cor (°)',     lblEn: 'Δ Cor Cobb (°)',   numeric: true },
            { id: 'Delta_AVT_T_cm',     grp: 'cor',     lblEs: 'Δ AVT-T (cm)',       lblEn: 'Δ AVT-T (cm)',     numeric: true },
            { id: 'Delta_T1_T12_cm',    grp: 'cor',     lblEs: 'Δ T1–T12 (cm)',      lblEn: 'Δ T1–T12 (cm)',    numeric: true },
            { id: 'Delta_T1_L5_cm',     grp: 'cor',     lblEs: 'Δ T1–L5 (cm)',       lblEn: 'Δ T1–L5 (cm)',     numeric: true },
            { id: 'Delta_Rot_Deg',      grp: 'cor',     lblEs: 'Δ Desrotación (°)',  lblEn: 'Δ Derotation (°)', numeric: true },
            // Cervical / ACDF
            { id: 'Pre_C2_C7',          grp: 'cerv',    lblEs: 'Pre C2-C7 CL (°)',   lblEn: 'Pre C2-C7 CL (°)', numeric: true, reqKey: 'C2-C7 (CL)', stage: 'pre' },
            { id: 'Pre_cSVA',           grp: 'cerv',    lblEs: 'Pre cSVA (cm)',      lblEn: 'Pre cSVA (cm)',    numeric: true, reqKey: 'cSVA',       stage: 'pre' },
            { id: 'Pre_T1_Slope',       grp: 'cerv',    lblEs: 'Pre T1 Slope (°)',   lblEn: 'Pre T1 Slope (°)', numeric: true, reqKey: 'T1 Slope',   stage: 'pre' },
            { id: 'Pre_Mismatch_T1S_CL',grp: 'cerv',    lblEs: 'Pre T1S-CL (°)',     lblEn: 'Pre T1S-CL (°)',   numeric: true, stage: 'pre' },
            { id: 'Pre_C0_C2',          grp: 'cerv',    lblEs: 'Pre C0-C2 (°)',      lblEn: 'Pre C0-C2 (°)',    numeric: true, stage: 'pre' },
            { id: 'Post_C2_C7',         grp: 'cerv',    lblEs: 'Post C2-C7 CL (°)',  lblEn: 'Post C2-C7 CL (°)',numeric: true, stage: 'post' },
            { id: 'Post_cSVA',          grp: 'cerv',    lblEs: 'Post cSVA (cm)',     lblEn: 'Post cSVA (cm)',   numeric: true, stage: 'post' },
            { id: 'Post_T1_Slope',      grp: 'cerv',    lblEs: 'Post T1 Slope (°)',  lblEn: 'Post T1 Slope (°)',numeric: true, stage: 'post' },
            { id: 'Post_Mismatch_T1S_CL',grp:'cerv',    lblEs: 'Post T1S-CL (°)',    lblEn: 'Post T1S-CL (°)',  numeric: true, stage: 'post' },
            { id: 'Delta_C2_C7',        grp: 'cerv',    lblEs: 'Δ C2-C7 (°)',        lblEn: 'Δ C2-C7 (°)',      numeric: true },
            // Técnica Quirúrgica / Implantes
            { id: 'Osteotomias_N',      grp: 'surg',    lblEs: 'Osteotomías (N)',    lblEn: 'Osteotomies (N)',  numeric: true },
            { id: 'Osteotomias_Deg',    grp: 'surg',    lblEs: 'Osteotomías (°)',    lblEn: 'Osteotomies (°)',  numeric: true },
            { id: 'Tornillos_Post',     grp: 'surg',    lblEs: 'Tornillos Post.',    lblEn: 'Post. Screws',     numeric: true },
            { id: 'ASCR_Niveles',       grp: 'surg',    lblEs: 'ASC-R Niveles',      lblEn: 'ASC-R Levels',     numeric: true },
            { id: 'ASCR_Tornillos',     grp: 'surg',    lblEs: 'ASC-R Tornillos',    lblEn: 'ASC-R Screws',     numeric: true },
            { id: 'Cajas_N',            grp: 'surg',    lblEs: 'Cajas (N)',          lblEn: 'Cages (N)',        numeric: true },
            { id: 'Cajas_Detalle',      grp: 'surg',    lblEs: 'Cajas Detalle',      lblEn: 'Cages Detail',     numeric: false },
            { id: 'Placa_ACDF_Niv',     grp: 'surg',    lblEs: 'Placa ACDF (Niv)',   lblEn: 'ACDF Plate (Lvl)', numeric: true }
        ];

        const PROTOCOL_TEMPLATES = {
            sagital: {
                nameEs: 'Sagital / Escoliosis',
                nameEn: 'Sagittal / Scoliosis',
                defTitleEs: 'Escoliosis • Plano Sagital',
                defTitleEn: 'Scoliosis • Sagittal Plane',
                cols: [
                    'Grupo',
                    'Pre_PI','Pre_PT','Pre_SS','Pre_L1_S1','Pre_L4_S1','Pre_L1_PA','Pre_T4_PA',
                    'Pre_Mismatch_T4_L1','Pre_C2_Tilt','Pre_GT','Pre_SVA','Pre_Roussouly','Pre_GAP',
                    'Post_PI','Post_PT','Post_SS','Post_L1_S1','Post_L4_S1','Post_L1_PA','Post_T4_PA',
                    'Post_Mismatch_T4_L1','Post_GT','Post_SVA','Post_GAP',
                    'Delta_L1_S1','Delta_L4_S1','Delta_T4_PA','Delta_SVA','Delta_GAP',
                    'Osteotomias_N','Osteotomias_Deg','Tornillos_Post','Cajas_N'
                ],
                requiredPre: ['Pre_PI','Pre_L1_S1','Pre_L4_S1','Pre_L1_PA','Pre_T4_PA']
            },
            coronal: {
                nameEs: 'Coronal / ASC-R / Rotación',
                nameEn: 'Coronal / ASC-R / Rotation',
                defTitleEs: 'Escoliosis • Plano Coronal / ASC-R',
                defTitleEn: 'Scoliosis • Coronal / ASC-R',
                cols: [
                    'Grupo',
                    'Pre_Cobb_Coronal','Pre_Plomada_Cor','Pre_AVT_T_cm','Pre_AVT_L_cm','Pre_Long_T1_T12_cm','Pre_Long_T1_L5_cm',
                    'Pre_T1_Tilt','Pre_Hombros_CA','Pre_Oblic_Pelvica',
                    'Bending_MT_Pie','Bending_MT_Bend','Flexibilidad_MT_Pct',
                    'Pre_Rot_Apice_Niv','Pre_Rot_Apice_Deg','Pre_Rot_NashMoe',
                    'Post_Cobb_Coronal','Post_Plomada_Cor','Post_AVT_T_cm','Post_AVT_L_cm','Post_Long_T1_T12_cm','Post_Long_T1_L5_cm','Post_Rot_Apice_Deg',
                    'Delta_Cobb_Coronal','Delta_AVT_T_cm','Delta_T1_T12_cm','Delta_T1_L5_cm','Delta_Rot_Deg',
                    'ASCR_Niveles','ASCR_Tornillos','Tornillos_Post'
                ],
                requiredPre: ['Pre_Cobb_Coronal','Pre_Plomada_Cor','Pre_Rot_Apice_Deg']
            },
            cervical: {
                nameEs: 'Cervical / ACDF',
                nameEn: 'Cervical / ACDF',
                defTitleEs: 'Columna Cervical • ACDF',
                defTitleEn: 'Cervical Spine • ACDF',
                cols: [
                    'Grupo',
                    'Pre_C2_C7','Pre_cSVA','Pre_C2_Tilt','Pre_T1_Slope','Pre_Mismatch_T1S_CL','Pre_C0_C2',
                    'Post_C2_C7','Post_cSVA','Post_T1_Slope','Post_Mismatch_T1S_CL',
                    'Delta_C2_C7',
                    'Cajas_N','Cajas_Detalle','Placa_ACDF_Niv'
                ],
                requiredPre: ['Pre_C2_C7','Pre_cSVA','Pre_T1_Slope']
            },
            completa: {
                nameEs: 'Completa / Personalizada',
                nameEn: 'Full / Custom',
                defTitleEs: 'Estudio Personalizado',
                defTitleEn: 'Custom Research Study',
                cols: COLUMN_CATALOG.map(c => c.id),
                requiredPre: []
            }
        };

        const FORMAT_SPECS = {
            '16:9': { w: 1920, h: 1080, labelEs: '16:9 Ponencia', labelEn: '16:9 Slide' },
            '9:16': { w: 1080, h: 1920, labelEs: '9:16 Reels/TikTok', labelEn: '9:16 Vertical' },
            '4:5':  { w: 1080, h: 1350, labelEs: '4:5 Post IG', labelEn: '4:5 IG Post' },
            '1:1':  { w: 1080, h: 1080, labelEs: '1:1 Cuadrado', labelEn: '1:1 Square' }
        };

        const I18N_INV = {
            es: {
                btnTop: '📊 Series / HD',
                btnTopTip: 'Series de Investigación por Protocolo (Excel/SPSS) y Capturas HD (16:9 / 9:16)',
                btnSaveModal: '📊 Series Excel/SPSS y Capturas HD (16:9 • 9:16)',
                modalTitle: '📊 Series de Investigación (Excel / SPSS) y Capturas HD',
                modalSub: 'Crea una serie independiente por cada trabajo con parámetros fijos y agrega pacientes uno por uno',
                tabExcel: '📗 Series Excel / SPSS',
                tabMedia: '🎬 Capturas HD (16:9 • 9:16 • 4:5)',
                seriesLbl: 'Serie activa:',
                btnNewSeries: '+ Nueva Serie',
                btnCols: '⚙️ Columnas',
                btnDelSeries: '🗑️',
                btnImportVault: '📥 Importar de Bóveda',
                curBannerTitle: 'Paciente actual en pantalla:',
                notePh: 'Grupo / nota opcional (Ej. Lenke 1A)',
                btnAddCase: '➕ Agregar como',
                btnUpdatePost: '🔄 Actualizar fila con pantalla',
                noScreenData: 'Mide una radiografía en el visor para poder agregarla a esta serie.',
                missingWarn: 'Faltan por medir en este protocolo:',
                readyAll: '✅ Todos los parámetros clave de este protocolo están medidos.',
                anonSeriesLbl: 'Anonimizar (Caso_001...)',
                sepLbl: 'CSV:',
                btnCsv: '⬇️ Descargar CSV (SPSS / R)',
                btnXls: '📗 Descargar Excel (.xls)',
                emptySeries: 'Esta serie aún tiene 0 pacientes. Mide tu primer caso en el visor y pulsa "➕ Agregar".',
                casesWord: 'paciente(s)',
                newSeriesTitle: 'Nueva Serie de Investigación',
                newSeriesNamePh: 'Nombre del trabajo (Ej. Escoliosis Plano Sagital 2026)',
                newSeriesTplLbl: 'Plantilla de columnas (protocolo fijo):',
                btnCreateOk: '✅ Crear Serie',
                btnCancel: 'Cancelar',
                colsEditorTitle: 'Columnas fijas de esta serie (todos los pacientes tendrán las mismas):',
                btnColsDone: '✅ Guardar columnas',
                toastAdded: '✅ Paciente agregado a la serie como',
                toastUpdated: '✅ Fila actualizada con las mediciones de pantalla:',
                toastImported: '📥 Casos importados desde la memoria local:',
                confirmDelSeries: '¿Eliminar esta serie de investigación y sus filas registradas? (No borra tus radiografías de la bóveda).',
                // Capturas HD
                fmtLbl: 'Formato:',
                modeSingle: 'Vista Actual',
                modeCompare: 'Pre-Op vs Post-Op',
                anonCapLbl: 'Anonimizar (sin nombre)',
                metricsBarLbl: 'Mostrar barra de ángulos clave',
                surgeonSigLbl: 'Firma del cirujano',
                titlePh: 'Título opcional (Ej. Escoliosis Idiopática • Corrección Sagital)',
                btnDlPng: '📸 Guardar / Compartir Imagen HD (.png)',
                noImgYet: 'Carga primero una radiografía en el visor para generar la captura HD.',
                dlOk: '✅ Archivo generado correctamente.'
            },
            en: {
                btnTop: '📊 Series / HD',
                btnTopTip: 'Protocol-based Research Series (Excel/SPSS) & HD Captures (16:9 / 9:16)',
                btnSaveModal: '📊 Research Series (Excel/SPSS) & HD Captures',
                modalTitle: '📊 Research Series (Excel / SPSS) & HD Captures',
                modalSub: 'Create an independent fixed-column series per study and append patients one by one',
                tabExcel: '📗 Excel / SPSS Series',
                tabMedia: '🎬 HD Captures (16:9 • 9:16 • 4:5)',
                seriesLbl: 'Active series:',
                btnNewSeries: '+ New Series',
                btnCols: '⚙️ Columns',
                btnDelSeries: '🗑️',
                btnImportVault: '📥 Import from Vault',
                curBannerTitle: 'Current patient on screen:',
                notePh: 'Optional group / note (e.g., Lenke 1A)',
                btnAddCase: '➕ Add as',
                btnUpdatePost: '🔄 Update row from screen',
                noScreenData: 'Measure an X-Ray in the viewer to add it to this series.',
                missingWarn: 'Missing protocol parameters:',
                readyAll: '✅ All core protocol parameters are measured.',
                anonSeriesLbl: 'Anonymize (Case_001...)',
                sepLbl: 'CSV:',
                btnCsv: '⬇️ Download CSV (SPSS / R)',
                btnXls: '📗 Download Excel (.xls)',
                emptySeries: 'This series has 0 patients yet. Measure a case on screen and click "➕ Add".',
                casesWord: 'patient(s)',
                newSeriesTitle: 'New Research Series',
                newSeriesNamePh: 'Study name (e.g., Adolescent Scoliosis Sagittal 2026)',
                newSeriesTplLbl: 'Column template (fixed protocol):',
                btnCreateOk: '✅ Create Series',
                btnCancel: 'Cancel',
                colsEditorTitle: 'Fixed columns for this series (uniform across every patient):',
                btnColsDone: '✅ Save columns',
                toastAdded: '✅ Patient added to series as',
                toastUpdated: '✅ Row updated with current screen measurements:',
                toastImported: '📥 Studies imported from local vault:',
                confirmDelSeries: 'Delete this research series and its recorded rows? (Does not delete your saved X-Rays).',
                fmtLbl: 'Aspect Ratio:',
                modeSingle: 'Current View',
                modeCompare: 'Pre-Op vs Post-Op',
                anonCapLbl: 'Anonymize (hide name)',
                metricsBarLbl: 'Show key angles bar',
                surgeonSigLbl: 'Surgeon signature',
                titlePh: 'Optional slide title (e.g., Adolescent Idiopathic Scoliosis)',
                btnDlPng: '📸 Save / Share HD Image (.png)',
                noImgYet: 'Load an X-Ray in the viewer first to build the HD capture.',
                dlOk: '✅ File generated successfully.'
            }
        };

        const state = {
            activeTab: 'excel',
            seriesList: [],
            activeSeriesId: null,
            showNewSeriesForm: false,
            showColsEditor: false,
            anonymizeSeries: true,
            csvSep: ',',
            noteInput: '',
            capFormat: '16:9',
            capMode: 'auto',
            capAnon: true,
            capMetrics: true,
            capSurgeon: true,
            capTitle: ''
        };

        function getLang() {
            try {
                if (typeof currentLang === 'string') return currentLang.toLowerCase().startsWith('es') ? 'es' : 'en';
                if (window.__spLang === 'es' || window.__spLang === 'en') return window.__spLang;
            } catch (e) {}
            return 'en';
        }

        function L() { return I18N_INV[getLang()]; }

        function esc(s) {
            return String(s ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function isMobile() {
            return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        }

        function parseNum(v) {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v === 'number') return isFinite(v) ? v : null;
            const m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/);
            return m ? parseFloat(m[0]) : null;
        }

        function round1(v) {
            return (v === null || v === undefined || !isFinite(v)) ? '' : Math.round(v * 10) / 10;
        }

        function colMeta(colId) {
            return COLUMN_CATALOG.find(c => c.id === colId) || { id: colId, lblEs: colId, lblEn: colId, numeric: false };
        }

        // ====================================================================
        // 1. PERSISTENCIA DE SERIES (RESPALDADA AUTOMÁTICAMENTE EN .spvault.json)
        // ====================================================================
        function loadSeriesFromStorage() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const arr = JSON.parse(raw);
                    if (Array.isArray(arr) && arr.length > 0) {
                        state.seriesList = arr;
                        if (!state.activeSeriesId || !arr.some(s => s.id === state.activeSeriesId)) {
                            state.activeSeriesId = arr[0].id;
                        }
                        return;
                    }
                }
            } catch (e) {}

            // Crear una serie inicial lista para usar si aún no hay ninguna
            const isEs = getLang() === 'es';
            const defTpl = PROTOCOL_TEMPLATES.sagital;
            const starter = {
                id: 'ser_' + Date.now(),
                name: isEs ? defTpl.defTitleEs : defTpl.defTitleEn,
                template: 'sagital',
                columns: defTpl.cols.slice(),
                requiredPre: defTpl.requiredPre.slice(),
                createdAt: new Date().toISOString().slice(0, 10),
                cases: []
            };
            state.seriesList = [starter];
            state.activeSeriesId = starter.id;
            saveSeriesToStorage();
        }

        function saveSeriesToStorage() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(state.seriesList));
            } catch (e) {
                console.warn('Error saving research series:', e);
            }
        }

        function getActiveSeries() {
            if (!state.seriesList.length) loadSeriesFromStorage();
            return state.seriesList.find(s => s.id === state.activeSeriesId) || state.seriesList[0];
        }

        // ====================================================================
        // 2. EXTRACCIÓN COMPLETA DE PARÁMETROS DESDE PANTALLA O BÓVEDA
        // ====================================================================
        function computeRoussoulyAndGapSimple(res, ageVal) {
            if (!res) return { roussouly: '', gap: '' };
            const pi = parseNum(res['PI']);
            const ss = parseNum(res['SS']);
            const ll = parseNum(res['L1-S1']);
            const l4s1 = parseNum(res['L4-S1']);
            const gt = parseNum(res['GT']);

            let roussouly = '';
            if (pi !== null) {
                if (pi < 45) roussouly = (ss !== null && ss >= 35) ? 'Tipo_3_Antevertido' : 'Tipo_1_o_2';
                else if (pi <= 60) roussouly = 'Tipo_3';
                else roussouly = 'Tipo_4';
            }

            let gap = '';
            if (pi !== null && ss !== null && ll !== null && l4s1 !== null && gt !== null) {
                const rpv = ss - (pi * 0.59 + 9);
                const rpvPts = rpv < -15 ? 3 : (rpv < -7 ? 2 : (rpv <= 5 ? 0 : 1));
                const rll = ll - (pi * 0.62 + 29);
                const rllPts = rll < -25 ? 3 : (rll < -14 ? 2 : (rll <= 11 ? 0 : 3));
                const ldi = ll !== 0 ? (l4s1 / ll) * 100 : 0;
                const ldiPts = ldi < 40 ? 2 : (ldi < 50 ? 1 : (ldi <= 80 ? 0 : 3));
                const rsa = gt - (pi * 0.48 - 15);
                const rsaPts = rsa > 18 ? 3 : (rsa > 10 ? 1 : (rsa >= -7 ? 0 : 1));
                const ageN = parseInt(String(ageVal || '').replace(/\D/g, ''), 10);
                const agePts = (isFinite(ageN) && ageN >= 60) ? 1 : 0;
                gap = rpvPts + rllPts + ldiPts + rsaPts + agePts;
            }
            return { roussouly, gap };
        }

        function computeCobb4(pts) {
            if (!Array.isArray(pts) || pts.length < 4) return null;
            const a1 = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
            const a2 = Math.atan2(pts[3].y - pts[2].y, pts[3].x - pts[2].x);
            let deg = Math.abs(((a1 - a2) * 180) / Math.PI);
            while (deg > 180) deg -= 180;
            if (deg > 90) deg = 180 - deg;
            return Math.round(deg * 10) / 10;
        }

        function computeHorizDeg(pts) {
            if (!Array.isArray(pts) || pts.length < 2) return null;
            const dx = Math.abs(pts[1].x - pts[0].x);
            const dy = Math.abs(pts[1].y - pts[0].y);
            if (Math.hypot(dx, dy) < 2) return null;
            return round1((Math.atan2(dy, dx) * 180) / Math.PI);
        }

        function computeAxialFromItem(m) {
            if (!m || !Array.isArray(m.points) || m.points.length < 3) return null;
            const pL = m.points[0].x <= m.points[1].x ? m.points[0] : m.points[1];
            const pR = m.points[0].x <= m.points[1].x ? m.points[1] : m.points[0];
            const pP = m.points[2];
            const W = Math.hypot(pR.x - pL.x, pR.y - pL.y);
            if (W < 2) return null;
            const d = (pP.x - pL.x) * ((pR.x - pL.x) / W) + (pP.y - pL.y) * ((pR.y - pL.y) / W);
            const rL = Math.max(0.02, Math.min(0.98, d / W));
            const orig = (m.originSide === 'left' || m.originSide === 'right') ? m.originSide : (rL <= 0.5 ? 'left' : 'right');
            const rEff = orig === 'left' ? rL : (1 - rL);
            const degAbs = Math.round(Math.min(55, Math.max(0, (Math.asin(Math.min(0.96, Math.max(0, rEff - 0.17) / 0.61)) * 180) / Math.PI)));
            let g = '0';
            if (rEff > 0.54) g = 'IV';
            else if (rEff > 0.44) g = 'III';
            else if (rEff > 0.30) g = 'II';
            else if (rEff > 0.205) g = 'I';
            return { level: m.level || '', degAbs, grade: g };
        }

        function extractStageFlat(stageObj, ageVal) {
            const res = (stageObj && typeof stageObj.results === 'object' && stageObj.results) ? stageObj.results : {};
            const meas = (stageObj && Array.isArray(stageObj.measurements)) ? stageObj.measurements : [];
            const cmPerPx = (stageObj && stageObj.cmPerPx > 0) ? stageObj.cmPerPx : null;

            const pi = parseNum(res['PI']);
            const pt = parseNum(res['PT']);
            const ss = parseNum(res['SS']);
            const ll = parseNum(res['L1-S1']);
            const l4s1 = parseNum(res['L4-S1']);
            const l1pa = parseNum(res['L1-PA']);
            const t4pa = parseNum(res['T4-PA']);
            const mis = (t4pa !== null && l1pa !== null) ? round1(t4pa - l1pa) : '';
            const c2t = parseNum(res['C2 Tilt']);
            const gt = parseNum(res['GT']);
            const sva = parseNum(res['SVA']);
            const csva = parseNum(res['cSVA']);
            let c2c7 = parseNum(res['C2-C7']);

            let cobbCor = null;
            let plumbCor = null;
            let avtT = null;
            let avtL = null;
            let lenT1T12 = null;
            let lenT1L5 = null;
            let t1Tilt = null;
            let shCA = null;
            let pelObl = null;
            let apexRot = null;
            let t1Slope = null;
            let c0c2 = null;
            let ostCount = 0;
            let ostDegTotal = 0;
            let postScrews = 0;
            let ascrLevels = 0;
            let ascrScrews = 0;
            const cagesDesc = [];
            let acdfPlateLvls = 0;

            meas.forEach(m => {
                if (!m) return;
                if ((m.type === 'cobb_coronal' || m.type === 'cor_cobb_ap') && Array.isArray(m.points) && m.points.length === 4) {
                    const d = computeCobb4(m.points);
                    if (d !== null && (cobbCor === null || d > cobbCor)) cobbCor = d;
                }
                if (m.type === 'cor_plumb' && Array.isArray(m.points) && m.points.length >= 2) {
                    const dx = Math.abs(m.points[0].x - m.points[1].x);
                    plumbCor = cmPerPx ? round1(dx * cmPerPx) : Math.round(dx);
                }
                if (m.type === 'cor_avt_t' && Array.isArray(m.points) && m.points.length >= 2) {
                    const dx = Math.abs(m.points[0].x - m.points[1].x);
                    avtT = cmPerPx ? round1(dx * cmPerPx) : Math.round(dx);
                }
                if (m.type === 'cor_avt_l' && Array.isArray(m.points) && m.points.length >= 2) {
                    const dx = Math.abs(m.points[0].x - m.points[1].x);
                    avtL = cmPerPx ? round1(dx * cmPerPx) : Math.round(dx);
                }
                if (m.type === 'cor_len_t1t12' && Array.isArray(m.points) && m.points.length >= 2) {
                    const dy = Math.abs(m.points[1].y - m.points[0].y);
                    lenT1T12 = cmPerPx ? round1(dy * cmPerPx) : Math.round(dy);
                }
                if (m.type === 'cor_len_t1l5' && Array.isArray(m.points) && m.points.length >= 2) {
                    const dy = Math.abs(m.points[1].y - m.points[0].y);
                    lenT1L5 = cmPerPx ? round1(dy * cmPerPx) : Math.round(dy);
                }
                if (m.type === 'cor_t1') t1Tilt = computeHorizDeg(m.points);
                if (m.type === 'cor_shoulder') shCA = computeHorizDeg(m.points);
                if (m.type === 'cor_pelvic' || m.type === 'cor_femoral') {
                    const d = computeHorizDeg(m.points);
                    if (d !== null) pelObl = d;
                }
                if (m.type === 'axial_rot') {
                    const r = computeAxialFromItem(m);
                    if (r && (!apexRot || r.degAbs > apexRot.degAbs)) apexRot = r;
                }
                if (m.type === 'cerv_t1s') t1Slope = computeHorizDeg(m.points);
                if (m.type === 'cerv_cl' && c2c7 === null && Array.isArray(m.points) && m.points.length === 4) {
                    c2c7 = computeCobb4(m.points);
                }
                if (m.type === 'cerv_c0c2' && Array.isArray(m.points) && m.points.length === 4) {
                    c0c2 = computeCobb4(m.points);
                }
                if (m.type === 'osteotomy' && Array.isArray(m.points) && m.points.length === 3) {
                    ostCount++;
                    if (typeof m.angle === 'number') ostDegTotal += Math.round(m.angle);
                    else if (typeof computeOsteotomyGeometry === 'function') {
                        try { const g = computeOsteotomyGeometry(m, true); if (g && g.deg) ostDegTotal += Math.round(g.deg); } catch (e) {}
                    }
                }
                if (m.type === 'rod' && Array.isArray(m.points) && m.points.length >= 2) {
                    if (m.subType === 'vbt_ap' || m.subType === 'vbt_lat') {
                        ascrLevels += m.points.length;
                        for (let i = 0; i < m.points.length; i++) {
                            const p = (m.screwProps && m.screwProps[i]) ? m.screwProps[i] : null;
                            ascrScrews += (p && (p.count === 1 || p.count === 2)) ? p.count : (m.vbtDefaultCount || 2);
                        }
                    } else {
                        postScrews += m.points.length;
                    }
                }
                if (m.type === 'cage') {
                    cagesDesc.push(`${m.approach || 'Cage'}_${m.level || ''}_${m.angleDeg || 0}deg`);
                }
                if (m.type === 'cerv_plate') {
                    acdfPlateLvls += (Number(m.levels) || 1);
                }
            });

            const c2c7Abs = c2c7 !== null ? Math.abs(c2c7) : null;
            const t1sClMis = (t1Slope !== null && t1Slope !== '' && c2c7Abs !== null) ? round1(Number(t1Slope) - c2c7Abs) : '';
            const { roussouly, gap } = computeRoussoulyAndGapSimple(res, ageVal);

            return {
                pi: round1(pi), pt: round1(pt), ss: round1(ss),
                ll: round1(ll), l4s1: round1(l4s1), l1pa: round1(l1pa), t4pa: round1(t4pa),
                mis, c2t: round1(c2t), gt: round1(gt), sva: round1(sva), csva: round1(csva),
                c2c7: round1(c2c7Abs), t1Slope: t1Slope ?? '', t1sClMis, c0c2: c0c2 ?? '',
                roussouly, gap,
                cobbCor: cobbCor ?? '', plumbCor: plumbCor ?? '', avtT: avtT ?? '', avtL: avtL ?? '', lenT1T12: lenT1T12 ?? '', lenT1L5: lenT1L5 ?? '',
                t1Tilt: t1Tilt ?? '', shCA: shCA ?? '', pelObl: pelObl ?? '',
                rotLvl: apexRot ? apexRot.level : '',
                rotDeg: apexRot ? apexRot.degAbs : '',
                rotNM:  apexRot ? apexRot.grade : '',
                ostCount, ostDegTotal, postScrews, ascrLevels, ascrScrews,
                cagesCount: cagesDesc.length,
                cagesDetail: cagesDesc.join('; '),
                acdfPlateLvls,
                hasAnyData: (meas.length > 0 || Object.keys(res).length > 0)
            };
        }

        function recomputeCaseDeltas(vals) {
            const diff = (kPre, kPost) => {
                const a = parseNum(vals[kPre]);
                const b = parseNum(vals[kPost]);
                return (a !== null && b !== null) ? round1(b - a) : '';
            };
            vals.Delta_L1_S1        = diff('Pre_L1_S1', 'Post_L1_S1');
            vals.Delta_L4_S1        = diff('Pre_L4_S1', 'Post_L4_S1');
            vals.Delta_T4_PA        = diff('Pre_T4_PA', 'Post_T4_PA');
            vals.Delta_SVA          = diff('Pre_SVA', 'Post_SVA');
            vals.Delta_GAP          = diff('Pre_GAP', 'Post_GAP');
            vals.Delta_Cobb_Coronal = diff('Pre_Cobb_Coronal', 'Post_Cobb_Coronal');
            vals.Delta_AVT_T_cm     = diff('Pre_AVT_T_cm', 'Post_AVT_T_cm');
            vals.Delta_T1_T12_cm    = diff('Pre_Long_T1_T12_cm', 'Post_Long_T1_T12_cm');
            vals.Delta_T1_L5_cm     = diff('Pre_Long_T1_L5_cm', 'Post_Long_T1_L5_cm');
            vals.Delta_Rot_Deg      = diff('Pre_Rot_Apice_Deg', 'Post_Rot_Apice_Deg');
            vals.Delta_C2_C7        = diff('Pre_C2_C7', 'Post_C2_C7');
            return vals;
        }

        function buildValuesDictFromStages(preObj, postObj, ageVal, includeLiveBending, groupNote) {
            const pre  = extractStageFlat(preObj, ageVal);
            const post = extractStageFlat(postObj, ageVal);

            // Leer flexibilidad en Bending (curva torácica principal MT) si corresponde al caso activo en pantalla
            let bStand = '', bBend = '', bFlex = '';
            if (includeLiveBending && typeof window.getCoronalProSummary === 'function') {
                const cs = window.getCoronalProSummary();
                if (cs && Array.isArray(cs.bendings)) {
                    const mt = cs.bendings.find(x => x.id === 'mt' && x.standing > 0) ||
                               cs.bendings.find(x => x.standing > 0);
                    if (mt) {
                        bStand = mt.standing ?? '';
                        bBend  = mt.bending ?? '';
                        bFlex  = mt.flexPct !== null ? mt.flexPct : '';
                    }
                }
            }

            const vals = {
                Grupo: groupNote || '',
                Pre_PI: pre.pi, Pre_PT: pre.pt, Pre_SS: pre.ss,
                Pre_L1_S1: pre.ll, Pre_L4_S1: pre.l4s1, Pre_L1_PA: pre.l1pa, Pre_T4_PA: pre.t4pa,
                Pre_Mismatch_T4_L1: pre.mis, Pre_C2_Tilt: pre.c2t, Pre_GT: pre.gt, Pre_SVA: pre.sva,
                Pre_Roussouly: pre.roussouly, Pre_GAP: pre.gap,

                Post_PI: post.pi, Post_PT: post.pt, Post_SS: post.ss,
                Post_L1_S1: post.ll, Post_L4_S1: post.l4s1, Post_L1_PA: post.l1pa, Post_T4_PA: post.t4pa,
                Post_Mismatch_T4_L1: post.mis, Post_GT: post.gt, Post_SVA: post.sva, Post_GAP: post.gap,

                Pre_Cobb_Coronal: pre.cobbCor, Pre_Plomada_Cor: pre.plumbCor,
                Pre_AVT_T_cm: pre.avtT, Pre_AVT_L_cm: pre.avtL,
                Pre_Long_T1_T12_cm: pre.lenT1T12, Pre_Long_T1_L5_cm: pre.lenT1L5,
                Pre_T1_Tilt: pre.t1Tilt, Pre_Hombros_CA: pre.shCA, Pre_Oblic_Pelvica: pre.pelObl,
                Bending_MT_Pie: bStand, Bending_MT_Bend: bBend, Flexibilidad_MT_Pct: bFlex,
                Pre_Rot_Apice_Niv: pre.rotLvl, Pre_Rot_Apice_Deg: pre.rotDeg, Pre_Rot_NashMoe: pre.rotNM,
                Post_Cobb_Coronal: post.cobbCor, Post_Plomada_Cor: post.plumbCor,
                Post_AVT_T_cm: post.avtT, Post_AVT_L_cm: post.avtL,
                Post_Long_T1_T12_cm: post.lenT1T12, Post_Long_T1_L5_cm: post.lenT1L5, Post_Rot_Apice_Deg: post.rotDeg,

                Pre_C2_C7: pre.c2c7, Pre_cSVA: pre.csva, Pre_T1_Slope: pre.t1Slope,
                Pre_Mismatch_T1S_CL: pre.t1sClMis, Pre_C0_C2: pre.c0c2,
                Post_C2_C7: post.c2c7, Post_cSVA: post.csva, Post_T1_Slope: post.t1Slope, Post_Mismatch_T1S_CL: post.t1sClMis,

                Osteotomias_N: pre.ostCount || post.ostCount || 0,
                Osteotomias_Deg: pre.ostDegTotal || post.ostDegTotal || 0,
                Tornillos_Post: post.postScrews || pre.postScrews || 0,
                ASCR_Niveles: post.ascrLevels || pre.ascrLevels || 0,
                ASCR_Tornillos: post.ascrScrews || pre.ascrScrews || 0,
                Cajas_N: post.cagesCount || pre.cagesCount || 0,
                Cajas_Detalle: post.cagesDetail || pre.cagesDetail || '',
                Placa_ACDF_Niv: post.acdfPlateLvls || pre.acdfPlateLvls || 0
            };

            recomputeCaseDeltas(vals);
            return { vals, hasPre: pre.hasAnyData, hasPost: post.hasAnyData, hasAny: pre.hasAnyData || post.hasAnyData };
        }

        function snapshotCurrentScreenCase(groupNote) {
            const curSt = (typeof currentStage === 'string') ? currentStage : 'pre';
            const preS = (curSt === 'pre')
                ? {
                    measurements: (typeof measurements !== 'undefined' ? measurements : []),
                    results: (window.ostSimActive && window._preOstBaseResults)
                        ? window._preOstBaseResults
                        : ((window.cageSimActive && window._preCageBaseResults) ? window._preCageBaseResults : (window.currentResults || {})),
                    cmPerPx: window.cmPerPx || null
                }
                : ((typeof stageData !== 'undefined' && stageData && stageData.pre) || null);

            let postS = (curSt === 'post')
                ? { measurements: (typeof measurements !== 'undefined' ? measurements : []), results: window.currentResults || {}, cmPerPx: window.cmPerPx || null }
                : ((typeof stageData !== 'undefined' && stageData && stageData.post) || null);

            // Si está en Pre con simulación activa (Osteotomía o Caja) y sin Post real, capturar también los ángulos simulados como Post
            const isSimActive = !!((window.ostSimActive && window._preOstBaseResults) || (window.cageSimActive && window._preCageBaseResults));
            if ((!postS || (!postS.measurements?.length && !Object.keys(postS.results || {}).length)) && isSimActive) {
                postS = { measurements: (typeof measurements !== 'undefined' ? measurements : []), results: window.currentResults || {}, cmPerPx: window.cmPerPx || null };
            }

            const pat = window._spPatientCache || {};
            const patName = (pat.name || '').trim();
            const patId   = (pat.id || '').trim();
            const patAge  = (pat.age || '').trim();

            const built = buildValuesDictFromStages(preS, postS, patAge, true, groupNote);
            return {
                patName, patId, patAge,
                dateIso: new Date().toISOString().slice(0, 10),
                ...built
            };
        }

        function checkMissingProtocolCols(series, vals) {
            if (!series) return [];
            const tpl = PROTOCOL_TEMPLATES[series.template];
            const reqList = (series.requiredPre && series.requiredPre.length)
                ? series.requiredPre
                : (tpl ? tpl.requiredPre : []);
            const activeSet = new Set(series.columns || []);
            const missing = [];
            reqList.forEach(colId => {
                if (!activeSet.has(colId)) return;
                const v = vals[colId];
                if (v === '' || v === null || v === undefined) {
                    const cm = colMeta(colId);
                    missing.push(cm.reqKey || (getLang() === 'es' ? cm.lblEs : cm.lblEn));
                }
            });
            return missing;
        }

        function mergeScreenIntoExistingRow(rowObj, snap) {
            // Fusiona valores no vacíos (ideal para cargar Post-Op sobre una fila que ya tenía Pre-Op)
            if (snap.patName && !rowObj.patName) rowObj.patName = snap.patName;
            if (snap.patId && !rowObj.patId) rowObj.patId = snap.patId;
            if (snap.patAge && !rowObj.patAge) rowObj.patAge = snap.patAge;
            if (snap.vals.Grupo) rowObj.values.Grupo = snap.vals.Grupo;

            Object.keys(snap.vals).forEach(k => {
                const v = snap.vals[k];
                if (v !== '' && v !== null && v !== undefined) {
                    // Para conteos numéricos de cirugía, no sobrescribir un >0 existente con 0
                    if (v === 0 && Number(rowObj.values[k]) > 0) return;
                    rowObj.values[k] = v;
                }
            });
            recomputeCaseDeltas(rowObj.values);
            rowObj.updatedAt = new Date().toISOString().slice(0, 10);
        }

        // ====================================================================
        // 3. IMPORTACIÓN OPCIONAL DESDE BÓVEDA (IndexedDB) HACIA LA SERIE ACTIVA
        // ====================================================================
        function openExistingDBReadOnly(name) {
            return new Promise((resolve) => {
                let done = false;
                try {
                    const req = indexedDB.open(name);
                    req.onupgradeneeded = (e) => {
                        if (e.oldVersion === 0) { try { e.target.transaction.abort(); } catch (err) {} }
                    };
                    req.onsuccess = () => {
                        done = true;
                        const db = req.result;
                        if (!db.objectStoreNames.length) { db.close(); resolve(null); }
                        else resolve(db);
                    };
                    req.onerror = () => resolve(null);
                    req.onblocked = () => { if (!done) resolve(null); };
                } catch (e) { resolve(null); }
            });
        }

        async function importVaultStudiesIntoSeries(series) {
            if (!series) return 0;
            const dbNames = new Set(KNOWN_DB_CANDIDATES);
            try {
                if (indexedDB && typeof indexedDB.databases === 'function') {
                    const list = await indexedDB.databases();
                    (list || []).forEach(info => {
                        if (info && info.name && info.name !== 'SpinePlanAutosaveDB') dbNames.add(info.name);
                    });
                }
            } catch (e) {}

            const existingSigs = new Set(series.cases.map(c => c._vaultUid).filter(Boolean));
            let added = 0;

            const tryImportRaw = (rawRec) => {
                if (!rawRec || typeof rawRec !== 'object') return;
                let obj = rawRec;
                if (obj.data && typeof obj.data === 'object' && (obj.data.pre || obj.data.post || obj.data.stageData || obj.data.measurements)) {
                    obj = { ...obj, ...obj.data };
                } else if (obj.study && typeof obj.study === 'object') {
                    obj = { ...obj, ...obj.study };
                }
                const pat = obj.patient || obj.patientData || obj.patientInfo || {};
                const patName = (pat.name || pat.nombre || obj.patientName || obj.name || '').toString().trim();
                const patId   = (pat.id || pat.cedula || pat.hc || obj.patientId || '').toString().trim();
                const patAge  = (pat.age || pat.edad || obj.patientAge || obj.age || '').toString().trim();

                let preObj = null, postObj = null;
                if (obj.stageData && typeof obj.stageData === 'object') {
                    preObj = obj.stageData.pre || null;
                    postObj = obj.stageData.post || null;
                } else if (obj.pre || obj.post) {
                    preObj = obj.pre || null;
                    postObj = obj.post || null;
                } else if (Array.isArray(obj.measurements) || (obj.results && typeof obj.results === 'object')) {
                    preObj = { measurements: obj.measurements || [], results: obj.results || {}, cmPerPx: obj.cmPerPx || null };
                }
                if (!preObj && !postObj) return;

                const built = buildValuesDictFromStages(preObj, postObj, patAge, false, '');
                if (!built.hasAny) return;

                const vUid = String(obj.id || obj.key || `${patName}_${built.vals.Pre_PI}_${built.vals.Pre_L1_S1}_${built.vals.Pre_Cobb_Coronal}`);
                if (existingSigs.has(vUid)) return;
                existingSigs.add(vUid);

                const tsVal = obj.updatedAt || obj.savedAt || obj.ts || obj.date || '';
                let dateIso = new Date().toISOString().slice(0, 10);
                if (tsVal) {
                    const d = new Date(tsVal);
                    if (!isNaN(d.getTime())) dateIso = d.toISOString().slice(0, 10);
                }

                series.cases.push({
                    id: 'case_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                    _vaultUid: vUid,
                    patName, patId, patAge, dateIso,
                    values: built.vals
                });
                added++;
            };

            for (const name of dbNames) {
                if (name === 'SpinePlanAutosaveDB') continue;
                const db = await openExistingDBReadOnly(name);
                if (!db) continue;
                for (const stName of Array.from(db.objectStoreNames)) {
                    await new Promise((resolve) => {
                        try {
                            const tx = db.transaction(stName, 'readonly');
                            const req = tx.objectStore(stName).openCursor();
                            req.onsuccess = (e) => {
                                const cur = e.target.result;
                                if (cur) { tryImportRaw(cur.value); cur.continue(); }
                                else resolve();
                            };
                            req.onerror = () => resolve();
                        } catch (e) { resolve(); }
                    });
                }
                db.close();
            }

            if (added > 0) saveSeriesToStorage();
            return added;
        }

        // ====================================================================
        // 4. EXPORTACIÓN ESTRICTA POR COLUMNAS DE LA SERIE (CSV SPSS + XLS EXCEL)
        // ====================================================================
        function getExportColumnSpecsForSeries(series, anon) {
            const baseCols = [
                { id: 'Caso_ID', get: (c, i) => anon ? `Caso_${String(i + 1).padStart(3, '0')}` : (c.patName || `Caso_${String(i + 1).padStart(3, '0')}`), numeric: false },
                ...(!anon ? [{ id: 'ID_HC', get: (c) => c.patId || '', numeric: false }] : []),
                { id: 'Edad',    get: (c) => c.patAge || '', numeric: true },
                { id: 'Fecha',   get: (c) => c.dateIso || '', numeric: false }
            ];
            const protoCols = (series.columns || []).map(colId => {
                const cm = colMeta(colId);
                return {
                    id: colId,
                    get: (c) => (c.values && c.values[colId] !== undefined) ? c.values[colId] : '',
                    numeric: !!cm.numeric
                };
            });
            return [...baseCols, ...protoCols];
        }

        function triggerBlobDownload(blob, filename) {
            if (isMobile() && navigator.share) {
                try {
                    const file = new File([blob], filename, { type: blob.type });
                    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                        navigator.share({ title: filename, files: [file] }).catch(() => {});
                        return;
                    }
                } catch (e) {}
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        }

        function safeSlug(s) {
            return String(s || 'Serie').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32);
        }

        function exportActiveSeriesCSV(series, anon, sep) {
            const cols = getExportColumnSpecsForSeries(series, anon);
            const q = (v) => {
                const s = String(v ?? '');
                if (s.includes(sep) || s.includes('"') || s.includes('\n')) return `"${s.replace(/"/g, '""')}"`;
                return s;
            };
            const header = cols.map(c => q(c.id)).join(sep);
            const lines = series.cases.map((row, idx) => cols.map(c => q(c.get(row, idx))).join(sep));
            const csv = '\uFEFF' + [header, ...lines].join('\r\n');
            const fname = `SpinePlan_${safeSlug(series.name)}_SPSS_${new Date().toISOString().slice(0, 10)}.csv`;
            triggerBlobDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), fname);
        }

        function exportActiveSeriesXLS(series, anon) {
            const cols = getExportColumnSpecsForSeries(series, anon);
            const isEs = getLang() === 'es';

            const ths = cols.map(c => `<th style="background:#0f172a;color:#ffffff;font-weight:bold;border:1px solid #cbd5e1;padding:5px 7px;">${esc(c.id)}</th>`).join('');
            const trs = series.cases.map((row, idx) => {
                const bg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
                const tds = cols.map(c => `<td style="background:${bg};border:1px solid #cbd5e1;padding:4px 7px;">${esc(c.get(row, idx))}</td>`).join('');
                return `<tr>${tds}</tr>`;
            }).join('');

            // Calcular fila estadística automática (N válido, Media y DE) para columnas numéricas
            const stats = cols.map(c => {
                if (!c.numeric) return null;
                const nums = series.cases
                    .map((row, idx) => parseNum(c.get(row, idx)))
                    .filter(v => v !== null);
                if (!nums.length) return { n: 0, mean: '', sd: '' };
                const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
                const variance = nums.length > 1
                    ? nums.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (nums.length - 1)
                    : 0;
                return { n: nums.length, mean: round1(mean), sd: nums.length > 1 ? round1(Math.sqrt(variance)) : '' };
            });

            const makeStatRow = (label, field) => {
                const tds = cols.map((c, ci) => {
                    if (ci === 0) return `<td style="background:#e2e8f0;font-weight:bold;border:1px solid #94a3b8;padding:4px 7px;">${esc(label)}</td>`;
                    const st = stats[ci];
                    return `<td style="background:#f1f5f9;font-weight:bold;border:1px solid #cbd5e1;padding:4px 7px;">${st ? esc(st[field]) : ''}</td>`;
                }).join('');
                return `<tr>${tds}</tr>`;
            };

            const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body>
                <h3 style="font-family:Arial,sans-serif;color:#0f172a;">SpinePlan Pro — ${esc(series.name)} (n = ${series.cases.length})</h3>
                <table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:11px;">
                    <thead><tr>${ths}</tr></thead>
                    <tbody>
                        ${trs}
                        ${makeStatRow(isEs ? 'N válido' : 'Valid N', 'n')}
                        ${makeStatRow(isEs ? 'Media' : 'Mean', 'mean')}
                        ${makeStatRow(isEs ? 'Desv. Est. (DE)' : 'Std Dev (SD)', 'sd')}
                    </tbody>
                </table>
            </body></html>`;

            const fname = `SpinePlan_${safeSlug(series.name)}_Excel_${new Date().toISOString().slice(0, 10)}.xls`;
            triggerBlobDownload(new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8' }), fname);
        }

        // ====================================================================
        // 5. MOTOR DE CAPTURAS HD POR FORMATO (16:9 · 9:16 · 4:5 · 1:1)
        // ====================================================================
        function renderStageCleanOffscreen(stageKey) {
            const cur = (typeof currentStage === 'string') ? currentStage : 'pre';
            const st = (typeof stageData !== 'undefined' && stageData) ? stageData : { pre: {}, post: {} };
            const sData = (stageKey === cur)
                ? { bgImage, measurements, gazeDirection, cmPerPx: window.cmPerPx, ostSimActive: window.ostSimActive }
                : st[stageKey];
            if (!sData || !sData.bgImage) return null;
            const c = document.createElement('canvas');
            c.width = sData.bgImage.naturalWidth || sData.bgImage.width;
            c.height = sData.bgImage.naturalHeight || sData.bgImage.height;
            const oCtx = c.getContext('2d');
            if (typeof renderStageOnContext === 'function') renderStageOnContext(oCtx, sData, 0, 0, 1);
            else oCtx.drawImage(sData.bgImage, 0, 0);
            return c;
        }

        function buildFormattedCaptureCanvas() {
            const spec = FORMAT_SPECS[state.capFormat] || FORMAT_SPECS['16:9'];
            const W = spec.w, H = spec.h;
            const isVertical = H > W;
            const isEs = getLang() === 'es';

            const preC = renderStageCleanOffscreen('pre');
            const postC = renderStageCleanOffscreen('post');
            if (!preC && !postC) return null;

            const curKey = (typeof currentStage === 'string') ? currentStage : 'pre';
            const wantDual = (state.capMode === 'compare' && preC && postC);

            const out = document.createElement('canvas');
            out.width = W; out.height = H;
            const g = out.getContext('2d');

            const bgGrad = g.createLinearGradient(0, 0, 0, H);
            bgGrad.addColorStop(0, '#040814');
            bgGrad.addColorStop(1, '#0b1222');
            g.fillStyle = bgGrad;
            g.fillRect(0, 0, W, H);

            const pad = Math.round(Math.min(W, H) * 0.036);
            const hdrH = Math.round(H * (isVertical ? 0.068 : 0.088));
            const footH = Math.round(H * (state.capMetrics ? (isVertical ? 0.095 : 0.105) : 0.055));

            g.fillStyle = 'rgba(15, 23, 42, 0.90)';
            g.fillRect(0, 0, W, hdrH);
            g.fillStyle = '#0ea5e9';
            g.fillRect(0, hdrH - 3, W, 3);

            const titleSz = Math.round(hdrH * 0.34);
            const subSz = Math.round(hdrH * 0.22);
            const patC = window._spPatientCache || {};
            const customTitle = (state.capTitle || '').trim();
            const mainTitle = customTitle || (wantDual
                ? (isEs ? 'Comparativa Quirúrgica • Pre-Op vs Post-Op' : 'Surgical Comparison • Pre-Op vs Post-Op')
                : (isEs ? 'Planificación Quirúrgica de Columna' : 'Spine Surgical Planning'));

            g.font = `800 ${titleSz}px "Segoe UI", Arial, sans-serif`;
            g.fillStyle = '#f8fafc';
            g.textAlign = 'left';
            g.textBaseline = 'middle';
            g.fillText(mainTitle, pad, hdrH * 0.38, W - pad * 2 - 220);

            const patLine = state.capAnon
                ? (isEs ? 'Caso Clínico Anonimizado' : 'Anonymized Clinical Case')
                : ([patC.name, patC.age ? `${patC.age}` : ''].filter(Boolean).join(' • ') || (isEs ? 'Caso Clínico' : 'Clinical Case'));

            g.font = `600 ${subSz}px "Segoe UI", Arial, sans-serif`;
            g.fillStyle = '#94a3b8';
            g.fillText(patLine, pad, hdrH * 0.74, W - pad * 2 - 220);

            g.textAlign = 'right';
            g.font = `800 ${Math.round(hdrH * 0.28)}px "Segoe UI", Arial, sans-serif`;
            g.fillStyle = '#38bdf8';
            g.fillText('SpinePlan Pro', W - pad, hdrH * 0.44);
            if (state.capSurgeon) {
                const doc = (localStorage.getItem('sp_surgeon') || '').trim();
                if (doc) {
                    g.font = `600 ${Math.round(hdrH * 0.19)}px "Segoe UI", Arial, sans-serif`;
                    g.fillStyle = '#cbd5e1';
                    g.fillText(doc, W - pad, hdrH * 0.74, W * 0.38);
                }
            }

            const bodyY = hdrH + pad;
            const bodyH = H - hdrH - footH - pad * 2;
            const bodyW = W - pad * 2;

            const drawFramedXray = (srcCanvas, bx, by, bw, bh, badgeTxt, badgeClr) => {
                g.save();
                g.fillStyle = '#000000';
                g.beginPath();
                if (g.roundRect) g.roundRect(bx, by, bw, bh, 14);
                else g.rect(bx, by, bw, bh);
                g.fill();
                g.strokeStyle = 'rgba(51, 65, 85, 0.9)';
                g.lineWidth = 2;
                g.stroke();

                const innerPad = 10;
                const r = Math.min((bw - innerPad * 2) / srcCanvas.width, (bh - innerPad * 2) / srcCanvas.height);
                const dw = Math.round(srcCanvas.width * r);
                const dh = Math.round(srcCanvas.height * r);
                const dx = bx + Math.round((bw - dw) / 2);
                const dy = by + Math.round((bh - dh) / 2);
                g.drawImage(srcCanvas, dx, dy, dw, dh);

                if (badgeTxt) {
                    const bSz = Math.max(16, Math.round(Math.min(W, H) * 0.019));
                    const bW = Math.round(bSz * 6.5);
                    const bH = Math.round(bSz * 1.9);
                    g.fillStyle = 'rgba(2, 6, 23, 0.86)';
                    g.beginPath();
                    if (g.roundRect) g.roundRect(bx + 16, by + 16, bW, bH, 8);
                    else g.rect(bx + 16, by + 16, bW, bH);
                    g.fill();
                    g.strokeStyle = badgeClr;
                    g.lineWidth = 2;
                    g.stroke();
                    g.font = `800 ${bSz}px "Segoe UI", Arial, sans-serif`;
                    g.fillStyle = badgeClr;
                    g.textAlign = 'center';
                    g.textBaseline = 'middle';
                    g.fillText(badgeTxt, bx + 16 + bW / 2, by + 16 + bH / 2);
                }
                g.restore();
            };

            if (wantDual) {
                const gap = Math.round(pad * 0.65);
                const halfW = Math.floor((bodyW - gap) / 2);
                drawFramedXray(preC, pad, bodyY, halfW, bodyH, 'PRE-OP', '#10b981');
                drawFramedXray(postC, pad + halfW + gap, bodyY, bodyW - halfW - gap, bodyH, 'POST-OP', '#38bdf8');
            } else {
                const singleKey = (curKey === 'post' && postC) ? 'post' : (preC ? 'pre' : 'post');
                const src = singleKey === 'post' ? postC : preC;
                drawFramedXray(src, pad, bodyY, bodyW, bodyH, singleKey === 'post' ? 'POST-OP' : 'PRE-OP', singleKey === 'post' ? '#38bdf8' : '#10b981');
            }

            const footY = H - footH;
            g.fillStyle = 'rgba(15, 23, 42, 0.94)';
            g.fillRect(0, footY, W, footH);
            g.fillStyle = '#1e293b';
            g.fillRect(0, footY, W, 2);

            if (state.capMetrics) {
                const res = window.currentResults || {};
                const pills = [];
                if (res['PI'] !== undefined) pills.push(`PI ${Math.round(res['PI'])}°`);
                if (res['L1-S1'] !== undefined) pills.push(`LL ${Math.round(res['L1-S1'])}°`);
                if (res['L4-S1'] !== undefined) pills.push(`L4-S1 ${Math.round(res['L4-S1'])}°`);
                if (res['T4-PA'] !== undefined && res['L1-PA'] !== undefined) pills.push(`T4-L1 ${Math.round(res['T4-PA'] - res['L1-PA'])}°`);
                if (res['GT'] !== undefined) pills.push(`GT ${Math.round(res['GT'])}°`);
                if (res['SVA'] !== undefined) pills.push(`SVA ${res['SVA']}`);
                if (res['C2-C7'] !== undefined) pills.push(`C2-C7 ${Math.round(res['C2-C7'])}°`);

                const txt = pills.length ? pills.join('   •   ') : (isEs ? 'Planificación Radiográfica • SpinePlan Pro' : 'Radiographic Planning • SpinePlan Pro');
                const mSz = Math.max(16, Math.round(footH * (isVertical ? 0.19 : 0.24)));
                g.font = `800 ${mSz}px "Segoe UI", Arial, sans-serif`;
                g.fillStyle = '#7dd3fc';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillText(txt, W / 2, footY + footH * 0.42, W - pad * 2);
            }

            g.font = `600 ${Math.max(12, Math.round(footH * 0.16))}px "Segoe UI", Arial, sans-serif`;
            g.fillStyle = '#64748b';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(`SpinePlan Pro • ${state.capFormat} HD`, W / 2, footY + footH * (state.capMetrics ? 0.78 : 0.50));

            return out;
        }

        // ====================================================================
        // 6. MODAL UNIFICADO (SERIES POR PROTOCOLO + CAPTURAS HD)
        // ====================================================================
        function openResearchAndMediaModal(initialTab) {
            const old = document.getElementById('sp-inv-modal');
            if (old) old.remove();

            loadSeriesFromStorage();
            if (initialTab) state.activeTab = initialTab;
            state.showNewSeriesForm = false;
            state.showColsEditor = false;

            const tx = L();
            const isEs = getLang() === 'es';
            const hasPre = !!renderStageCleanOffscreen('pre');
            const hasPost = !!renderStageCleanOffscreen('post');
            if (state.capMode === 'auto') state.capMode = (hasPre && hasPost) ? 'compare' : 'single';

            const fmtBtns = Object.keys(FORMAT_SPECS).map(k => {
                const sp = FORMAT_SPECS[k];
                return `<button type="button" data-inv-fmt="${k}" class="px-2.5 py-1 rounded text-[11px] font-bold border">${esc(isEs ? sp.labelEs : sp.labelEn)}</button>`;
            }).join('');

            const modal = document.createElement('div');
            modal.id = 'sp-inv-modal';
            modal.style.zIndex = '2147483645';
            modal.className = 'fixed inset-0 bg-black/90 flex items-center justify-center p-2 sm:p-4 backdrop-blur-sm';
            modal.innerHTML = `
                <div class="bg-gray-900 border-2 border-sky-500/80 rounded-xl max-w-5xl w-full max-h-[94vh] flex flex-col text-xs text-gray-200 shadow-2xl overflow-hidden" onclick="event.stopPropagation()">
                    <div class="bg-gray-950 px-4 py-3 border-b border-gray-800 flex items-center justify-between gap-2 shrink-0">
                        <div>
                            <h3 class="text-sky-300 font-bold text-sm">${esc(tx.modalTitle)}</h3>
                            <p class="text-[10px] text-gray-400">${esc(tx.modalSub)}</p>
                        </div>
                        <button type="button" id="sp-inv-close" class="text-gray-300 hover:text-white bg-gray-800 rounded px-2.5 py-1 font-bold">&times;</button>
                    </div>

                    <div class="bg-gray-950/80 px-4 py-2 border-b border-gray-800 flex gap-2 shrink-0">
                        <button type="button" id="sp-inv-tab-excel" class="px-3 py-1.5 rounded-lg text-xs font-extrabold border">${esc(tx.tabExcel)}</button>
                        <button type="button" id="sp-inv-tab-media" class="px-3 py-1.5 rounded-lg text-xs font-extrabold border">${esc(tx.tabMedia)}</button>
                    </div>

                    <!-- PESTAÑA 1: SERIES DE INVESTIGACIÓN -->
                    <div id="sp-inv-pane-excel" class="p-3.5 overflow-y-auto space-y-3 flex-1">
                        <!-- Selector de serie + Nueva Serie + Columnas -->
                        <div class="bg-gray-950/95 border border-gray-800 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div class="flex items-center gap-2 flex-wrap flex-1 min-w-[220px]">
                                <span class="text-[10.5px] font-bold uppercase text-sky-400">${esc(tx.seriesLbl)}</span>
                                <select id="sp-inv-series-sel" class="bg-gray-900 border border-sky-600/70 rounded-lg px-2.5 py-1 text-xs text-white font-bold flex-1 max-w-xs outline-none"></select>
                                <button type="button" id="sp-inv-new-btn" class="bg-sky-700 hover:bg-sky-600 text-white font-bold px-2.5 py-1 rounded-lg text-[11px]">${esc(tx.btnNewSeries)}</button>
                                <button type="button" id="sp-inv-cols-btn" class="bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 font-bold px-2.5 py-1 rounded-lg text-[11px]">${esc(tx.btnCols)}</button>
                                <button type="button" id="sp-inv-del-ser" title="Eliminar serie" class="bg-red-900/70 hover:bg-red-700 text-red-100 font-bold px-2 py-1 rounded-lg text-[11px]">${esc(tx.btnDelSeries)}</button>
                            </div>
                            <button type="button" id="sp-inv-imp-vault" class="bg-indigo-800/80 hover:bg-indigo-700 text-indigo-100 border border-indigo-500/60 font-bold px-2.5 py-1 rounded-lg text-[10.5px]">${esc(tx.btnImportVault)}</button>
                        </div>

                        <!-- Formulario colapsable: Nueva Serie -->
                        <div id="sp-inv-new-box" class="hidden bg-sky-950/35 border border-sky-600/70 rounded-xl p-3 space-y-2.5">
                            <div class="font-bold text-sky-300 text-xs">${esc(tx.newSeriesTitle)}</div>
                            <input type="text" id="sp-inv-new-name" placeholder="${esc(tx.newSeriesNamePh)}" class="w-full bg-gray-950 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400">
                            <div class="space-y-1">
                                <div class="text-[10.5px] text-gray-300 font-semibold">${esc(tx.newSeriesTplLbl)}</div>
                                <div id="sp-inv-tpl-grid" class="grid grid-cols-2 sm:grid-cols-4 gap-1.5"></div>
                            </div>
                            <div class="flex justify-end gap-2">
                                <button type="button" id="sp-inv-new-cancel" class="bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold px-3 py-1.5 rounded-lg text-[11px]">${esc(tx.btnCancel)}</button>
                                <button type="button" id="sp-inv-new-save" class="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-4 py-1.5 rounded-lg text-[11px]">${esc(tx.btnCreateOk)}</button>
                            </div>
                        </div>

                        <!-- Editor colapsable: Columnas fijas de la serie activa -->
                        <div id="sp-inv-cols-box" class="hidden bg-gray-950 border border-amber-500/60 rounded-xl p-3 space-y-2">
                            <div class="flex items-center justify-between gap-2">
                                <span class="text-[11px] font-bold text-amber-300">${esc(tx.colsEditorTitle)}</span>
                                <button type="button" id="sp-inv-cols-done" class="bg-emerald-700 hover:bg-emerald-600 text-white font-bold px-3 py-1 rounded text-[10.5px]">${esc(tx.btnColsDone)}</button>
                            </div>
                            <div id="sp-inv-cols-grid" class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto pr-1"></div>
                        </div>

                        <!-- Panel de Acción: Agregar paciente actual en pantalla como Caso #N+1 -->
                        <div id="sp-inv-screen-card" class="bg-emerald-950/30 border border-emerald-600/60 rounded-xl p-3 space-y-2"></div>

                        <div id="sp-inv-msg" class="text-[11px] text-emerald-300 font-bold empty:hidden"></div>

                        <!-- Tabla de pacientes acumulados en la serie activa -->
                        <div class="space-y-1.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div id="sp-inv-count" class="text-[11px] font-bold text-sky-300"></div>
                                <div class="flex flex-wrap items-center gap-3">
                                    <label class="flex items-center gap-1.5 text-[11px] text-emerald-300 cursor-pointer select-none">
                                        <input type="checkbox" id="sp-inv-anon-s" ${state.anonymizeSeries ? 'checked' : ''} class="accent-emerald-500 w-3.5 h-3.5">
                                        <span>${esc(tx.anonSeriesLbl)}</span>
                                    </label>
                                    <div class="flex items-center gap-1 text-[11px] text-gray-300">
                                        <span>${esc(tx.sepLbl)}</span>
                                        <select id="sp-inv-sep" class="bg-gray-950 border border-gray-700 rounded px-1.5 py-0.5 text-[11px] text-white font-bold">
                                            <option value="," ${state.csvSep === ',' ? 'selected' : ''}>Coma (,)</option>
                                            <option value=";" ${state.csvSep === ';' ? 'selected' : ''}>Punto y coma (;)</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            <div id="sp-inv-table-wrap" class="bg-gray-950 border border-gray-800 rounded-xl overflow-x-auto max-h-[38vh]"></div>
                        </div>

                        <div class="flex flex-wrap justify-end gap-2 pt-1">
                            <button type="button" id="sp-inv-dl-csv" class="bg-sky-700 hover:bg-sky-600 text-white font-bold py-2 px-4 rounded-lg text-xs shadow">${esc(tx.btnCsv)}</button>
                            <button type="button" id="sp-inv-dl-xls" class="bg-emerald-700 hover:bg-emerald-600 text-white font-bold py-2 px-4 rounded-lg text-xs shadow">${esc(tx.btnXls)}</button>
                        </div>
                    </div>

                    <!-- PESTAÑA 2: CAPTURAS HD (16:9 / 9:16 / 4:5 / 1:1) -->
                    <div id="sp-inv-pane-media" class="hidden p-4 overflow-y-auto space-y-3 flex-1">
                        <div class="bg-gray-950/90 border border-gray-800 rounded-xl p-3 space-y-2.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    <span class="text-[10.5px] font-bold text-gray-400 uppercase mr-1">${esc(tx.fmtLbl)}</span>
                                    ${fmtBtns}
                                </div>
                                <div class="flex items-center gap-1">
                                    <button type="button" id="sp-cap-single" class="px-2.5 py-1 rounded text-[10.5px] font-bold border">${esc(tx.modeSingle)}</button>
                                    <button type="button" id="sp-cap-compare" ${!(hasPre && hasPost) ? 'disabled' : ''} class="px-2.5 py-1 rounded text-[10.5px] font-bold border ${!(hasPre && hasPost) ? 'opacity-40 cursor-not-allowed' : ''}">${esc(tx.modeCompare)}</button>
                                </div>
                            </div>
                            <input type="text" id="sp-cap-title-inp" value="${esc(state.capTitle)}" placeholder="${esc(tx.titlePh)}" class="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-sky-500">
                            <div class="flex flex-wrap items-center gap-4 text-[11px]">
                                <label class="flex items-center gap-1.5 text-emerald-300 cursor-pointer select-none">
                                    <input type="checkbox" id="sp-cap-anon" ${state.capAnon ? 'checked' : ''} class="accent-emerald-500 w-3.5 h-3.5">
                                    <span>${esc(tx.anonCapLbl)}</span>
                                </label>
                                <label class="flex items-center gap-1.5 text-sky-300 cursor-pointer select-none">
                                    <input type="checkbox" id="sp-cap-metrics" ${state.capMetrics ? 'checked' : ''} class="accent-sky-500 w-3.5 h-3.5">
                                    <span>${esc(tx.metricsBarLbl)}</span>
                                </label>
                                <label class="flex items-center gap-1.5 text-gray-300 cursor-pointer select-none">
                                    <input type="checkbox" id="sp-cap-doc" ${state.capSurgeon ? 'checked' : ''} class="accent-indigo-500 w-3.5 h-3.5">
                                    <span>${esc(tx.surgeonSigLbl)}</span>
                                </label>
                            </div>
                        </div>

                        <div id="sp-cap-preview-box" class="bg-black border border-gray-800 rounded-xl p-2 flex justify-center items-center min-h-[240px]">
                            <img id="sp-cap-preview-img" src="" alt="HD Preview" class="max-w-full max-h-[48vh] object-contain rounded">
                            <div id="sp-cap-empty" class="hidden text-gray-400 text-xs p-6 text-center">${esc(tx.noImgYet)}</div>
                        </div>

                        <div class="flex items-center justify-between gap-2">
                            <div id="sp-cap-status" class="text-[11px] text-emerald-300"></div>
                            <button type="button" id="sp-cap-dl" class="bg-sky-600 hover:bg-sky-500 text-white font-extrabold py-2 px-4 rounded-lg text-xs shadow">${esc(tx.btnDlPng)}</button>
                        </div>
                    </div>
                </div>
            `;

            modal.addEventListener('click', () => modal.remove());
            document.body.appendChild(modal);
            document.getElementById('sp-inv-close').onclick = () => modal.remove();

            let latestCapCanvas = null;
            let chosenNewTpl = 'sagital';

            const showSeriesMsg = (txt) => {
                const el = document.getElementById('sp-inv-msg');
                if (el) el.textContent = txt || '';
            };

            const renderNewSeriesTplGrid = () => {
                const gEl = document.getElementById('sp-inv-tpl-grid');
                if (!gEl) return;
                gEl.innerHTML = Object.keys(PROTOCOL_TEMPLATES).map(k => {
                    const tp = PROTOCOL_TEMPLATES[k];
                    const act = k === chosenNewTpl;
                    return `<button type="button" data-new-tpl="${k}" class="px-2 py-1.5 rounded-lg text-[10.5px] font-bold border text-left ${act ? 'bg-sky-600 text-white border-sky-300' : 'bg-gray-900 text-gray-300 border-gray-700 hover:bg-gray-800'}">${esc(isEs ? tp.nameEs : tp.nameEn)}</button>`;
                }).join('');
                gEl.querySelectorAll('[data-new-tpl]').forEach(btn => {
                    btn.onclick = () => {
                        chosenNewTpl = btn.getAttribute('data-new-tpl');
                        const inp = document.getElementById('sp-inv-new-name');
                        if (inp && !inp.value.trim()) {
                            const tp = PROTOCOL_TEMPLATES[chosenNewTpl];
                            inp.placeholder = isEs ? tp.defTitleEs : tp.defTitleEn;
                        }
                        renderNewSeriesTplGrid();
                    };
                });
            };

            const renderColsEditor = () => {
                const box = document.getElementById('sp-inv-cols-box');
                const grid = document.getElementById('sp-inv-cols-grid');
                if (!box || !grid) return;
                box.classList.toggle('hidden', !state.showColsEditor);
                if (!state.showColsEditor) return;

                const ser = getActiveSeries();
                const curSet = new Set(ser.columns || []);
                grid.innerHTML = COLUMN_CATALOG.map(c => `
                    <label class="flex items-center gap-1.5 bg-gray-900 border border-gray-800 rounded px-2 py-1 text-[10px] text-gray-200 cursor-pointer select-none">
                        <input type="checkbox" data-col-chk="${esc(c.id)}" ${curSet.has(c.id) ? 'checked' : ''} class="accent-sky-500 w-3.5 h-3.5">
                        <span class="truncate">${esc(isEs ? c.lblEs : c.lblEn)}</span>
                    </label>
                `).join('');

                grid.querySelectorAll('[data-col-chk]').forEach(chk => {
                    chk.onchange = () => {
                        const chosen = [];
                        grid.querySelectorAll('[data-col-chk]').forEach(x => { if (x.checked) chosen.push(x.getAttribute('data-col-chk')); });
                        ser.columns = chosen;
                        saveSeriesToStorage();
                        renderActiveSeriesUI();
                    };
                });
            };

            const renderActiveSeriesUI = () => {
                const ser = getActiveSeries();

                // 1. Selector de series
                const sel = document.getElementById('sp-inv-series-sel');
                if (sel) {
                    sel.innerHTML = state.seriesList.map(s =>
                        `<option value="${esc(s.id)}" ${s.id === ser.id ? 'selected' : ''}>${esc(s.name)} (${s.cases.length})</option>`
                    ).join('');
                }
                const delBtn = document.getElementById('sp-inv-del-ser');
                if (delBtn) delBtn.disabled = state.seriesList.length <= 1;

                // 2. Tarjeta de paciente actual en pantalla
                const screenCard = document.getElementById('sp-inv-screen-card');
                const snap = snapshotCurrentScreenCase(state.noteInput);
                const nextNum = ser.cases.length + 1;
                const nextCaseTag = `Caso_${String(nextNum).padStart(3, '0')}`;

                if (!snap.hasAny) {
                    screenCard.innerHTML = `<div class="text-[11px] text-gray-400 italic">${esc(tx.noScreenData)}</div>`;
                } else {
                    const missing = checkMissingProtocolCols(ser, snap.vals);
                    const missHtml = missing.length
                        ? `<div class="text-[10.5px] text-amber-300 font-semibold">⚠️ ${esc(tx.missingWarn)} <span class="text-amber-200">${esc(missing.join(', '))}</span></div>`
                        : `<div class="text-[10.5px] text-emerald-300 font-semibold">${esc(tx.readyAll)}</div>`;

                    // Chips con resumen de los primeros parámetros detectados de la serie
                    const chips = (ser.columns || [])
                        .filter(cid => cid !== 'Grupo' && snap.vals[cid] !== '' && snap.vals[cid] !== undefined && snap.vals[cid] !== 0)
                        .slice(0, 7)
                        .map(cid => `<span class="bg-gray-900 border border-gray-700 rounded px-1.5 py-0.5 text-[10px] text-sky-200"><strong>${esc(cid)}:</strong> ${esc(snap.vals[cid])}</span>`)
                        .join(' ');

                    const patBadge = snap.patName
                        ? `<span class="text-gray-300 font-semibold">(${esc(snap.patName)}${snap.patAge ? ' • ' + esc(snap.patAge) : ''})</span>`
                        : '';

                    screenCard.innerHTML = `
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="text-[11px] font-bold text-emerald-300">${esc(tx.curBannerTitle)} ${patBadge}</div>
                            <span class="text-[10px] text-gray-400">${snap.hasPre ? 'Pre-Op ✓' : ''}${snap.hasPre && snap.hasPost ? ' · ' : ''}${snap.hasPost ? 'Post-Op ✓' : ''}</span>
                        </div>
                        <div class="flex flex-wrap gap-1">${chips}</div>
                        ${missHtml}
                        <div class="flex flex-wrap items-center gap-2 pt-1">
                            <input type="text" id="sp-inv-note-inp" value="${esc(state.noteInput)}" placeholder="${esc(tx.notePh)}" class="flex-1 min-w-[160px] bg-gray-950 border border-gray-700 rounded-lg px-2.5 py-1.5 text-[11px] text-white focus:outline-none focus:border-emerald-400">
                            <button type="button" id="sp-inv-add-btn" class="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-3.5 py-1.5 rounded-lg text-xs shadow transition-colors">${esc(tx.btnAddCase)} ${nextCaseTag}</button>
                        </div>
                    `;

                    document.getElementById('sp-inv-note-inp').addEventListener('input', function() {
                        state.noteInput = this.value;
                    });
                    document.getElementById('sp-inv-add-btn').onclick = () => {
                        const fresh = snapshotCurrentScreenCase(state.noteInput.trim());
                        if (!fresh.hasAny) return;
                        const labelTag = `Caso_${String(ser.cases.length + 1).padStart(3, '0')}`;
                        ser.cases.push({
                            id: 'case_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                            patName: fresh.patName,
                            patId: fresh.patId,
                            patAge: fresh.patAge,
                            dateIso: fresh.dateIso,
                            values: fresh.vals
                        });
                        state.noteInput = '';
                        saveSeriesToStorage();
                        showSeriesMsg(`${tx.toastAdded} ${labelTag} (${ser.name}).`);
                        renderActiveSeriesUI();
                    };
                }

                // 3. Tabla de pacientes acumulados
                const countEl = document.getElementById('sp-inv-count');
                const wrapEl  = document.getElementById('sp-inv-table-wrap');
                const tplName = PROTOCOL_TEMPLATES[ser.template]
                    ? (isEs ? PROTOCOL_TEMPLATES[ser.template].nameEs : PROTOCOL_TEMPLATES[ser.template].nameEn)
                    : ser.template;
                countEl.textContent = `📋 ${ser.name} • ${ser.cases.length} ${tx.casesWord} • ${ser.columns.length} cols (${tplName})`;

                if (!ser.cases.length) {
                    wrapEl.innerHTML = `<div class="p-4 text-gray-400 italic text-center">${esc(tx.emptySeries)}</div>`;
                } else {
                    const cols = getExportColumnSpecsForSeries(ser, state.anonymizeSeries);
                    const ths = `<th class="py-1.5 px-2 bg-gray-900 text-gray-300 text-[10px] font-bold border-b border-gray-700 sticky left-0 z-10">${isEs ? 'Acciones' : 'Actions'}</th>` +
                        cols.map(c => `<th class="py-1.5 px-2 bg-gray-900 text-gray-300 text-[10px] font-bold border-b border-gray-700 whitespace-nowrap">${esc(c.id)}</th>`).join('');

                    const trs = ser.cases.map((row, idx) => {
                        const cTag = `Caso_${String(idx + 1).padStart(3, '0')}`;
                        const actTd = `
                            <td class="py-1 px-2 border-b border-gray-800/80 bg-gray-950 sticky left-0 z-10 whitespace-nowrap">
                                <button type="button" data-row-upd="${esc(row.id)}" title="${esc(tx.btnUpdatePost)}" class="bg-sky-800/85 hover:bg-sky-600 text-sky-100 rounded px-1.5 py-0.5 text-[9.5px] font-bold mr-1">+Post</button>
                                <button type="button" data-row-del="${esc(row.id)}" title="Borrar fila" class="bg-red-900/75 hover:bg-red-700 text-red-100 rounded px-1.5 py-0.5 text-[9.5px] font-bold">&times;</button>
                            </td>
                        `;
                        const tds = cols.map(c => `<td class="py-1 px-2 border-b border-gray-800/80 whitespace-nowrap">${esc(c.get(row, idx))}</td>`).join('');
                        return `<tr class="hover:bg-gray-900/70" data-case-tag="${cTag}">${actTd}${tds}</tr>`;
                    }).join('');

                    wrapEl.innerHTML = `<table class="w-full text-left border-collapse text-[10.5px]"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;

                    wrapEl.querySelectorAll('[data-row-upd]').forEach(btn => {
                        btn.onclick = () => {
                            const rid = btn.getAttribute('data-row-upd');
                            const idx = ser.cases.findIndex(x => x.id === rid);
                            if (idx < 0) return;
                            const fresh = snapshotCurrentScreenCase(state.noteInput.trim());
                            if (!fresh.hasAny) { showSeriesMsg(`⚠️ ${tx.noScreenData}`); return; }
                            mergeScreenIntoExistingRow(ser.cases[idx], fresh);
                            saveSeriesToStorage();
                            showSeriesMsg(`${tx.toastUpdated} Caso_${String(idx + 1).padStart(3, '0')}`);
                            renderActiveSeriesUI();
                        };
                    });

                    wrapEl.querySelectorAll('[data-row-del]').forEach(btn => {
                        btn.onclick = () => {
                            const rid = btn.getAttribute('data-row-del');
                            ser.cases = ser.cases.filter(x => x.id !== rid);
                            saveSeriesToStorage();
                            renderActiveSeriesUI();
                        };
                    });
                }

                renderColsEditor();
            };

            const renderCapturePreview = () => {
                modal.querySelectorAll('[data-inv-fmt]').forEach(btn => {
                    const act = btn.getAttribute('data-inv-fmt') === state.capFormat;
                    btn.className = act
                        ? 'px-2.5 py-1 rounded text-[11px] font-extrabold border bg-sky-600 text-white border-sky-400'
                        : 'px-2.5 py-1 rounded text-[11px] font-bold border bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700';
                });
                const bS = document.getElementById('sp-cap-single');
                const bC = document.getElementById('sp-cap-compare');
                bS.className = state.capMode === 'single'
                    ? 'px-2.5 py-1 rounded text-[10.5px] font-extrabold border bg-sky-600 text-white border-sky-400'
                    : 'px-2.5 py-1 rounded text-[10.5px] font-bold border bg-gray-800 text-gray-300 border-gray-700';
                bC.className = state.capMode === 'compare'
                    ? 'px-2.5 py-1 rounded text-[10.5px] font-extrabold border bg-sky-600 text-white border-sky-400'
                    : 'px-2.5 py-1 rounded text-[10.5px] font-bold border bg-gray-800 text-gray-300 border-gray-700 ' + (bC.disabled ? 'opacity-40 cursor-not-allowed' : '');

                latestCapCanvas = buildFormattedCaptureCanvas();
                const imgEl = document.getElementById('sp-cap-preview-img');
                const empEl = document.getElementById('sp-cap-empty');
                if (!latestCapCanvas) {
                    imgEl.classList.add('hidden'); empEl.classList.remove('hidden');
                } else {
                    empEl.classList.add('hidden'); imgEl.classList.remove('hidden');
                    imgEl.src = latestCapCanvas.toDataURL('image/jpeg', 0.86);
                }
            };

            const renderTabs = () => {
                const isEx = state.activeTab === 'excel';
                document.getElementById('sp-inv-pane-excel').classList.toggle('hidden', !isEx);
                document.getElementById('sp-inv-pane-media').classList.toggle('hidden', isEx);
                document.getElementById('sp-inv-tab-excel').className = isEx
                    ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold border bg-emerald-700 text-white border-emerald-400'
                    : 'px-3 py-1.5 rounded-lg text-xs font-bold border bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700';
                document.getElementById('sp-inv-tab-media').className = !isEx
                    ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold border bg-sky-700 text-white border-sky-400'
                    : 'px-3 py-1.5 rounded-lg text-xs font-bold border bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700';
                if (!isEx) renderCapturePreview();
            };

            // Eventos Pestaña 1 (Series)
            document.getElementById('sp-inv-tab-excel').onclick = () => { state.activeTab = 'excel'; renderTabs(); };
            document.getElementById('sp-inv-tab-media').onclick = () => { state.activeTab = 'media'; renderTabs(); };

            document.getElementById('sp-inv-series-sel').onchange = function() {
                state.activeSeriesId = this.value;
                state.showColsEditor = false;
                showSeriesMsg('');
                renderActiveSeriesUI();
            };

            document.getElementById('sp-inv-new-btn').onclick = () => {
                state.showNewSeriesForm = !state.showNewSeriesForm;
                state.showColsEditor = false;
                document.getElementById('sp-inv-new-box').classList.toggle('hidden', !state.showNewSeriesForm);
                if (state.showNewSeriesForm) {
                    renderNewSeriesTplGrid();
                    document.getElementById('sp-inv-new-name').focus();
                }
                renderColsEditor();
            };

            document.getElementById('sp-inv-new-cancel').onclick = () => {
                state.showNewSeriesForm = false;
                document.getElementById('sp-inv-new-box').classList.add('hidden');
            };

            document.getElementById('sp-inv-new-save').onclick = () => {
                const inp = document.getElementById('sp-inv-new-name');
                const tp = PROTOCOL_TEMPLATES[chosenNewTpl] || PROTOCOL_TEMPLATES.sagital;
                const title = (inp.value || '').trim() || (isEs ? tp.defTitleEs : tp.defTitleEn);
                const newSer = {
                    id: 'ser_' + Date.now(),
                    name: title,
                    template: chosenNewTpl,
                    columns: tp.cols.slice(),
                    requiredPre: tp.requiredPre.slice(),
                    createdAt: new Date().toISOString().slice(0, 10),
                    cases: []
                };
                state.seriesList.push(newSer);
                state.activeSeriesId = newSer.id;
                saveSeriesToStorage();
                inp.value = '';
                state.showNewSeriesForm = false;
                document.getElementById('sp-inv-new-box').classList.add('hidden');
                showSeriesMsg(`✅ ${title}`);
                renderActiveSeriesUI();
            };

            document.getElementById('sp-inv-cols-btn').onclick = () => {
                state.showColsEditor = !state.showColsEditor;
                state.showNewSeriesForm = false;
                document.getElementById('sp-inv-new-box').classList.add('hidden');
                renderColsEditor();
            };
            document.getElementById('sp-inv-cols-done').onclick = () => {
                state.showColsEditor = false;
                renderColsEditor();
            };

            document.getElementById('sp-inv-del-ser').onclick = () => {
                if (state.seriesList.length <= 1) return;
                if (!confirm(tx.confirmDelSeries)) return;
                state.seriesList = state.seriesList.filter(s => s.id !== state.activeSeriesId);
                state.activeSeriesId = state.seriesList[0].id;
                saveSeriesToStorage();
                showSeriesMsg('');
                renderActiveSeriesUI();
            };

            document.getElementById('sp-inv-imp-vault').onclick = async () => {
                const ser = getActiveSeries();
                const n = await importVaultStudiesIntoSeries(ser);
                showSeriesMsg(`${tx.toastImported} ${n}`);
                renderActiveSeriesUI();
            };

            document.getElementById('sp-inv-anon-s').onchange = function() {
                state.anonymizeSeries = !!this.checked;
                renderActiveSeriesUI();
            };
            document.getElementById('sp-inv-sep').onchange = function() { state.csvSep = this.value; };

            document.getElementById('sp-inv-dl-csv').onclick = () => {
                const ser = getActiveSeries();
                if (!ser.cases.length) return;
                exportActiveSeriesCSV(ser, state.anonymizeSeries, state.csvSep);
                showSeriesMsg(tx.dlOk);
            };
            document.getElementById('sp-inv-dl-xls').onclick = () => {
                const ser = getActiveSeries();
                if (!ser.cases.length) return;
                exportActiveSeriesXLS(ser, state.anonymizeSeries);
                showSeriesMsg(tx.dlOk);
            };

            // Eventos Pestaña 2 (Capturas HD)
            modal.querySelectorAll('[data-inv-fmt]').forEach(btn => {
                btn.onclick = () => { state.capFormat = btn.getAttribute('data-inv-fmt'); renderCapturePreview(); };
            });
            document.getElementById('sp-cap-single').onclick  = () => { state.capMode = 'single'; renderCapturePreview(); };
            document.getElementById('sp-cap-compare').onclick = () => { if (hasPre && hasPost) { state.capMode = 'compare'; renderCapturePreview(); } };
            document.getElementById('sp-cap-title-inp').addEventListener('input', function() { state.capTitle = this.value; renderCapturePreview(); });
            document.getElementById('sp-cap-anon').onchange    = function() { state.capAnon = !!this.checked; renderCapturePreview(); };
            document.getElementById('sp-cap-metrics').onchange = function() { state.capMetrics = !!this.checked; renderCapturePreview(); };
            document.getElementById('sp-cap-doc').onchange     = function() { state.capSurgeon = !!this.checked; renderCapturePreview(); };

            document.getElementById('sp-cap-dl').onclick = () => {
                if (!latestCapCanvas) return;
                const fmtTag = state.capFormat.replace(':', 'x');
                const fname = `SpinePlan_HD_${fmtTag}_${state.capAnon ? 'Clean' : 'Case'}.png`;
                latestCapCanvas.toBlob((blob) => {
                    if (!blob) return;
                    triggerBlobDownload(blob, fname);
                    document.getElementById('sp-cap-status').textContent = tx.dlOk;
                }, 'image/png');
            };

            renderTabs();
            renderActiveSeriesUI();
        }

        window.openResearchAndMediaModal = openResearchAndMediaModal;

        // ====================================================================
        // 7. INYECCIÓN LIMPIA EN BARRA SUPERIOR Y #save-modal
        // ====================================================================
        function findHeaderToolbarRow(header) {
            const strip = header.querySelector('.sp-icon-strip-scroll');
            if (strip) return strip;
            const anchor = document.getElementById('btn-top-commercial') ||
                           document.getElementById('btn-top-pdf') ||
                           document.getElementById('btn-top-legal');
            if (anchor && header.contains(anchor)) return anchor.parentNode;
            return null;
        }

        function injectButtons() {
            const tx = L();
            const header = document.querySelector('header');
            if (header) {
                const toolbar = findHeaderToolbarRow(header);
                if (toolbar) {
                    let btn = document.getElementById('btn-top-research');
                    if (!btn) {
                        btn = document.createElement('button');
                        btn.id = 'btn-top-research';
                        btn.type = 'button';
                        btn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:3px;flex-shrink:0;background:rgba(14,116,144,0.30);color:#7dd3fc;border:1px solid rgba(56,189,248,0.68);padding:5px 8px;border-radius:6px;font-size:11.5px;font-weight:800;line-height:1;cursor:pointer;white-space:nowrap;';
                        btn.onclick = (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            openResearchAndMediaModal();
                        };
                        const pdfBtn = document.getElementById('btn-top-pdf');
                        if (pdfBtn && pdfBtn.parentNode === toolbar) toolbar.insertBefore(btn, pdfBtn.nextSibling);
                        else toolbar.appendChild(btn);
                    }
                    btn.textContent = tx.btnTop;
                    btn.title = tx.btnTopTip;
                }
            }

            const saveModal = document.getElementById('save-modal');
            if (saveModal) {
                const container = saveModal.querySelector('.space-y-3') || saveModal.firstElementChild;
                if (container) {
                    let mBtn = document.getElementById('sp-inv-save-btn');
                    if (!mBtn) {
                        mBtn = document.createElement('button');
                        mBtn.id = 'sp-inv-save-btn';
                        mBtn.type = 'button';
                        mBtn.className = 'w-full mt-2 bg-sky-700/90 hover:bg-sky-600 text-white font-bold py-2.5 px-3 rounded-lg text-xs transition-colors border border-sky-400/60 flex items-center justify-center gap-1.5';
                        mBtn.onclick = (e) => {
                            e.preventDefault(); e.stopPropagation();
                            if (typeof closeSaveModal === 'function') closeSaveModal();
                            openResearchAndMediaModal();
                        };
                        container.appendChild(mBtn);
                    }
                    mBtn.innerText = tx.btnSaveModal;
                }
            }
        }

        if (typeof setLanguage === 'function') {
            const prevLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevLang.apply(this, arguments);
                injectButtons();
                return r;
            };
        }

        document.addEventListener('sp-lang-sync', injectButtons);
        window.addEventListener('load', () => {
            injectButtons();
            setTimeout(injectButtons, 500);
            setTimeout(injectButtons, 1400);
        });
        injectButtons();
    } catch (err) {
        console.warn('Módulo investigacion_pro V3:', err);
    }
})();
