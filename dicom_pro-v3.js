// ============================================================================
// MÓDULO INDEPENDIENTE V3 (dicom_pro-v3.js): VISOR UNIVERSAL DE CD / ESTUDIOS
// + MINIATURAS VISUALES + MULTIPANTALLA (1 / 2 / 3) + PANEL DE REFERENCIA
// - 100% local en el navegador (privacidad médica total, sin subir archivos)
// - Lee CDs hospitalarios, carpetas completas o archivos sueltos (DICOM .dcm /
//   sin extensión IM00001 + JPG / PNG / WebP / BMP)
// - BANDEJA VISUAL DE MINIATURAS REALES:
//   * No abre automáticamente todas las placas del CD en pantalla
//   * En CDs de radiografías (o grupos <= 8 placas), muestra cada placa con su
//     miniatura real individual para elegir exactamente las 2 o 3 que deseas ver
//   * En stacks de TAC/RM (> 8 cortes), los agrupa por serie con miniatura central
// - MULTIPANTALLA (1, 2 o 3 paneles) SIN SOBRESCRIBIR:
//   * Selecciona primero el panel (Panel 1, 2 o 3 -> borde celeste ACTIVO)
//   * Sube directo en ese panel ("+ Subir aquí") o toca una miniatura de la bandeja:
//     carga EXCLUSIVAMENTE en el panel activo sin borrar los demás paneles
// - MEDICIÓN LIMPIA UNO A LA VEZ + PANEL DE REFERENCIA:
//   * "📐 Medir Pre-Qx / Post-Qx" envía la imagen elegida al lienzo principal con
//     autocalibración real en mm (PixelSpacing) y Window/Level en vivo
//   * "📌 Referencia" fija una segunda placa (ej. AP) en un recuadro flotante
//     independiente junto al lienzo principal mientras mides la Lateral (sin interferir)
// ============================================================================

(function() {
    try {
        const LONG_VRS = new Set(['OB','OD','OF','OL','OV','OW','SQ','SV','UC','UN','UR','UT','UV']);
        const IMAGE_EXT_RE = /\.(jpe?g|png|webp|bmp|gif)$/i;
        const SKIP_EXT_RE = /\.(exe|dll|bat|inf|ini|txt|xml|html?|htm|js|css|pdf|zip|rar|cab|msi|ico|ttf|woff2?|json|csv|doc|docx|xls|xlsx|log|dat|bin|cfg|sys|jar|app|dmg|sh)$/i;
        const SKIP_NAME_RE = /^(dicomdir|autorun\.inf|thumbs\.db|\.ds_store|desktop\.ini|readme.*)$/i;
        const STACK_MODALITIES = new Set(['CT', 'MR', 'PT', 'NM', 'OCT']);

        const I18N_DCM = {
            es: {
                btnTop: '💿 CD / Estudios',
                btnTopTip: 'Abrir CD, DICOM o imágenes • Visor Multipantalla (1 / 2 / 3 paneles)',
                modalTitle: '💿 Visor de CD, Estudios y Multipantalla (1 / 2 / 3)',
                modalSub: 'Selecciona un panel (1, 2 o 3) y elige qué imagen cargar ahí — sin sobrescribir las demás',
                btnOpenCD: '💿 Leer CD / Carpeta',
                btnAddFiles: '📄 Agregar Archivo(s)',
                btnClearTray: '🗑️ Limpiar bandeja',
                layoutLbl: 'Pantallas:',
                trayHdr: 'Bandeja Visual del Estudio',
                trayHint: '1) Elige 1, 2 o 3 pantallas arriba. 2) Haz clic en un panel para seleccionarlo (ACTIVO). 3) Toca una miniatura o usa "+ Subir aquí" en ese panel.',
                trayEmpty: 'Pulsa "💿 Leer CD / Carpeta" para ver miniaturas de todas las placas del CD sin abrirlas todas, o usa "+ Subir aquí" dentro de cualquier panel.',
                scanning: '🔍 Leyendo estudio y generando miniaturas...',
                foundSummary: 'elementos en bandeja',
                slicesUnit: 'cortes',
                panelActive: 'ACTIVO',
                panelClickSel: 'Clic para seleccionar',
                panelEmptyTitle: 'Panel vacío',
                panelEmptySub: 'Haz clic para seleccionarlo y toca una miniatura de la izquierda, o sube una imagen directa aquí:',
                btnUploadHere: '📂 + Subir imagen aquí',
                btnToPre: '📐 Medir Pre-Qx',
                btnToPost: '📐 Medir Post-Qx',
                btnPinRef: '📌 Referencia',
                btnClearSlot: 'Vaciar panel',
                wlAuto: 'Auto',
                wlBone: 'Hueso',
                wlSoft: 'Suave',
                wlInv: '◐ Inv',
                wlReset: '↺',
                // Panel flotante de Referencia
                refTitle: '📌 Vista de Referencia',
                refBackCd: '💿 Estudio',
                refPinnedMsg: '📌 Imagen fijada como referencia (no interfiere con tus mediciones).',
                // Panel flotante W/L del lienzo principal
                panelTitle: '🩻 DICOM • Ventana / Nivel',
                wwLbl: 'Ventana (Contraste):',
                wlLbl: 'Nivel (Brillo):',
                invBtn: '◐ Invertir Rx',
                autoBtn: '✨ Auto',
                presetBone: 'Hueso',
                presetSoft: 'Suave',
                presetHi: 'Alto Contr.',
                calBadge: 'Autocalibrado:',
                calNoneLong: 'Sin escala PixelSpacing (calibrar manual)',
                patImportBtn: '👤 Cargar datos de paciente DICOM',
                patImported: '✅ Datos de paciente cargados.',
                loading: '🩻 Cargando imagen...',
                loadedOk: '🩻 Placa lista para medir',
                errRead: '⚠️ No se pudo leer este archivo.',
                errComp: '⚠️ Compresión PACS avanzada no soportada por este navegador. Expórtalo como DICOM sin comprimir o JPG/PNG.',
                noValidFound: '⚠️ No se encontraron archivos DICOM ni imágenes legibles.'
            },
            en: {
                btnTop: '💿 CD / Studies',
                btnTopTip: 'Open CD, DICOM or images • Multi-Screen Viewer (1 / 2 / 3 panels)',
                modalTitle: '💿 CD, Study & Multi-Screen Viewer (1 / 2 / 3)',
                modalSub: 'Select a panel (1, 2 or 3) and choose which image to load there — never overwrites other panels',
                btnOpenCD: '💿 Read CD / Folder',
                btnAddFiles: '📄 Add File(s)',
                btnClearTray: '🗑️ Clear tray',
                layoutLbl: 'Screens:',
                trayHdr: 'Visual Study Tray',
                trayHint: '1) Pick 1, 2 or 3 screens above. 2) Click a panel to select it (ACTIVE). 3) Click any thumbnail or use "+ Upload here" in that panel.',
                trayEmpty: 'Click "💿 Read CD / Folder" to preview thumbnails of all CD images without opening them all, or use "+ Upload here" inside any panel.',
                scanning: '🔍 Scanning study & building thumbnails...',
                foundSummary: 'items in tray',
                slicesUnit: 'slices',
                panelActive: 'ACTIVE',
                panelClickSel: 'Click to select',
                panelEmptyTitle: 'Empty panel',
                panelEmptySub: 'Click to select and tap a thumbnail on the left, or upload an image directly here:',
                btnUploadHere: '📂 + Upload image here',
                btnToPre: '📐 Measure Pre-Op',
                btnToPost: '📐 Measure Post-Op',
                btnPinRef: '📌 Reference',
                btnClearSlot: 'Clear panel',
                wlAuto: 'Auto',
                wlBone: 'Bone',
                wlSoft: 'Soft',
                wlInv: '◐ Inv',
                wlReset: '↺',
                refTitle: '📌 Reference View',
                refBackCd: '💿 Study',
                refPinnedMsg: '📌 Image pinned as side reference (will not interfere with measurements).',
                panelTitle: '🩻 DICOM • Window / Level',
                wwLbl: 'Window Width (Contrast):',
                wlLbl: 'Window Level (Brightness):',
                invBtn: '◐ Invert X-Ray',
                autoBtn: '✨ Auto',
                presetBone: 'Bone',
                presetSoft: 'Soft',
                presetHi: 'High Contr.',
                calBadge: 'Auto-calibrated:',
                calNoneLong: 'No PixelSpacing tag (calibrate manually)',
                patImportBtn: '👤 Import DICOM patient info',
                patImported: '✅ Patient info imported.',
                loading: '🩻 Loading image...',
                loadedOk: '🩻 Image ready to measure',
                errRead: '⚠️ Could not read this file.',
                errComp: '⚠️ Advanced PACS compression not supported by this browser. Export as Uncompressed DICOM or JPG/PNG.',
                noValidFound: '⚠️ No readable DICOM or standard images were found.'
            }
        };

        const stageDicomState = { pre: null, post: null };
        let wlRenderRaf = null;
        let mainPanelCollapsed = false;

        // Estado persistente del visor multipantalla y de la bandeja visual
        const viewerState = {
            trayItems: [],           // [{ id, title, modality, isDicom, isStack, items:[{file,name,instanceNum,sliceLoc}], thumbUrl, thumbStatus }]
            layoutCount: 2,          // 1 | 2 | 3
            activeSlot: 0,           // 0 | 1 | 2
            slots: [null, null, null],
            decodeCache: new Map(),  // LRU máx 16 imágenes
            patientMeta: null,
            pendingUploadSlot: 0,
            thumbQueueRunning: false
        };

        // Estado del Panel de Referencia flotante junto al lienzo de mediciones
        const refState = {
            open: false,
            collapsed: false,
            title: '',
            decoded: null,
            ww: null,
            wl: null,
            invert: false,
            zoom: 1,
            panX: 0,
            panY: 0
        };

        function createEmptySlot(idx) {
            return {
                slotIndex: idx,
                trayId: null,
                sliceIdx: 0,
                decoded: null,
                ww: null,
                wl: null,
                invert: false,
                zoom: 1,
                panX: 0,
                panY: 0,
                errorMsg: '',
                loading: false
            };
        }
        viewerState.slots = [createEmptySlot(0), createEmptySlot(1), createEmptySlot(2)];

        function getLang() {
            try {
                if (typeof currentLang === 'string') return currentLang.toLowerCase().startsWith('es') ? 'es' : 'en';
                if (window.__spLang === 'es' || window.__spLang === 'en') return window.__spLang;
            } catch (e) {}
            return 'en';
        }

        function L() { return I18N_DCM[getLang()]; }

        function esc(s) {
            return String(s || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function notify(msg, isErr) {
            if (typeof updateStatus === 'function') updateStatus(msg, !!isErr);
            else console.log(msg);
        }

        function getActiveStageKey() {
            return (typeof currentStage === 'string' && currentStage === 'post') ? 'post' : 'pre';
        }

        // ====================================================================
        // 1. PARSER BINARIO DICOM PART 10 (FAST HEADER + FULL PIXEL DECODE)
        // ====================================================================
        function readAscii(bytes, offset, len) {
            let out = '';
            const end = Math.min(bytes.length, offset + len);
            for (let i = offset; i < end; i++) {
                const c = bytes[i];
                if (c === 0) break;
                out += String.fromCharCode(c);
            }
            return out.trim();
        }

        function parseMultiFloat(str) {
            if (!str) return [];
            return String(str)
                .split('\\')
                .map(s => parseFloat(s.trim().replace(',', '.')))
                .filter(v => isFinite(v));
        }

        function cleanDicomName(raw) {
            if (!raw) return '';
            return String(raw).replace(/\^+/g, ' ').replace(/\s+/g, ' ').trim();
        }

        function cleanDicomAge(raw) {
            if (!raw) return '';
            const m = String(raw).match(/^0*(\d+)([YMDW])?$/i);
            if (!m) return String(raw).trim();
            const n = parseInt(m[1], 10);
            const u = (m[2] || 'Y').toUpperCase();
            return u === 'Y' ? String(n) : `${n}${u}`;
        }

        function skipUndefinedSequence(dv, bytes, startOff, littleEndian, explicitVR) {
            let off = startOff;
            const len = bytes.length;
            while (off + 8 <= len) {
                const grp = dv.getUint16(off, littleEndian);
                const elm = dv.getUint16(off + 2, littleEndian);
                off += 4;
                if (grp === 0xFFFE && elm === 0xE0DD) return off + 4;
                if (grp === 0xFFFE && elm === 0xE000) {
                    const itemLen = dv.getUint32(off, littleEndian);
                    off += 4;
                    if (itemLen === 0xFFFFFFFF) off = skipUndefinedItem(dv, bytes, off, littleEndian, explicitVR);
                    else off += itemLen;
                } else {
                    return off;
                }
            }
            return off;
        }

        function skipUndefinedItem(dv, bytes, startOff, littleEndian, explicitVR) {
            let off = startOff;
            const len = bytes.length;
            while (off + 8 <= len) {
                const grp = dv.getUint16(off, littleEndian);
                const elm = dv.getUint16(off + 2, littleEndian);
                off += 4;
                if (grp === 0xFFFE && elm === 0xE00D) return off + 4;
                let vr = '', valLen = 0;
                if (explicitVR && grp !== 0xFFFE) {
                    vr = String.fromCharCode(bytes[off], bytes[off + 1]);
                    off += 2;
                    if (LONG_VRS.has(vr)) { off += 2; valLen = dv.getUint32(off, littleEndian); off += 4; }
                    else { valLen = dv.getUint16(off, littleEndian); off += 2; }
                } else {
                    valLen = dv.getUint32(off, littleEndian); off += 4;
                }
                if (valLen === 0xFFFFFFFF) off = skipUndefinedSequence(dv, bytes, off, littleEndian, explicitVR);
                else off += valLen;
            }
            return off;
        }

        function extractEncapsulatedFrame(dv, bytes, startOff) {
            let off = startOff;
            const len = bytes.length;
            const items = [];
            let isFirst = true;
            let basicOffsetTable = null;

            while (off + 8 <= len) {
                const grp = dv.getUint16(off, true);
                const elm = dv.getUint16(off + 2, true);
                const itemLen = dv.getUint32(off + 4, true);
                off += 8;

                if (grp === 0xFFFE && elm === 0xE0DD) break;
                if (grp !== 0xFFFE || elm !== 0xE000) break;

                const sliceEnd = Math.min(len, off + itemLen);
                if (isFirst) {
                    isFirst = false;
                    if (itemLen >= 4) {
                        const offsets = [];
                        for (let k = 0; k + 4 <= itemLen; k += 4) offsets.push(dv.getUint32(off + k, true));
                        basicOffsetTable = offsets;
                    }
                } else if (itemLen > 0) {
                    items.push(bytes.subarray(off, sliceEnd));
                }
                off = sliceEnd;
            }

            if (!items.length) return null;

            let chosen = items;
            if (basicOffsetTable && basicOffsetTable.length > 1) {
                const frame0ByteLimit = basicOffsetTable[1];
                const frame0Items = [];
                let acc = 0;
                for (let i = 0; i < items.length; i++) {
                    if (acc >= frame0ByteLimit && frame0Items.length > 0) break;
                    frame0Items.push(items[i]);
                    acc += items[i].length + 8;
                }
                if (frame0Items.length > 0) chosen = frame0Items;
            }

            if (chosen.length === 1) return chosen[0];
            const totalLen = chosen.reduce((s, a) => s + a.length, 0);
            const merged = new Uint8Array(totalLen);
            let pos = 0;
            for (const part of chosen) { merged.set(part, pos); pos += part.length; }
            return merged;
        }

        function decodeRleLossless(frameBytes, numPixels, bitsAllocated, samplesPerPixel) {
            if (!frameBytes || frameBytes.length < 64) return null;
            const dv = new DataView(frameBytes.buffer, frameBytes.byteOffset, frameBytes.byteLength);
            const numSegs = dv.getUint32(0, true);
            if (numSegs < 1 || numSegs > 15) return null;

            const segOffsets = [];
            for (let s = 0; s < numSegs; s++) segOffsets.push(dv.getUint32(4 + s * 4, true));

            const bytesPerSample = Math.max(1, bitsAllocated >> 3);
            const planeSize = numPixels;
            const planes = [];

            for (let s = 0; s < numSegs; s++) {
                const start = segOffsets[s];
                const end = (s + 1 < numSegs && segOffsets[s + 1] > start) ? segOffsets[s + 1] : frameBytes.length;
                const out = new Uint8Array(planeSize);
                let inPos = start, outPos = 0;

                while (inPos < end && outPos < planeSize) {
                    const n = frameBytes[inPos++];
                    if (n <= 127) {
                        const count = n + 1;
                        for (let k = 0; k < count && inPos < end && outPos < planeSize; k++) out[outPos++] = frameBytes[inPos++];
                    } else if (n >= 129) {
                        const count = 257 - n;
                        const val = inPos < end ? frameBytes[inPos++] : 0;
                        for (let k = 0; k < count && outPos < planeSize; k++) out[outPos++] = val;
                    }
                }
                planes.push(out);
            }

            if (samplesPerPixel === 1 && bytesPerSample === 2 && planes.length >= 2) {
                const combined = new Uint8Array(planeSize * 2);
                for (let i = 0; i < planeSize; i++) {
                    combined[i * 2]     = planes[1][i];
                    combined[i * 2 + 1] = planes[0][i];
                }
                return combined;
            }
            if (samplesPerPixel === 3 && bytesPerSample === 1 && planes.length >= 3) {
                const combined = new Uint8Array(planeSize * 3);
                for (let i = 0; i < planeSize; i++) {
                    combined[i * 3]     = planes[0][i];
                    combined[i * 3 + 1] = planes[1][i];
                    combined[i * 3 + 2] = planes[2][i];
                }
                return combined;
            }
            return planes[0] || null;
        }

        function parseDicomArrayBuffer(arrayBuffer, headerOnly) {
            const bytes = new Uint8Array(arrayBuffer);
            const dv = new DataView(arrayBuffer);
            const len = bytes.length;
            if (len < 132) throw new Error('FILE_TOO_SMALL');

            const hasPreamble = (bytes[128] === 0x44 && bytes[129] === 0x49 && bytes[130] === 0x43 && bytes[131] === 0x4D);
            let off = hasPreamble ? 132 : 0;

            if (!hasPreamble) {
                const g0 = dv.getUint16(0, true);
                if (g0 !== 0x0008 && g0 !== 0x0002) throw new Error('NOT_DICOM');
            }

            const meta = {
                transferSyntax: '1.2.840.10008.1.2.1',
                sopClassUid: '',
                rows: 0,
                cols: 0,
                samplesPerPixel: 1,
                photometric: 'MONOCHROME2',
                planarConfig: 0,
                bitsAllocated: 16,
                bitsStored: 16,
                highBit: 15,
                pixelRep: 0,
                rescaleSlope: 1,
                rescaleIntercept: 0,
                windowCenter: null,
                windowWidth: null,
                pixelSpacing: null,
                imagerPixelSpacing: null,
                magFactor: null,
                modality: '',
                viewPosition: '',
                seriesDesc: '',
                studyDesc: '',
                seriesUid: '',
                seriesNumber: null,
                instanceNumber: null,
                sliceLocation: null,
                patientName: '',
                patientId: '',
                patientAge: '',
                pixelDataOffset: -1,
                pixelDataLength: 0,
                pixelDataEncapsulated: false,
                littleEndian: true
            };

            let explicitVR = true;
            let littleEndian = true;
            let syntaxResolved = !hasPreamble;

            if (!hasPreamble && len >= 8) {
                const maybeVR = String.fromCharCode(bytes[4], bytes[5]);
                explicitVR = /^[A-Z]{2}$/.test(maybeVR);
            }

            while (off + 8 <= len) {
                const peekGroup = dv.getUint16(off, (off < 132 || !syntaxResolved) ? true : littleEndian);

                if (!syntaxResolved && peekGroup !== 0x0002) {
                    syntaxResolved = true;
                    const ts = meta.transferSyntax;
                    if (ts === '1.2.840.10008.1.2') { explicitVR = false; littleEndian = true; }
                    else if (ts === '1.2.840.10008.1.2.2') { explicitVR = true; littleEndian = false; }
                    else { explicitVR = true; littleEndian = true; }
                    meta.littleEndian = littleEndian;
                }

                const isMetaGroup = (!syntaxResolved);
                const curLE = isMetaGroup ? true : littleEndian;
                const curExp = isMetaGroup ? true : explicitVR;

                const grp = dv.getUint16(off, curLE);
                const elm = dv.getUint16(off + 2, curLE);
                off += 4;

                let vr = '', valLen = 0;
                if (grp === 0xFFFE) {
                    valLen = dv.getUint32(off, curLE);
                    off += 4;
                    if (valLen !== 0xFFFFFFFF && valLen > 0) off += valLen;
                    continue;
                }

                if (curExp) {
                    vr = String.fromCharCode(bytes[off], bytes[off + 1]);
                    off += 2;
                    if (LONG_VRS.has(vr)) { off += 2; valLen = dv.getUint32(off, curLE); off += 4; }
                    else { valLen = dv.getUint16(off, curLE); off += 2; }
                } else {
                    valLen = dv.getUint32(off, curLE);
                    off += 4;
                }

                if (grp === 0x7FE0 && elm === 0x0010) {
                    meta.pixelDataOffset = off;
                    meta.pixelDataLength = valLen;
                    meta.pixelDataEncapsulated = (valLen === 0xFFFFFFFF);
                    break;
                }

                if (valLen === 0xFFFFFFFF) {
                    off = skipUndefinedSequence(dv, bytes, off, curLE, curExp);
                    continue;
                }

                if (off + valLen > len) break;

                const tagKey = (grp << 16) | elm;
                switch (tagKey) {
                    case 0x00020002: meta.sopClassUid = readAscii(bytes, off, valLen); break;
                    case 0x00020010: meta.transferSyntax = readAscii(bytes, off, valLen); break;
                    case 0x00080060: meta.modality = readAscii(bytes, off, valLen).toUpperCase(); break;
                    case 0x00081030: meta.studyDesc = readAscii(bytes, off, valLen); break;
                    case 0x0008103E: meta.seriesDesc = readAscii(bytes, off, valLen); break;
                    case 0x00100010: meta.patientName = cleanDicomName(readAscii(bytes, off, valLen)); break;
                    case 0x00100020: meta.patientId = readAscii(bytes, off, valLen); break;
                    case 0x00101010: meta.patientAge = cleanDicomAge(readAscii(bytes, off, valLen)); break;
                    case 0x00185101: meta.viewPosition = readAscii(bytes, off, valLen); break;
                    case 0x00181114: {
                        const m = parseMultiFloat(readAscii(bytes, off, valLen));
                        if (m.length && m[0] > 0.2 && m[0] < 4) meta.magFactor = m[0];
                        break;
                    }
                    case 0x00181164: {
                        const sp = parseMultiFloat(readAscii(bytes, off, valLen));
                        if (sp.length >= 2 && sp[0] > 0 && sp[1] > 0) meta.imagerPixelSpacing = sp;
                        else if (sp.length === 1 && sp[0] > 0) meta.imagerPixelSpacing = [sp[0], sp[0]];
                        break;
                    }
                    case 0x0020000E: meta.seriesUid = readAscii(bytes, off, valLen); break;
                    case 0x00200011: {
                        const sn = parseInt(readAscii(bytes, off, valLen), 10);
                        if (isFinite(sn)) meta.seriesNumber = sn;
                        break;
                    }
                    case 0x00200013: {
                        const ins = parseInt(readAscii(bytes, off, valLen), 10);
                        if (isFinite(ins)) meta.instanceNumber = ins;
                        break;
                    }
                    case 0x00201041: {
                        const sl = parseFloat(readAscii(bytes, off, valLen));
                        if (isFinite(sl)) meta.sliceLocation = sl;
                        break;
                    }
                    case 0x00280002: if (valLen >= 2) meta.samplesPerPixel = dv.getUint16(off, curLE); break;
                    case 0x00280004: meta.photometric = readAscii(bytes, off, valLen).toUpperCase(); break;
                    case 0x00280006: if (valLen >= 2) meta.planarConfig = dv.getUint16(off, curLE); break;
                    case 0x00280010: if (valLen >= 2) meta.rows = dv.getUint16(off, curLE); break;
                    case 0x00280011: if (valLen >= 2) meta.cols = dv.getUint16(off, curLE); break;
                    case 0x00280030: {
                        const sp = parseMultiFloat(readAscii(bytes, off, valLen));
                        if (sp.length >= 2 && sp[0] > 0 && sp[1] > 0) meta.pixelSpacing = sp;
                        else if (sp.length === 1 && sp[0] > 0) meta.pixelSpacing = [sp[0], sp[0]];
                        break;
                    }
                    case 0x00280100: if (valLen >= 2) meta.bitsAllocated = dv.getUint16(off, curLE); break;
                    case 0x00280101: if (valLen >= 2) meta.bitsStored = dv.getUint16(off, curLE); break;
                    case 0x00280102: if (valLen >= 2) meta.highBit = dv.getUint16(off, curLE); break;
                    case 0x00280103: if (valLen >= 2) meta.pixelRep = dv.getUint16(off, curLE); break;
                    case 0x00281050: {
                        const wc = parseMultiFloat(readAscii(bytes, off, valLen));
                        if (wc.length) meta.windowCenter = wc[0];
                        break;
                    }
                    case 0x00281051: {
                        const ww = parseMultiFloat(readAscii(bytes, off, valLen));
                        if (ww.length && ww[0] > 0) meta.windowWidth = ww[0];
                        break;
                    }
                    case 0x00281052: {
                        const ri = parseMultiFloat(readAscii(bytes, off, valLen));
                        if (ri.length) meta.rescaleIntercept = ri[0];
                        break;
                    }
                    case 0x00281053: {
                        const rs = parseMultiFloat(readAscii(bytes, off, valLen));
                        if (rs.length && rs[0] !== 0) meta.rescaleSlope = rs[0];
                        break;
                    }
                }

                off += valLen;
            }

            if (meta.sopClassUid === '1.2.840.10008.1.3.10') throw new Error('IS_DICOMDIR');
            if (!headerOnly && (meta.pixelDataOffset < 0 || !meta.rows || !meta.cols)) throw new Error('NO_PIXEL_DATA');
            if (headerOnly && (!meta.rows || !meta.cols)) throw new Error('NO_IMAGE_DIMS');

            let mmPerPx = null;
            if (meta.pixelSpacing) {
                mmPerPx = (meta.pixelSpacing[0] + meta.pixelSpacing[1]) / 2;
            } else if (meta.imagerPixelSpacing) {
                const rawMm = (meta.imagerPixelSpacing[0] + meta.imagerPixelSpacing[1]) / 2;
                mmPerPx = (meta.magFactor && meta.magFactor > 0.5) ? (rawMm / meta.magFactor) : rawMm;
            }
            meta.cmPerPx = (mmPerPx && mmPerPx > 0.005 && mmPerPx < 10) ? (mmPerPx / 10) : null;

            return { meta, bytes, dv };
        }

        // ====================================================================
        // 2. DECODIFICACIÓN DE PÍXELES + GENERADOR DE MINIATURAS REALES
        // ====================================================================
        function buildRawGrayscaleVolume(rawBytes, meta, littleEndian) {
            const numPx = meta.rows * meta.cols;
            const out = new Float32Array(numPx);
            const dv = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
            const slope = meta.rescaleSlope || 1;
            const intercept = meta.rescaleIntercept || 0;
            const shiftRight = Math.max(0, (meta.highBit + 1) - meta.bitsStored);
            const bitMask = meta.bitsStored >= 16 ? 0xFFFF : ((1 << meta.bitsStored) - 1);
            const signBit = (meta.pixelRep === 1 && meta.bitsStored > 1) ? (1 << (meta.bitsStored - 1)) : 0;
            const signSub = signBit ? (1 << meta.bitsStored) : 0;

            let minV = Infinity, maxV = -Infinity;

            if (meta.bitsAllocated === 16) {
                const limit = Math.min(numPx, Math.floor(rawBytes.byteLength / 2));
                for (let i = 0; i < limit; i++) {
                    let raw = dv.getUint16(i * 2, littleEndian);
                    if (shiftRight > 0) raw = raw >>> shiftRight;
                    raw = raw & bitMask;
                    if (signBit && (raw & signBit)) raw -= signSub;
                    const v = raw * slope + intercept;
                    out[i] = v;
                    if (v < minV) minV = v;
                    if (v > maxV) maxV = v;
                }
            } else {
                const limit = Math.min(numPx, rawBytes.byteLength);
                for (let i = 0; i < limit; i++) {
                    let raw = rawBytes[i];
                    if (meta.pixelRep === 1 && raw > 127) raw -= 256;
                    const v = raw * slope + intercept;
                    out[i] = v;
                    if (v < minV) minV = v;
                    if (v > maxV) maxV = v;
                }
            }

            if (!isFinite(minV) || !isFinite(maxV) || maxV <= minV) { minV = 0; maxV = 255; }

            const sampleStep = Math.max(1, Math.floor(numPx / 16000));
            const samples = [];
            for (let i = 0; i < numPx; i += sampleStep) samples.push(out[i]);
            samples.sort((a, b) => a - b);
            const p02 = samples[Math.floor(samples.length * 0.02)] ?? minV;
            const p98 = samples[Math.floor(samples.length * 0.98)] ?? maxV;

            const autoWW = Math.max(1, p98 - p02);
            const autoWL = (p98 + p02) / 2;

            const initWW = (meta.windowWidth && meta.windowWidth >= 1) ? meta.windowWidth : autoWW;
            const initWL = (meta.windowCenter !== null && isFinite(meta.windowCenter)) ? meta.windowCenter : autoWL;

            return {
                kind: 'gray',
                rows: meta.rows,
                cols: meta.cols,
                pixels: out,
                minVal: minV,
                maxVal: maxV,
                autoWW, autoWL,
                defaultWW: initWW,
                defaultWL: initWL,
                ww: initWW,
                wl: initWL,
                invert: (meta.photometric === 'MONOCHROME1'),
                meta
            };
        }

        function renderGrayscaleVolumeToCanvas(vol, overrideWW, overrideWL, overrideInv) {
            if (!vol._canvas) {
                vol._canvas = document.createElement('canvas');
                vol._canvas.width = vol.cols;
                vol._canvas.height = vol.rows;
                vol._ctx = vol._canvas.getContext('2d');
                vol._imgData = vol._ctx.createImageData(vol.cols, vol.rows);
            }

            const data = vol._imgData.data;
            const px = vol.pixels;
            const n = px.length;
            const ww = Math.max(1, overrideWW !== undefined && overrideWW !== null ? overrideWW : vol.ww);
            const wl = (overrideWL !== undefined && overrideWL !== null) ? overrideWL : vol.wl;
            const low = wl - ww / 2;
            const scale = 255 / ww;
            const inv = (overrideInv !== undefined) ? !!overrideInv : !!vol.invert;

            for (let i = 0; i < n; i++) {
                let g = (px[i] - low) * scale;
                if (g <= 0) g = 0;
                else if (g >= 255) g = 255;
                else g = g | 0;
                if (inv) g = 255 - g;
                const j = i * 4;
                data[j] = g; data[j + 1] = g; data[j + 2] = g; data[j + 3] = 255;
            }

            vol._ctx.putImageData(vol._imgData, 0, 0);
            return vol._canvas;
        }

        function renderRgbRawToCanvas(rawBytes, meta) {
            const c = document.createElement('canvas');
            c.width = meta.cols;
            c.height = meta.rows;
            const cx = c.getContext('2d');
            const imgData = cx.createImageData(meta.cols, meta.rows);
            const data = imgData.data;
            const n = meta.rows * meta.cols;

            if (meta.planarConfig === 1) {
                for (let i = 0; i < n; i++) {
                    const j = i * 4;
                    data[j] = rawBytes[i] || 0;
                    data[j + 1] = rawBytes[i + n] || 0;
                    data[j + 2] = rawBytes[i + 2 * n] || 0;
                    data[j + 3] = 255;
                }
            } else {
                for (let i = 0; i < n; i++) {
                    const j = i * 4, k = i * 3;
                    data[j] = rawBytes[k] || 0;
                    data[j + 1] = rawBytes[k + 1] || 0;
                    data[j + 2] = rawBytes[k + 2] || 0;
                    data[j + 3] = 255;
                }
            }
            cx.putImageData(imgData, 0, 0);
            return c;
        }

        function loadUrlAsImage(url) {
            return new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => reject(new Error('IMG_DECODE_FAIL'));
                img.src = url;
            });
        }

        function canvasToImage(canvasEl) {
            return loadUrlAsImage(canvasEl.toDataURL('image/png'));
        }

        function makeThumbDataUrlFromDrawable(drawable) {
            const maxDim = 132;
            const iw = drawable.naturalWidth || drawable.width || 1;
            const ih = drawable.naturalHeight || drawable.height || 1;
            const r = Math.min(maxDim / iw, maxDim / ih, 1);
            const c = document.createElement('canvas');
            c.width = Math.max(24, Math.round(iw * r));
            c.height = Math.max(24, Math.round(ih * r));
            const g = c.getContext('2d');
            g.fillStyle = '#000';
            g.fillRect(0, 0, c.width, c.height);
            g.drawImage(drawable, 0, 0, c.width, c.height);
            return c.toDataURL('image/jpeg', 0.78);
        }

        async function decodeAnyFileToStudyObject(file) {
            if (IMAGE_EXT_RE.test(file.name || '') || (file.type && file.type.startsWith('image/'))) {
                const url = URL.createObjectURL(file);
                try {
                    const rawImg = await loadUrlAsImage(url);
                    const c = document.createElement('canvas');
                    c.width = rawImg.naturalWidth || rawImg.width;
                    c.height = rawImg.naturalHeight || rawImg.height;
                    c.getContext('2d').drawImage(rawImg, 0, 0);
                    const stableImg = await canvasToImage(c);
                    return {
                        kind: 'image',
                        img: stableImg,
                        meta: { modality: 'IMG', rows: c.height, cols: c.width, bitsStored: 8, cmPerPx: null }
                    };
                } finally {
                    URL.revokeObjectURL(url);
                }
            }

            const buf = await file.arrayBuffer();
            const { meta, bytes, dv } = parseDicomArrayBuffer(buf, false);

            if (meta.pixelDataEncapsulated) {
                const frameBytes = extractEncapsulatedFrame(dv, bytes, meta.pixelDataOffset);
                if (!frameBytes || frameBytes.length < 16) throw new Error('COMPRESSED_UNSUPPORTED');

                if (meta.transferSyntax === '1.2.840.10008.1.2.5') {
                    const decoded = decodeRleLossless(frameBytes, meta.rows * meta.cols, meta.bitsAllocated, meta.samplesPerPixel);
                    if (!decoded) throw new Error('COMPRESSED_UNSUPPORTED');
                    if (meta.samplesPerPixel === 3) {
                        const c = renderRgbRawToCanvas(decoded, meta);
                        return { kind: 'image', img: await canvasToImage(c), meta };
                    }
                    return { kind: 'gray', vol: buildRawGrayscaleVolume(decoded, meta, true), meta };
                }

                const isJpeg = (frameBytes[0] === 0xFF && frameBytes[1] === 0xD8);
                const isJp2  = (frameBytes[0] === 0xFF && frameBytes[1] === 0x4F) || (frameBytes[4] === 0x6A && frameBytes[5] === 0x50);
                const mime = isJpeg ? 'image/jpeg' : (isJp2 ? 'image/jp2' : 'image/jpeg');
                const blob = new Blob([frameBytes], { type: mime });
                const objUrl = URL.createObjectURL(blob);
                try {
                    const rawImg = await loadUrlAsImage(objUrl);
                    const c = document.createElement('canvas');
                    c.width = rawImg.naturalWidth || meta.cols;
                    c.height = rawImg.naturalHeight || meta.rows;
                    c.getContext('2d').drawImage(rawImg, 0, 0);
                    return { kind: 'image', img: await canvasToImage(c), meta };
                } catch (e) {
                    throw new Error('COMPRESSED_UNSUPPORTED');
                } finally {
                    URL.revokeObjectURL(objUrl);
                }
            }

            const byteEnd = Math.min(bytes.length, meta.pixelDataOffset + meta.pixelDataLength);
            const rawSlice = bytes.subarray(meta.pixelDataOffset, byteEnd);
            if (meta.samplesPerPixel === 3) {
                const c = renderRgbRawToCanvas(rawSlice, meta);
                return { kind: 'image', img: await canvasToImage(c), meta };
            }
            return { kind: 'gray', vol: buildRawGrayscaleVolume(rawSlice, meta, meta.littleEndian), meta };
        }

        function getCachedDecode(item) {
            const key = `${item.file.name}_${item.file.size}_${item.file.lastModified}`;
            if (viewerState.decodeCache.has(key)) {
                const val = viewerState.decodeCache.get(key);
                viewerState.decodeCache.delete(key);
                viewerState.decodeCache.set(key, val);
                return Promise.resolve(val);
            }
            return decodeAnyFileToStudyObject(item.file).then(obj => {
                viewerState.decodeCache.set(key, obj);
                if (viewerState.decodeCache.size > 16) {
                    const firstKey = viewerState.decodeCache.keys().next().value;
                    viewerState.decodeCache.delete(firstKey);
                }
                return obj;
            });
        }

        // ====================================================================
        // 3. ESCANEO INTELIGENTE DE CD / ARCHIVOS -> BANDEJA DE MINIATURAS
        //    * Radiografías (<= 8 placas o modalidad CR/DX/IMG): cada placa es una
        //      miniatura individual para que elijas solo las 2 o 3 que quieras ver
        //    * Stacks TAC/RM (> 8 cortes): se agrupan como serie con miniatura central
        // ====================================================================
        async function fastInspectFile(file) {
            if (!file || file.size < 140) return null;
            const name = file.name || '';
            if (SKIP_NAME_RE.test(name) || SKIP_EXT_RE.test(name)) return null;

            if (IMAGE_EXT_RE.test(name) || (file.type && file.type.startsWith('image/'))) {
                const cleanName = name.replace(/\.[^.]+$/, '');
                return {
                    kind: 'image',
                    file,
                    name,
                    displayTitle: cleanName.slice(0, 32),
                    groupKey: `SINGLE_IMG::${file.name}_${file.size}_${file.lastModified}`,
                    modality: 'IMG',
                    seriesNumber: 900,
                    instanceNum: 0,
                    sliceLoc: 0,
                    patientMeta: null
                };
            }

            try {
                const headSlice = file.slice(0, Math.min(file.size, 49152));
                const buf = await headSlice.arrayBuffer();
                const bytes = new Uint8Array(buf);
                const hasDicm = (bytes.length >= 132 && bytes[128] === 0x44 && bytes[129] === 0x49 && bytes[130] === 0x43 && bytes[131] === 0x4D);
                const isDcmExt = /\.(dcm|dicom|ima)$/i.test(name);
                if (!hasDicm && !isDcmExt && /\.[a-z0-9]{2,5}$/i.test(name)) return null;

                const { meta } = parseDicomArrayBuffer(buf, true);
                const rel = (file.webkitRelativePath || name);
                const parts = rel.split('/');
                const folder = parts.length > 1 ? parts[parts.length - 2] : 'DICOM';
                const groupKey = meta.seriesUid || `DCM::${folder}::${meta.modality || ''}::${meta.seriesDesc || ''}`;
                const titleHint = [meta.viewPosition, meta.seriesDesc || meta.studyDesc].filter(Boolean).join(' · ') || name;

                return {
                    kind: 'dicom',
                    file,
                    name,
                    displayTitle: titleHint.slice(0, 36),
                    groupKey,
                    modality: meta.modality || 'DICOM',
                    seriesNumber: meta.seriesNumber !== null ? meta.seriesNumber : 500,
                    instanceNum: meta.instanceNumber !== null ? meta.instanceNumber : 0,
                    sliceLoc: meta.sliceLocation !== null ? meta.sliceLocation : 0,
                    patientMeta: (meta.patientName || meta.patientId || meta.patientAge)
                        ? { patientName: meta.patientName, patientId: meta.patientId, patientAge: meta.patientAge }
                        : null
                };
            } catch (e) {
                return null;
            }
        }

        async function addFilesToTray(fileList, replaceTray) {
            const files = Array.from(fileList || []);
            if (!files.length) return [];

            const statusEl = document.getElementById('sp-cd-scan-status');
            if (statusEl) statusEl.textContent = `${L().scanning} (0 / ${files.length})`;

            const rawGroups = new Map();
            let firstPat = viewerState.patientMeta;

            for (let i = 0; i < files.length; i++) {
                if (i % 18 === 0 && statusEl) {
                    statusEl.textContent = `${L().scanning} (${i} / ${files.length})`;
                    await new Promise(r => setTimeout(r, 0));
                }
                const info = await fastInspectFile(files[i]);
                if (!info) continue;
                if (!firstPat && info.patientMeta) firstPat = info.patientMeta;

                if (!rawGroups.has(info.groupKey)) rawGroups.set(info.groupKey, []);
                rawGroups.get(info.groupKey).push(info);
            }

            viewerState.patientMeta = firstPat;

            const newEntries = [];
            let uidCounter = Date.now();

            rawGroups.forEach((items, gKey) => {
                items.sort((a, b) => {
                    if (a.instanceNum !== b.instanceNum) return a.instanceNum - b.instanceNum;
                    if (a.sliceLoc !== b.sliceLoc) return a.sliceLoc - b.sliceLoc;
                    return a.name.localeCompare(b.name, undefined, { numeric: true });
                });

                const first = items[0];
                const isCrossSectionalStack = (items.length > 8) || (STACK_MODALITIES.has(first.modality) && items.length > 3);

                if (isCrossSectionalStack) {
                    const sPrefix = first.seriesNumber !== 500 ? `S${first.seriesNumber} · ` : '';
                    newEntries.push({
                        id: `tray_${uidCounter++}_${Math.random().toString(36).slice(2, 6)}`,
                        title: `${sPrefix}${first.displayTitle}`.slice(0, 38),
                        modality: first.modality,
                        isDicom: first.kind === 'dicom',
                        isStack: true,
                        seriesNumber: first.seriesNumber,
                        items,
                        thumbUrl: null,
                        thumbStatus: 'pending'
                    });
                } else {
                    // Cada radiografía / placa queda como miniatura individual seleccionable
                    items.forEach((it, idx) => {
                        const suffix = items.length > 1 ? ` #${idx + 1}` : '';
                        newEntries.push({
                            id: `tray_${uidCounter++}_${Math.random().toString(36).slice(2, 6)}`,
                            title: `${it.displayTitle}${suffix}`.slice(0, 38),
                            modality: it.modality,
                            isDicom: it.kind === 'dicom',
                            isStack: false,
                            seriesNumber: it.seriesNumber,
                            items: [it],
                            thumbUrl: null,
                            thumbStatus: 'pending'
                        });
                    });
                }
            });

            newEntries.sort((a, b) => a.seriesNumber - b.seriesNumber);

            if (replaceTray) {
                viewerState.trayItems = newEntries;
            } else {
                // Evitar duplicados exactos por archivo único
                const existingSigs = new Set(viewerState.trayItems.map(t => {
                    const f0 = t.items[0]?.file;
                    return f0 ? `${f0.name}_${f0.size}_${t.items.length}` : t.id;
                }));
                newEntries.forEach(ne => {
                    const f0 = ne.items[0]?.file;
                    const sig = f0 ? `${f0.name}_${f0.size}_${ne.items.length}` : ne.id;
                    if (!existingSigs.has(sig)) {
                        viewerState.trayItems.push(ne);
                        existingSigs.add(sig);
                    }
                });
            }

            renderTrayUI();
            processThumbnailQueue();
            return newEntries;
        }

        async function processThumbnailQueue() {
            if (viewerState.thumbQueueRunning) return;
            viewerState.thumbQueueRunning = true;
            try {
                while (true) {
                    const next = viewerState.trayItems.find(t => t.thumbStatus === 'pending');
                    if (!next) break;
                    next.thumbStatus = 'loading';
                    try {
                        const repItem = next.items[next.items.length > 2 ? Math.floor(next.items.length / 2) : 0];
                        const decoded = await getCachedDecode(repItem);
                        let drawable = null;
                        if (decoded.kind === 'gray' && decoded.vol) {
                            drawable = renderGrayscaleVolumeToCanvas(decoded.vol);
                        } else if (decoded.img) {
                            drawable = decoded.img;
                        }
                        if (drawable) {
                            next.thumbUrl = makeThumbDataUrlFromDrawable(drawable);
                            next.thumbStatus = 'done';
                        } else {
                            next.thumbStatus = 'error';
                        }
                    } catch (e) {
                        next.thumbStatus = 'error';
                    }
                    // Actualizar solo la imagen de esa tarjeta sin re-renderizar toda la lista
                    const imgEl = document.getElementById(`sp-tray-img-${next.id}`);
                    if (imgEl && next.thumbUrl) {
                        imgEl.src = next.thumbUrl;
                        imgEl.classList.remove('hidden');
                        const ph = document.getElementById(`sp-tray-ph-${next.id}`);
                        if (ph) ph.classList.add('hidden');
                    }
                    await new Promise(r => setTimeout(r, 12));
                }
            } finally {
                viewerState.thumbQueueRunning = false;
            }
        }

        // ====================================================================
        // 4. VISOR MULTIPANTALLA (1 / 2 / 3 PANELES SELECCIONABLES)
        // ====================================================================
        function setActiveSlot(slotIdx) {
            if (slotIdx < 0 || slotIdx >= viewerState.layoutCount) return;
            viewerState.activeSlot = slotIdx;
            for (let i = 0; i < 3; i++) updateSlotChromeUI(i);
        }

        function clearSlot(slotIdx) {
            viewerState.slots[slotIdx] = createEmptySlot(slotIdx);
            updateSlotChromeUI(slotIdx);
            drawSlotCanvas(slotIdx);
            updateTrayBadgesOnly();
        }

        function drawSlotCanvas(slotIdx) {
            const slot = viewerState.slots[slotIdx];
            const can = document.getElementById(`sp-cd-can-${slotIdx}`);
            if (!slot || !can) return;

            const wrap = can.parentElement;
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const w = Math.max(100, Math.round(wrap.clientWidth || 280));
            const h = Math.max(100, Math.round(wrap.clientHeight || 240));
            if (can.width !== Math.round(w * dpr) || can.height !== Math.round(h * dpr)) {
                can.width = Math.round(w * dpr);
                can.height = Math.round(h * dpr);
            }

            const g = can.getContext('2d');
            g.save();
            g.scale(dpr, dpr);
            g.fillStyle = '#020617';
            g.fillRect(0, 0, w, h);

            if (slot.loading) {
                g.fillStyle = '#38bdf8';
                g.font = 'bold 12px "Segoe UI", Arial, sans-serif';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillText(L().loading, w / 2, h / 2);
                g.restore();
                return;
            }

            if (slot.errorMsg) {
                g.fillStyle = '#fb7185';
                g.font = '600 11px "Segoe UI", Arial, sans-serif';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillText(slot.errorMsg, w / 2, h / 2, w - 24);
                g.restore();
                return;
            }

            if (!slot.decoded) {
                g.restore();
                return;
            }

            let drawable = null;
            let iw = 1, ih = 1;
            if (slot.decoded.kind === 'gray' && slot.decoded.vol) {
                drawable = renderGrayscaleVolumeToCanvas(slot.decoded.vol, slot.ww, slot.wl, slot.invert);
                iw = drawable.width; ih = drawable.height;
            } else if (slot.decoded.img) {
                drawable = slot.decoded.img;
                iw = drawable.naturalWidth || drawable.width;
                ih = drawable.naturalHeight || drawable.height;
            }

            if (drawable && iw > 0 && ih > 0) {
                const fit = Math.min((w - 10) / iw, (h - 10) / ih);
                const sc = fit * slot.zoom;
                const dw = iw * sc;
                const dh = ih * sc;
                const dx = (w - dw) / 2 + slot.panX;
                const dy = (h - dh) / 2 + slot.panY;

                g.save();
                if (slot.decoded.kind !== 'gray' && slot.invert) g.filter = 'invert(1)';
                g.drawImage(drawable, dx, dy, dw, dh);
                g.restore();

                const tray = viewerState.trayItems.find(t => t.id === slot.trayId);
                const m = slot.decoded.meta || {};
                g.font = '600 10px monospace';
                g.fillStyle = 'rgba(226, 232, 240, 0.90)';
                g.shadowColor = 'rgba(0,0,0,0.95)';
                g.shadowBlur = 3;
                g.textAlign = 'left';
                g.textBaseline = 'top';
                if (tray) g.fillText(tray.title, 8, 8, w - 95);
                if (tray && tray.items.length > 1) {
                    g.fillStyle = '#38bdf8';
                    g.fillText(`${slot.sliceIdx + 1} / ${tray.items.length}`, 8, 22);
                }

                g.textAlign = 'right';
                g.fillStyle = m.cmPerPx ? '#34d399' : '#94a3b8';
                g.fillText(m.cmPerPx ? `${(m.cmPerPx * 10).toFixed(2)} mm/px` : `${iw}×${ih}`, w - 8, 8);

                if (slot.decoded.kind === 'gray' && slot.ww !== null && slot.wl !== null) {
                    g.fillStyle = '#cbd5e1';
                    g.textBaseline = 'bottom';
                    g.fillText(`W:${Math.round(slot.ww)} L:${Math.round(slot.wl)}`, w - 8, h - 8);
                }
            }

            g.restore();
        }

        function updateSlotChromeUI(slotIdx) {
            const tx = L();
            const slot = viewerState.slots[slotIdx];
            const tray = viewerState.trayItems.find(t => t.id === slot.trayId);
            const isAct = (viewerState.activeSlot === slotIdx);

            const card = document.getElementById(`sp-cd-slot-${slotIdx}`);
            const badge = document.getElementById(`sp-cd-badge-${slotIdx}`);
            const emptyOv = document.getElementById(`sp-cd-empty-${slotIdx}`);
            const sliceBar = document.getElementById(`sp-cd-slice-bar-${slotIdx}`);
            const sliceSl  = document.getElementById(`sp-cd-slice-sl-${slotIdx}`);
            const sliceLbl = document.getElementById(`sp-cd-slice-lbl-${slotIdx}`);
            const wlRow    = document.getElementById(`sp-cd-wl-row-${slotIdx}`);
            const actRow   = document.getElementById(`sp-cd-act-row-${slotIdx}`);
            const clrBtn   = document.getElementById(`sp-cd-clr-${slotIdx}`);

            if (card) {
                card.style.borderColor = isAct ? '#38bdf8' : '#1e293b';
                card.style.boxShadow = isAct ? '0 0 0 2px rgba(56,189,248,0.45)' : 'none';
            }
            if (badge) {
                badge.textContent = isAct ? `● ${tx.panelActive}` : tx.panelClickSel;
                badge.className = isAct
                    ? 'text-[9.5px] font-extrabold px-1.5 py-0.5 rounded bg-sky-600 text-white'
                    : 'text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-gray-800 text-gray-400';
            }
            if (emptyOv) {
                emptyOv.classList.toggle('hidden', !!(slot.decoded || slot.loading || slot.errorMsg));
            }
            if (clrBtn) {
                clrBtn.classList.toggle('hidden', !slot.decoded && !slot.errorMsg);
            }

            if (sliceBar && sliceSl && sliceLbl) {
                const multi = !!(tray && tray.items.length > 1);
                sliceBar.classList.toggle('hidden', !multi);
                if (multi) {
                    sliceSl.min = 0;
                    sliceSl.max = tray.items.length - 1;
                    sliceSl.value = slot.sliceIdx;
                    sliceLbl.textContent = `${slot.sliceIdx + 1}/${tray.items.length}`;
                }
            }

            if (wlRow) {
                wlRow.classList.toggle('hidden', !(slot.decoded && slot.decoded.kind === 'gray'));
            }
            if (actRow) {
                actRow.classList.toggle('hidden', !slot.decoded);
            }
        }

        function updateTrayBadgesOnly() {
            viewerState.trayItems.forEach(item => {
                const badgeEl = document.getElementById(`sp-tray-panels-${item.id}`);
                if (!badgeEl) return;
                const activeIn = [];
                for (let i = 0; i < viewerState.layoutCount; i++) {
                    if (viewerState.slots[i] && viewerState.slots[i].trayId === item.id) {
                        activeIn.push(`P${i + 1}`);
                    }
                }
                if (activeIn.length) {
                    badgeEl.textContent = activeIn.join(' · ');
                    badgeEl.classList.remove('hidden');
                } else {
                    badgeEl.classList.add('hidden');
                }
            });
        }

        async function loadTrayItemIntoSlot(slotIdx, trayId, sliceIdx, keepWL) {
            const slot = viewerState.slots[slotIdx];
            const tray = viewerState.trayItems.find(t => t.id === trayId);
            if (!slot || !tray || !tray.items.length) return;

            const clampedIdx = Math.max(0, Math.min(tray.items.length - 1, sliceIdx));
            const sameTray = (slot.trayId === trayId);

            slot.trayId = trayId;
            slot.sliceIdx = clampedIdx;
            slot.loading = true;
            slot.errorMsg = '';
            if (!sameTray) {
                slot.zoom = 1;
                slot.panX = 0;
                slot.panY = 0;
            }
            updateSlotChromeUI(slotIdx);
            updateTrayBadgesOnly();
            drawSlotCanvas(slotIdx);

            try {
                const decoded = await getCachedDecode(tray.items[clampedIdx]);
                if (slot.trayId !== trayId || slot.sliceIdx !== clampedIdx) return;

                slot.decoded = decoded;
                slot.loading = false;
                if (decoded.kind === 'gray' && decoded.vol) {
                    if (!keepWL || !sameTray || slot.ww === null) {
                        slot.ww = decoded.vol.defaultWW;
                        slot.wl = decoded.vol.defaultWL;
                        slot.invert = decoded.vol.invert;
                    }
                } else if (!sameTray) {
                    slot.ww = null; slot.wl = null; slot.invert = false;
                }
            } catch (err) {
                slot.loading = false;
                slot.decoded = null;
                slot.errorMsg = (err && err.message === 'COMPRESSED_UNSUPPORTED') ? L().errComp : L().errRead;
            }

            updateSlotChromeUI(slotIdx);
            drawSlotCanvas(slotIdx);
        }

        function renderTrayUI() {
            const listEl = document.getElementById('sp-cd-tray-list');
            const sumEl  = document.getElementById('sp-cd-scan-status');
            if (!listEl) return;

            const tx = L();
            if (!viewerState.trayItems.length) {
                listEl.innerHTML = `<div class="col-span-2 text-[11px] text-gray-400 p-2 leading-relaxed">${esc(tx.trayEmpty)}</div>`;
                if (sumEl) sumEl.textContent = '';
                return;
            }

            if (sumEl) {
                const patTxt = (viewerState.patientMeta && viewerState.patientMeta.patientName)
                    ? ` • ${viewerState.patientMeta.patientName}`
                    : '';
                sumEl.textContent = `✅ ${viewerState.trayItems.length} ${tx.foundSummary}${patTxt}`;
            }

            listEl.innerHTML = viewerState.trayItems.map(item => {
                const countTxt = item.isStack ? `${item.items.length} ${tx.slicesUnit}` : item.modality;
                const badgeClr = item.isDicom ? 'bg-teal-900/90 text-teal-200' : 'bg-sky-900/90 text-sky-200';
                const hasImg = !!item.thumbUrl;
                return `
                    <button type="button" data-tray-id="${esc(item.id)}" class="group relative bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-sky-400 rounded-lg overflow-hidden flex flex-col text-left transition-all">
                        <div class="relative w-full h-24 bg-black flex items-center justify-center overflow-hidden">
                            <img id="sp-tray-img-${esc(item.id)}" src="${hasImg ? item.thumbUrl : ''}" alt="" class="${hasImg ? '' : 'hidden'} w-full h-full object-contain">
                            <span id="sp-tray-ph-${esc(item.id)}" class="${hasImg ? 'hidden' : ''} text-[10px] text-gray-500 font-bold">${item.thumbStatus === 'error' ? '⚠️' : '🩻 ...'}</span>
                            <span class="absolute top-1 left-1 text-[8.5px] font-bold px-1.5 py-0.2 rounded ${badgeClr}">${esc(countTxt)}</span>
                            <span id="sp-tray-panels-${esc(item.id)}" class="hidden absolute top-1 right-1 text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-sky-500 text-white shadow"></span>
                        </div>
                        <div class="px-1.5 py-1 text-[9.5px] font-semibold text-gray-200 truncate w-full">${esc(item.title)}</div>
                    </button>
                `;
            }).join('');

            listEl.querySelectorAll('[data-tray-id]').forEach(btn => {
                btn.onclick = () => {
                    const id = btn.getAttribute('data-tray-id');
                    const item = viewerState.trayItems.find(t => t.id === id);
                    if (!item) return;
                    const startIdx = item.items.length > 2 ? Math.floor(item.items.length / 2) : 0;
                    // Carga ESTRICTAMENTE en el panel ACTIVO seleccionado (no toca los otros paneles)
                    loadTrayItemIntoSlot(viewerState.activeSlot, item.id, startIdx, false);
                };
            });

            updateTrayBadgesOnly();
        }

        function applySplitLayout(count) {
            viewerState.layoutCount = (count === 1 || count === 3) ? count : 2;
            if (viewerState.activeSlot >= viewerState.layoutCount) {
                viewerState.activeSlot = 0;
            }

            const grid = document.getElementById('sp-cd-slots-grid');
            if (grid) {
                const isNarrow = window.innerWidth < 720;
                if (viewerState.layoutCount === 1) grid.style.gridTemplateColumns = '1fr';
                else if (viewerState.layoutCount === 2) grid.style.gridTemplateColumns = isNarrow ? '1fr' : '1fr 1fr';
                else grid.style.gridTemplateColumns = isNarrow ? '1fr' : '1fr 1fr 1fr';
            }

            for (let i = 0; i < 3; i++) {
                const el = document.getElementById(`sp-cd-slot-${i}`);
                if (el) el.classList.toggle('hidden', i >= viewerState.layoutCount);
                updateSlotChromeUI(i);
            }

            document.querySelectorAll('[data-cd-lay]').forEach(b => {
                const n = Number(b.getAttribute('data-cd-lay'));
                const act = n === viewerState.layoutCount;
                b.className = act
                    ? 'flex items-center gap-1 px-2 py-1 rounded text-[11px] font-extrabold bg-sky-600 text-white border border-sky-400 shadow'
                    : 'flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
            });

            updateTrayBadgesOnly();
            requestAnimationFrame(() => {
                for (let i = 0; i < viewerState.layoutCount; i++) drawSlotCanvas(i);
            });
        }

        function bindSlotInteractions(slotIdx) {
            const card = document.getElementById(`sp-cd-slot-${slotIdx}`);
            const can = document.getElementById(`sp-cd-can-${slotIdx}`);
            if (!card || !can || can.dataset.bound === '1') return;
            can.dataset.bound = '1';

            card.addEventListener('mousedown', () => setActiveSlot(slotIdx));
            card.addEventListener('touchstart', () => setActiveSlot(slotIdx), { passive: true });

            let dragMode = null;
            let lastX = 0, lastY = 0;
            let pinchDist0 = 0, zoom0 = 1;

            can.addEventListener('mousedown', (e) => {
                setActiveSlot(slotIdx);
                const slot = viewerState.slots[slotIdx];
                if (!slot || !slot.decoded) return;
                if (e.button === 2 && slot.decoded.kind === 'gray') dragMode = 'wl';
                else if (e.button === 0) dragMode = (e.shiftKey && slot.decoded.kind === 'gray') ? 'wl' : 'pan';
                lastX = e.clientX; lastY = e.clientY;
            });

            can.addEventListener('contextmenu', e => e.preventDefault());

            window.addEventListener('mousemove', (e) => {
                if (!dragMode) return;
                const slot = viewerState.slots[slotIdx];
                if (!slot || !slot.decoded) return;
                const dx = e.clientX - lastX, dy = e.clientY - lastY;
                lastX = e.clientX; lastY = e.clientY;

                if (dragMode === 'pan') {
                    slot.panX += dx; slot.panY += dy;
                    drawSlotCanvas(slotIdx);
                } else if (dragMode === 'wl' && slot.decoded.kind === 'gray' && slot.decoded.vol) {
                    const span = Math.max(100, slot.decoded.vol.maxVal - slot.decoded.vol.minVal);
                    const step = span / 320;
                    slot.ww = Math.max(1, (slot.ww || slot.decoded.vol.defaultWW) + dx * step);
                    slot.wl = (slot.wl !== null ? slot.wl : slot.decoded.vol.defaultWL) + dy * step;
                    drawSlotCanvas(slotIdx);
                }
            });

            window.addEventListener('mouseup', () => { dragMode = null; });

            can.addEventListener('wheel', (e) => {
                const slot = viewerState.slots[slotIdx];
                if (!slot || !slot.decoded) return;
                e.preventDefault();
                setActiveSlot(slotIdx);

                const tray = viewerState.trayItems.find(t => t.id === slot.trayId);
                if (tray && tray.items.length > 1 && !e.ctrlKey) {
                    const dir = e.deltaY > 0 ? 1 : -1;
                    loadTrayItemIntoSlot(slotIdx, slot.trayId, slot.sliceIdx + dir, true);
                } else {
                    const factor = e.deltaY < 0 ? 1.12 : 0.89;
                    slot.zoom = Math.max(0.4, Math.min(8, slot.zoom * factor));
                    drawSlotCanvas(slotIdx);
                }
            }, { passive: false });

            can.addEventListener('touchstart', (e) => {
                setActiveSlot(slotIdx);
                const slot = viewerState.slots[slotIdx];
                if (!slot || !slot.decoded) return;
                if (e.touches.length === 1) {
                    dragMode = 'pan';
                    lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
                } else if (e.touches.length === 2) {
                    dragMode = 'pinch';
                    pinchDist0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) || 1;
                    zoom0 = slot.zoom;
                }
            }, { passive: true });

            can.addEventListener('touchmove', (e) => {
                const slot = viewerState.slots[slotIdx];
                if (!slot || !slot.decoded || !dragMode) return;
                e.preventDefault();
                if (dragMode === 'pan' && e.touches.length === 1) {
                    const dx = e.touches[0].clientX - lastX, dy = e.touches[0].clientY - lastY;
                    lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
                    slot.panX += dx; slot.panY += dy;
                    drawSlotCanvas(slotIdx);
                } else if (dragMode === 'pinch' && e.touches.length === 2) {
                    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
                    slot.zoom = Math.max(0.4, Math.min(8, zoom0 * (d / pinchDist0)));
                    drawSlotCanvas(slotIdx);
                }
            }, { passive: false });

            can.addEventListener('touchend', () => { dragMode = null; });
        }

        // ====================================================================
        // 5. ENVÍO AL LIENZO PRINCIPAL (UNO A LA VEZ) + PANEL DE REFERENCIA
        // ====================================================================
        function fitCameraToNewImage(img) {
            try { if (typeof deactivateTool === 'function') deactivateTool(); } catch (e) {}
            try { if (typeof dragObj !== 'undefined') dragObj = null; } catch (e) {}

            ['empty-state','upload-prompt','canvas-placeholder','drop-zone','welcome-overlay','no-image-msg','upload-overlay','initial-prompt']
                .forEach(id => { const el = document.getElementById(id); if (el) el.classList.add('hidden'); });

            const container = document.getElementById('canvas-container') || (typeof canvas !== 'undefined' && canvas ? canvas.parentElement : null);
            if (typeof canvas !== 'undefined' && canvas) {
                canvas.classList.remove('hidden');
                canvas.style.pointerEvents = 'auto';
                canvas.style.touchAction = 'none';
                if (container) {
                    const rect = container.getBoundingClientRect();
                    if (rect.width > 40 && rect.height > 40) {
                        canvas.width = Math.round(rect.width);
                        canvas.height = Math.round(rect.height);
                    }
                }
            }

            if (typeof resizeCanvas === 'function') { try { resizeCanvas(); } catch (e) {} }
            if (typeof resetView === 'function') { try { resetView(); } catch (e) {} }
            else if (typeof fitImageToCanvas === 'function') { try { fitImageToCanvas(); } catch (e) {} }
            else if (typeof fitToScreen === 'function') { try { fitToScreen(); } catch (e) {} }

            const iw = img.naturalWidth || img.width || 1;
            const ih = img.naturalHeight || img.height || 1;
            if (typeof canvas !== 'undefined' && canvas && canvas.width > 0 && canvas.height > 0) {
                const exactFit = Math.min(canvas.width / iw, canvas.height / ih) * 0.96;
                try { if (typeof baseScale !== 'undefined') baseScale = exactFit; } catch (e) {}
                try { if (typeof zoomScale !== 'undefined') zoomScale = 1; } catch (e) {}
                try { if (typeof panX !== 'undefined') panX = (canvas.width - iw * exactFit) / 2; } catch (e) {}
                try { if (typeof panY !== 'undefined') panY = (canvas.height - ih * exactFit) / 2; } catch (e) {}
            }
        }

        function applyDicomImageToCurrentStage(img, dcmObj, preserveView) {
            const stKey = getActiveStageKey();
            stageDicomState[stKey] = dcmObj;
            bgImage = img;
            if (typeof stageData !== 'undefined' && stageData && stageData[stKey]) {
                stageData[stKey].bgImage = img;
            }
            if (!preserveView) {
                if (dcmObj && dcmObj.meta && dcmObj.meta.cmPerPx) {
                    window.cmPerPx = dcmObj.meta.cmPerPx;
                    if (typeof stageData !== 'undefined' && stageData && stageData[stKey]) {
                        stageData[stKey].cmPerPx = dcmObj.meta.cmPerPx;
                    }
                }
                fitCameraToNewImage(img);
            }
            if (typeof draw === 'function') draw();
            if (!preserveView) {
                requestAnimationFrame(() => {
                    fitCameraToNewImage(img);
                    if (typeof draw === 'function') draw();
                });
            }
        }

        async function sendSlotToMainPlanner(slotIdx, targetStage) {
            const slot = viewerState.slots[slotIdx];
            if (!slot || !slot.decoded) return;

            if (typeof switchStage === 'function' && getActiveStageKey() !== targetStage) {
                try { switchStage(targetStage); } catch (e) {}
            }

            let img = null;
            let mainObj = null;

            if (slot.decoded.kind === 'gray' && slot.decoded.vol) {
                const vol = slot.decoded.vol;
                const volClone = {
                    ...vol,
                    _canvas: null,
                    _ctx: null,
                    _imgData: null,
                    ww: slot.ww !== null ? slot.ww : vol.ww,
                    wl: slot.wl !== null ? slot.wl : vol.wl,
                    invert: !!slot.invert
                };
                const c = renderGrayscaleVolumeToCanvas(volClone);
                img = await canvasToImage(c);
                mainObj = volClone;
            } else if (slot.decoded.img) {
                img = slot.decoded.img;
                mainObj = { kind: 'rendered', meta: slot.decoded.meta };
            }

            if (!img) return;

            const modal = document.getElementById('sp-cd-viewer-modal');
            if (modal) modal.classList.add('hidden');

            applyDicomImageToCurrentStage(img, mainObj, false);
            if (mainObj && mainObj.kind === 'gray') {
                openOrRefreshMainDicomPanel(mainObj, true);
            }

            const m = mainObj.meta || {};
            const calNote = m.cmPerPx
                ? ` • ${L().calBadge} ${(m.cmPerPx * 10).toFixed(3)} mm/px`
                : ` • ${L().calNoneLong}`;
            notify(`${L().loadedOk} (${targetStage.toUpperCase()})${calNote}`, false);
        }

        // Panel flotante de Referencia junto al lienzo principal (no interfiere con mediciones)
        function drawReferenceCanvas() {
            const can = document.getElementById('sp-ref-canvas');
            if (!can || !refState.decoded) return;
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const w = can.parentElement ? Math.max(160, can.parentElement.clientWidth) : 250;
            const h = 290;
            can.width = Math.round(w * dpr);
            can.height = Math.round(h * dpr);

            const g = can.getContext('2d');
            g.save();
            g.scale(dpr, dpr);
            g.fillStyle = '#020617';
            g.fillRect(0, 0, w, h);

            let drawable = null;
            let iw = 1, ih = 1;
            if (refState.decoded.kind === 'gray' && refState.decoded.vol) {
                drawable = renderGrayscaleVolumeToCanvas(refState.decoded.vol, refState.ww, refState.wl, refState.invert);
                iw = drawable.width; ih = drawable.height;
            } else if (refState.decoded.img) {
                drawable = refState.decoded.img;
                iw = drawable.naturalWidth || drawable.width;
                ih = drawable.naturalHeight || drawable.height;
            }
            if (drawable) {
                const fit = Math.min((w - 8) / iw, (h - 8) / ih);
                const sc = fit * refState.zoom;
                const dw = iw * sc, dh = ih * sc;
                const dx = (w - dw) / 2 + refState.panX;
                const dy = (h - dh) / 2 + refState.panY;
                if (refState.decoded.kind !== 'gray' && refState.invert) g.filter = 'invert(1)';
                g.drawImage(drawable, dx, dy, dw, dh);
            }
            g.restore();
        }

        function ensureReferencePanel() {
            let panel = document.getElementById('sp-ref-panel');
            if (panel) return panel;

            const container = document.getElementById('canvas-container') || document.body;
            panel = document.createElement('div');
            panel.id = 'sp-ref-panel';
            panel.className = 'hidden absolute top-14 right-2 sm:right-3 bg-gray-950/95 border border-sky-500/85 rounded-xl shadow-2xl z-40 backdrop-blur-md select-none text-xs text-gray-200 overflow-hidden';
            panel.style.width = window.innerWidth < 640 ? '235px' : '275px';
            panel.style.maxWidth = '92vw';

            panel.innerHTML = `
                <div id="sp-ref-hdr" class="flex items-center justify-between gap-1.5 bg-gray-900 px-2.5 py-2 border-b border-gray-800 cursor-move">
                    <span id="sp-ref-title" class="font-bold text-sky-300 text-[11px] truncate pointer-events-none">📌 Referencia</span>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button" id="sp-ref-back-cd" class="bg-teal-800/80 hover:bg-teal-700 text-teal-100 rounded px-1.5 py-0.5 text-[10px] font-bold">💿</button>
                        <button type="button" id="sp-ref-min" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">−</button>
                        <button type="button" id="sp-ref-close" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">&times;</button>
                    </div>
                </div>
                <div id="sp-ref-body" class="p-2 space-y-1.5 cursor-default">
                    <div class="bg-black rounded-lg overflow-hidden border border-gray-800">
                        <canvas id="sp-ref-canvas" style="width:100%;height:290px;display:block;touch-action:none;cursor:grab;"></canvas>
                    </div>
                    <div class="flex items-center justify-between gap-1 text-[10px]">
                        <div class="flex items-center gap-1">
                            <button type="button" id="sp-ref-zin" class="bg-gray-800 hover:bg-gray-700 text-white px-2 py-0.5 rounded font-bold">+</button>
                            <button type="button" id="sp-ref-zout" class="bg-gray-800 hover:bg-gray-700 text-white px-2 py-0.5 rounded font-bold">−</button>
                            <button type="button" id="sp-ref-zrst" class="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-0.5 rounded font-semibold">↺</button>
                        </div>
                        <button type="button" id="sp-ref-inv" class="bg-gray-800 hover:bg-gray-700 text-amber-200 px-2 py-0.5 rounded font-bold">◐</button>
                    </div>
                </div>
            `;

            container.appendChild(panel);

            ['mousedown', 'touchstart', 'pointerdown', 'wheel'].forEach(ev => {
                panel.addEventListener(ev, e => e.stopPropagation(), { passive: ev === 'wheel' || ev === 'touchstart' });
            });

            // Arrastre del recuadro de referencia desde la barra de título
            const hdr = document.getElementById('sp-ref-hdr');
            let dragP = null;
            const startD = (cx, cy) => {
                const r = panel.getBoundingClientRect();
                const pr = (panel.offsetParent || document.body).getBoundingClientRect();
                panel.style.right = 'auto';
                panel.style.left = `${r.left - pr.left}px`;
                panel.style.top = `${r.top - pr.top}px`;
                dragP = { sx: cx, sy: cy, ox: r.left - pr.left, oy: r.top - pr.top };
            };
            const moveD = (cx, cy) => {
                if (!dragP) return;
                const pw = panel.offsetParent ? panel.offsetParent.clientWidth : window.innerWidth;
                const ph = panel.offsetParent ? panel.offsetParent.clientHeight : window.innerHeight;
                panel.style.left = `${Math.max(4, Math.min(pw - panel.offsetWidth - 4, dragP.ox + (cx - dragP.sx)))}px`;
                panel.style.top = `${Math.max(4, Math.min(ph - 42, dragP.oy + (cy - dragP.sy)))}px`;
            };
            const endD = () => { dragP = null; };

            hdr.addEventListener('mousedown', e => { if (e.target.tagName !== 'BUTTON') startD(e.clientX, e.clientY); });
            window.addEventListener('mousemove', e => { if (dragP) moveD(e.clientX, e.clientY); });
            window.addEventListener('mouseup', endD);
            hdr.addEventListener('touchstart', e => { if (e.target.tagName !== 'BUTTON' && e.touches.length === 1) startD(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
            window.addEventListener('touchmove', e => { if (dragP && e.touches.length === 1) moveD(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
            window.addEventListener('touchend', endD);

            // Paneo y zoom propios dentro del lienzo de referencia
            const rCan = document.getElementById('sp-ref-canvas');
            let panRef = null;
            rCan.addEventListener('mousedown', e => { panRef = { lx: e.clientX, ly: e.clientY }; });
            window.addEventListener('mousemove', e => {
                if (!panRef) return;
                refState.panX += (e.clientX - panRef.lx);
                refState.panY += (e.clientY - panRef.ly);
                panRef.lx = e.clientX; panRef.ly = e.clientY;
                drawReferenceCanvas();
            });
            window.addEventListener('mouseup', () => { panRef = null; });
            rCan.addEventListener('wheel', e => {
                e.preventDefault();
                refState.zoom = Math.max(0.5, Math.min(6, refState.zoom * (e.deltaY < 0 ? 1.12 : 0.89)));
                drawReferenceCanvas();
            }, { passive: false });
            rCan.addEventListener('touchstart', e => { if (e.touches.length === 1) panRef = { lx: e.touches[0].clientX, ly: e.touches[0].clientY }; }, { passive: true });
            rCan.addEventListener('touchmove', e => {
                if (!panRef || e.touches.length !== 1) return;
                e.preventDefault();
                refState.panX += (e.touches[0].clientX - panRef.lx);
                refState.panY += (e.touches[0].clientY - panRef.ly);
                panRef.lx = e.touches[0].clientX; panRef.ly = e.touches[0].clientY;
                drawReferenceCanvas();
            }, { passive: false });
            rCan.addEventListener('touchend', () => { panRef = null; });

            document.getElementById('sp-ref-back-cd').onclick = openCdMultiViewerModal;
            document.getElementById('sp-ref-close').onclick = () => { refState.open = false; panel.classList.add('hidden'); };
            document.getElementById('sp-ref-min').onclick = () => {
                refState.collapsed = !refState.collapsed;
                document.getElementById('sp-ref-body').classList.toggle('hidden', refState.collapsed);
                document.getElementById('sp-ref-min').innerText = refState.collapsed ? '+' : '−';
            };
            document.getElementById('sp-ref-zin').onclick = () => { refState.zoom = Math.min(6, refState.zoom * 1.2); drawReferenceCanvas(); };
            document.getElementById('sp-ref-zout').onclick = () => { refState.zoom = Math.max(0.5, refState.zoom * 0.82); drawReferenceCanvas(); };
            document.getElementById('sp-ref-zrst').onclick = () => { refState.zoom = 1; refState.panX = 0; refState.panY = 0; drawReferenceCanvas(); };
            document.getElementById('sp-ref-inv').onclick = () => { refState.invert = !refState.invert; drawReferenceCanvas(); };

            return panel;
        }

        function pinSlotAsReference(slotIdx) {
            const slot = viewerState.slots[slotIdx];
            if (!slot || !slot.decoded) return;
            const tray = viewerState.trayItems.find(t => t.id === slot.trayId);

            refState.decoded = slot.decoded;
            refState.ww = slot.ww;
            refState.wl = slot.wl;
            refState.invert = slot.invert;
            refState.zoom = 1;
            refState.panX = 0;
            refState.panY = 0;
            refState.title = tray ? tray.title : L().refTitle;
            refState.open = true;
            refState.collapsed = false;

            const panel = ensureReferencePanel();
            document.getElementById('sp-ref-title').textContent = `📌 ${refState.title}`;
            document.getElementById('sp-ref-back-cd').textContent = L().refBackCd;
            document.getElementById('sp-ref-body').classList.remove('hidden');
            document.getElementById('sp-ref-min').innerText = '−';
            panel.classList.remove('hidden');

            const modal = document.getElementById('sp-cd-viewer-modal');
            if (modal) modal.classList.add('hidden');

            requestAnimationFrame(drawReferenceCanvas);
            notify(L().refPinnedMsg, false);
        }

        // ====================================================================
        // 6. MODAL DEL VISOR DE CD + MULTIPANTALLA (1 / 2 / 3)
        // ====================================================================
        function ensureCdMultiViewerModal() {
            let modal = document.getElementById('sp-cd-viewer-modal');
            if (modal) return modal;

            const tx = L();
            modal = document.createElement('div');
            modal.id = 'sp-cd-viewer-modal';
            modal.style.zIndex = '2147483644';
            modal.className = 'hidden fixed inset-0 bg-black/92 flex items-center justify-center p-1.5 sm:p-3 backdrop-blur-sm';

            const makeSlotHtml = (idx) => `
                <div id="sp-cd-slot-${idx}" class="bg-gray-950 border-2 border-gray-800 rounded-xl flex flex-col overflow-hidden min-h-[250px] transition-all">
                    <div class="bg-gray-900 px-2 py-1.5 border-b border-gray-800 flex items-center justify-between gap-1 text-[10px] shrink-0">
                        <div class="flex items-center gap-1.5 min-w-0">
                            <span class="font-extrabold text-white">Panel ${idx + 1}</span>
                            <span id="sp-cd-badge-${idx}" class="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-gray-800 text-gray-400"></span>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button type="button" data-slot-upload="${idx}" class="bg-teal-700/85 hover:bg-teal-600 text-white px-2 py-0.5 rounded font-bold" title="${esc(tx.btnUploadHere)}">+ 📂</button>
                            <button type="button" data-slot-zoom="${idx}:in" class="bg-gray-800 hover:bg-gray-700 text-gray-200 px-1.5 py-0.5 rounded font-bold">+</button>
                            <button type="button" data-slot-zoom="${idx}:out" class="bg-gray-800 hover:bg-gray-700 text-gray-200 px-1.5 py-0.5 rounded font-bold">−</button>
                            <button type="button" data-slot-zoom="${idx}:reset" class="bg-gray-800 hover:bg-gray-700 text-gray-300 px-1.5 py-0.5 rounded font-semibold">${esc(tx.wlReset)}</button>
                            <button type="button" id="sp-cd-clr-${idx}" data-slot-clear="${idx}" title="${esc(tx.btnClearSlot)}" class="hidden bg-red-900/75 hover:bg-red-700 text-red-100 px-1.5 py-0.5 rounded font-bold">&times;</button>
                        </div>
                    </div>

                    <div class="relative flex-1 bg-black min-h-[190px] overflow-hidden">
                        <canvas id="sp-cd-can-${idx}" style="width:100%;height:100%;display:block;touch-action:none;cursor:grab;"></canvas>
                        <div id="sp-cd-empty-${idx}" class="absolute inset-0 flex flex-col items-center justify-center p-4 text-center gap-2.5 bg-gray-950/60">
                            <div class="text-xs font-bold text-gray-300">Panel ${idx + 1}</div>
                            <p class="text-[10.5px] text-gray-400 max-w-[230px] leading-snug">${esc(tx.panelEmptySub)}</p>
                            <button type="button" data-slot-upload="${idx}" class="bg-teal-600 hover:bg-teal-500 text-white font-bold px-3 py-1.5 rounded-lg text-[11px] shadow transition-colors">${esc(tx.btnUploadHere)}</button>
                        </div>
                    </div>

                    <div id="sp-cd-slice-bar-${idx}" class="hidden bg-gray-900/95 px-2 py-1 border-t border-gray-800 flex items-center gap-1.5 text-[10px] shrink-0">
                        <button type="button" data-slot-step="${idx}:-1" class="bg-gray-800 hover:bg-gray-700 text-white px-1.5 py-0.5 rounded font-bold">◀</button>
                        <input type="range" id="sp-cd-slice-sl-${idx}" min="0" max="0" value="0" class="flex-1 accent-sky-400">
                        <button type="button" data-slot-step="${idx}:1" class="bg-gray-800 hover:bg-gray-700 text-white px-1.5 py-0.5 rounded font-bold">▶</button>
                        <span id="sp-cd-slice-lbl-${idx}" class="font-bold text-sky-300 min-w-[38px] text-right">1/1</span>
                    </div>

                    <div id="sp-cd-wl-row-${idx}" class="hidden bg-gray-900/80 px-2 py-1 border-t border-gray-800 flex items-center justify-between gap-1 text-[10px] shrink-0">
                        <button type="button" data-slot-wl="${idx}:auto" class="flex-1 bg-teal-800/80 hover:bg-teal-700 text-white font-bold py-0.5 rounded">${esc(tx.wlAuto)}</button>
                        <button type="button" data-slot-wl="${idx}:bone" class="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 font-bold py-0.5 rounded">${esc(tx.wlBone)}</button>
                        <button type="button" data-slot-wl="${idx}:soft" class="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 font-bold py-0.5 rounded">${esc(tx.wlSoft)}</button>
                        <button type="button" data-slot-wl="${idx}:inv" class="bg-gray-800 hover:bg-gray-700 text-amber-200 font-bold px-1.5 py-0.5 rounded">${esc(tx.wlInv)}</button>
                    </div>

                    <div id="sp-cd-act-row-${idx}" class="hidden bg-gray-950 px-2 py-1.5 border-t border-gray-800 flex flex-wrap gap-1 text-[10px] shrink-0">
                        <button type="button" data-slot-send="${idx}:pre" class="flex-1 bg-emerald-700 hover:bg-emerald-600 text-white font-bold py-1 px-1.5 rounded transition-colors whitespace-nowrap">${esc(tx.btnToPre)}</button>
                        <button type="button" data-slot-send="${idx}:post" class="flex-1 bg-sky-700 hover:bg-sky-600 text-white font-bold py-1 px-1.5 rounded transition-colors whitespace-nowrap">${esc(tx.btnToPost)}</button>
                        <button type="button" data-slot-pin="${idx}" class="bg-indigo-700/90 hover:bg-indigo-600 text-white font-bold py-1 px-2 rounded transition-colors whitespace-nowrap" title="Mantener visible al lado mientras mides otra placa">${esc(tx.btnPinRef)}</button>
                    </div>
                </div>
            `;

            modal.innerHTML = `
                <div class="bg-gray-900 border-2 border-teal-500/80 rounded-xl w-full h-[94vh] max-w-[1480px] flex flex-col overflow-hidden shadow-2xl text-xs text-gray-200" onclick="event.stopPropagation()">
                    <!-- Header -->
                    <div class="bg-gray-950 px-3.5 py-2.5 border-b border-gray-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
                        <div>
                            <h3 id="sp-cd-title" class="text-teal-300 font-bold text-sm">${esc(tx.modalTitle)}</h3>
                            <p id="sp-cd-sub" class="text-[10px] text-gray-400">${esc(tx.modalSub)}</p>
                        </div>
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <button type="button" id="sp-cd-btn-dir" class="bg-teal-600 hover:bg-teal-500 text-white font-extrabold px-3 py-1.5 rounded-lg text-xs shadow transition-colors">${esc(tx.btnOpenCD)}</button>
                            <button type="button" id="sp-cd-btn-files" class="bg-sky-700 hover:bg-sky-600 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow transition-colors">${esc(tx.btnAddFiles)}</button>

                            <!-- Recuadro selector visual de división de pantallas (1 | 2 | 3) -->
                            <div class="flex items-center gap-1 bg-gray-900 border border-sky-500/60 rounded-lg px-2 py-1 ml-1">
                                <span id="sp-cd-lay-lbl" class="text-[10px] text-sky-300 font-bold mr-1">${esc(tx.layoutLbl)}</span>
                                <button type="button" data-cd-lay="1" title="1 pantalla"><span>▭</span><span>1</span></button>
                                <button type="button" data-cd-lay="2" title="2 pantallas divididas"><span>▯▯</span><span>2</span></button>
                                <button type="button" data-cd-lay="3" title="3 pantallas divididas"><span>▯▯▯</span><span>3</span></button>
                            </div>

                            <button type="button" id="sp-cd-close" class="text-gray-300 hover:text-white bg-gray-800 rounded-lg px-2.5 py-1.5 font-bold text-sm">&times;</button>
                        </div>
                    </div>

                    <!-- Inputs ocultos -->
                    <input type="file" id="sp-cd-dir-input" webkitdirectory directory multiple class="hidden">
                    <input type="file" id="sp-cd-files-input" multiple class="hidden">
                    <input type="file" id="sp-cd-slot-file-input" class="hidden">

                    <!-- Cuerpo: Bandeja de miniaturas a la izquierda + 1/2/3 paneles a la derecha -->
                    <div class="flex-1 flex flex-col md:flex-row overflow-hidden">
                        <div class="w-full md:w-72 bg-gray-950/90 border-b md:border-b-0 md:border-r border-gray-800 flex flex-col shrink-0 max-h-[30vh] md:max-h-none">
                            <div class="px-3 py-2 border-b border-gray-800 flex items-center justify-between gap-2">
                                <span id="sp-cd-tray-hdr" class="text-[10.5px] font-bold uppercase text-sky-400">${esc(tx.trayHdr)}</span>
                                <button type="button" id="sp-cd-clear-tray" class="text-[10px] text-gray-400 hover:text-rose-400 font-bold">${esc(tx.btnClearTray)}</button>
                            </div>
                            <div id="sp-cd-scan-status" class="px-3 py-1 text-[10px] text-emerald-300 font-semibold empty:hidden"></div>
                            <div id="sp-cd-tray-list" class="p-2 grid grid-cols-2 gap-2 overflow-y-auto flex-1 content-start"></div>
                            <div id="sp-cd-tray-hint" class="hidden md:block px-3 py-2 border-t border-gray-800 text-[9.5px] text-gray-500 leading-snug">${esc(tx.trayHint)}</div>
                        </div>

                        <div id="sp-cd-slots-grid" class="flex-1 p-2 grid gap-2 overflow-y-auto bg-black/60" style="grid-template-columns: 1fr 1fr;">
                            ${makeSlotHtml(0)}
                            ${makeSlotHtml(1)}
                            ${makeSlotHtml(2)}
                        </div>
                    </div>
                </div>
            `;

            modal.addEventListener('click', () => modal.classList.add('hidden'));
            document.body.appendChild(modal);

            document.getElementById('sp-cd-close').onclick = () => modal.classList.add('hidden');
            document.getElementById('sp-cd-btn-dir').onclick = () => document.getElementById('sp-cd-dir-input').click();
            document.getElementById('sp-cd-btn-files').onclick = () => document.getElementById('sp-cd-files-input').click();
            document.getElementById('sp-cd-clear-tray').onclick = () => {
                viewerState.trayItems = [];
                viewerState.decodeCache.clear();
                viewerState.slots = [createEmptySlot(0), createEmptySlot(1), createEmptySlot(2)];
                renderTrayUI();
                for (let i = 0; i < 3; i++) { updateSlotChromeUI(i); drawSlotCanvas(i); }
            };

            // Leer CD / Carpeta: llena la bandeja visual de miniaturas SIN borrar ni forzar las pantallas
            document.getElementById('sp-cd-dir-input').onchange = async (e) => {
                const fl = e.target.files;
                if (fl && fl.length) await addFilesToTray(fl, false);
                e.target.value = '';
            };

            // Agregar Archivo(s) desde barra superior: añade a la bandeja (y si es 1 solo archivo y el panel activo está vacío, lo carga SOLO en el panel activo)
            document.getElementById('sp-cd-files-input').onchange = async (e) => {
                const fl = e.target.files;
                if (fl && fl.length) {
                    const added = await addFilesToTray(fl, false);
                    if (added.length === 1 && !viewerState.slots[viewerState.activeSlot].decoded) {
                        loadTrayItemIntoSlot(viewerState.activeSlot, added[0].id, 0, false);
                    }
                }
                e.target.value = '';
            };

            // Subir imagen directo dentro de UN panel específico (Panel 1, 2 o 3) sin afectar los demás
            document.getElementById('sp-cd-slot-file-input').onchange = async (e) => {
                const fl = e.target.files;
                const targetSlot = viewerState.pendingUploadSlot;
                if (fl && fl.length) {
                    const added = await addFilesToTray(fl, false);
                    if (added.length > 0) {
                        setActiveSlot(targetSlot);
                        const startIdx = added[0].items.length > 2 ? Math.floor(added[0].items.length / 2) : 0;
                        loadTrayItemIntoSlot(targetSlot, added[0].id, startIdx, false);
                    }
                }
                e.target.value = '';
            };

            modal.querySelectorAll('[data-cd-lay]').forEach(btn => {
                btn.onclick = () => applySplitLayout(Number(btn.getAttribute('data-cd-lay')));
            });

            modal.querySelectorAll('[data-slot-upload]').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    const idx = Number(btn.getAttribute('data-slot-upload'));
                    setActiveSlot(idx);
                    viewerState.pendingUploadSlot = idx;
                    document.getElementById('sp-cd-slot-file-input').click();
                };
            });

            modal.querySelectorAll('[data-slot-clear]').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    clearSlot(Number(btn.getAttribute('data-slot-clear')));
                };
            });

            modal.querySelectorAll('[data-slot-zoom]').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    const [iStr, act] = btn.getAttribute('data-slot-zoom').split(':');
                    const i = Number(iStr);
                    const slot = viewerState.slots[i];
                    if (!slot) return;
                    if (act === 'in') slot.zoom = Math.min(8, slot.zoom * 1.2);
                    else if (act === 'out') slot.zoom = Math.max(0.4, slot.zoom * 0.82);
                    else { slot.zoom = 1; slot.panX = 0; slot.panY = 0; }
                    drawSlotCanvas(i);
                };
            });

            modal.querySelectorAll('[data-slot-step]').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    const [iStr, dStr] = btn.getAttribute('data-slot-step').split(':');
                    const i = Number(iStr);
                    const slot = viewerState.slots[i];
                    if (slot && slot.trayId) loadTrayItemIntoSlot(i, slot.trayId, slot.sliceIdx + Number(dStr), true);
                };
            });

            for (let i = 0; i < 3; i++) {
                const sl = document.getElementById(`sp-cd-slice-sl-${i}`);
                if (sl) {
                    sl.addEventListener('input', function() {
                        const slot = viewerState.slots[i];
                        if (slot && slot.trayId) loadTrayItemIntoSlot(i, slot.trayId, Number(this.value) || 0, true);
                    });
                }
                bindSlotInteractions(i);
            }

            modal.querySelectorAll('[data-slot-wl]').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    const [iStr, preset] = btn.getAttribute('data-slot-wl').split(':');
                    const i = Number(iStr);
                    const slot = viewerState.slots[i];
                    if (!slot || !slot.decoded || slot.decoded.kind !== 'gray' || !slot.decoded.vol) return;
                    const v = slot.decoded.vol;
                    if (preset === 'auto') { slot.ww = v.defaultWW; slot.wl = v.defaultWL; }
                    else if (preset === 'bone') { slot.ww = Math.max(1, v.autoWW * 0.75); slot.wl = v.autoWL + v.autoWW * 0.08; }
                    else if (preset === 'soft') { slot.ww = Math.max(1, v.autoWW * 1.30); slot.wl = v.autoWL - v.autoWW * 0.06; }
                    else if (preset === 'inv') { slot.invert = !slot.invert; }
                    drawSlotCanvas(i);
                };
            });

            modal.querySelectorAll('[data-slot-send]').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    const [iStr, stageKey] = btn.getAttribute('data-slot-send').split(':');
                    sendSlotToMainPlanner(Number(iStr), stageKey);
                };
            });

            modal.querySelectorAll('[data-slot-pin]').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    pinSlotAsReference(Number(btn.getAttribute('data-slot-pin')));
                };
            });

            renderTrayUI();
            applySplitLayout(viewerState.layoutCount);
            return modal;
        }

        function openCdMultiViewerModal() {
            const modal = ensureCdMultiViewerModal();
            const tx = L();
            document.getElementById('sp-cd-title').textContent = tx.modalTitle;
            document.getElementById('sp-cd-sub').textContent = tx.modalSub;
            document.getElementById('sp-cd-btn-dir').textContent = tx.btnOpenCD;
            document.getElementById('sp-cd-btn-files').textContent = tx.btnAddFiles;
            document.getElementById('sp-cd-lay-lbl').textContent = tx.layoutLbl;
            document.getElementById('sp-cd-tray-hdr').textContent = tx.trayHdr;
            document.getElementById('sp-cd-clear-tray').textContent = tx.btnClearTray;
            const hint = document.getElementById('sp-cd-tray-hint');
            if (hint) hint.textContent = tx.trayHint;

            modal.classList.remove('hidden');
            renderTrayUI();
            applySplitLayout(viewerState.layoutCount);
        }

        window.openCdMultiViewerModal = openCdMultiViewerModal;
        window.openDicomFileDialog = openCdMultiViewerModal;

        // ====================================================================
        // 7. PANEL FLOTANTE DE VENTANA / NIVEL PARA EL LIENZO PRINCIPAL
        // ====================================================================
        function scheduleLiveWLUpdate(vol) {
            if (!vol || vol.kind !== 'gray') return;
            if (wlRenderRaf) cancelAnimationFrame(wlRenderRaf);
            wlRenderRaf = requestAnimationFrame(() => {
                wlRenderRaf = null;
                const c = renderGrayscaleVolumeToCanvas(vol);
                const img = new Image();
                img.onload = () => applyDicomImageToCurrentStage(img, vol, true);
                img.src = c.toDataURL('image/jpeg', 0.92);
            });
        }

        function importDicomPatientToForm(meta) {
            if (!meta) return;
            window._spPatientCache = window._spPatientCache || { name: '', id: '', age: '' };
            if (meta.patientName) window._spPatientCache.name = meta.patientName;
            if (meta.patientId)   window._spPatientCache.id   = meta.patientId;
            if (meta.patientAge)  window._spPatientCache.age  = meta.patientAge;

            const setIfFound = (ids, v) => {
                if (!v) return;
                ids.forEach(id => {
                    const el = document.getElementById(id);
                    if (el && el.tagName === 'INPUT') {
                        el.value = v;
                        el.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                });
            };
            setIfFound(['pat-name', 'patient-name', 'input-patient-name', 'pdf-pat-name'], meta.patientName);
            setIfFound(['pat-id', 'patient-id', 'input-patient-id', 'pdf-pat-id'], meta.patientId);
            setIfFound(['pat-age', 'patient-age', 'input-patient-age', 'pdf-pat-age'], meta.patientAge);
            notify(L().patImported, false);
        }

        function ensureMainDicomPanel() {
            let panel = document.getElementById('sp-dicom-wl-panel');
            if (panel) return panel;

            const container = document.getElementById('canvas-container') || document.body;
            panel = document.createElement('div');
            panel.id = 'sp-dicom-wl-panel';
            panel.className = 'hidden absolute top-14 left-2 sm:left-3 bg-gray-950/95 border border-teal-500/80 rounded-xl shadow-2xl z-40 backdrop-blur-md select-none text-xs text-gray-200 overflow-hidden';
            panel.style.width = window.innerWidth < 640 ? '255px' : '280px';
            panel.style.maxWidth = '92vw';

            panel.innerHTML = `
                <div id="sp-dcm-hdr" class="flex items-center justify-between gap-2 bg-gray-900 px-3 py-2 border-b border-gray-800 cursor-move">
                    <span id="sp-dcm-title" class="font-bold text-teal-300 text-[11.5px] pointer-events-none">🩻 DICOM • Window / Level</span>
                    <div class="flex items-center gap-1">
                        <button type="button" id="sp-dcm-min" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">−</button>
                        <button type="button" id="sp-dcm-close" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">&times;</button>
                    </div>
                </div>
                <div id="sp-dcm-body" class="p-2.5 space-y-2 cursor-default">
                    <div id="sp-dcm-meta" class="bg-gray-900/90 border border-gray-800 rounded-lg px-2 py-1.5 text-[10px] text-gray-300 space-y-0.5"></div>
                    <div id="sp-dcm-wl-controls" class="space-y-2">
                        <div class="flex gap-1">
                            <button type="button" id="sp-dcm-p-auto" class="flex-1 bg-teal-700/80 hover:bg-teal-600 text-white font-bold py-1 rounded text-[10px]">✨ Auto</button>
                            <button type="button" id="sp-dcm-p-bone" class="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 font-bold py-1 rounded text-[10px]">Hueso</button>
                            <button type="button" id="sp-dcm-p-soft" class="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 font-bold py-1 rounded text-[10px]">Suave</button>
                            <button type="button" id="sp-dcm-p-hi" class="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 font-bold py-1 rounded text-[10px]">Alto</button>
                        </div>
                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span id="sp-dcm-ww-lbl" class="text-gray-400">Ventana:</span><span id="sp-dcm-ww-val" class="font-bold text-teal-300">-</span></div>
                            <input type="range" id="sp-dcm-ww-sl" min="1" max="4096" value="2000" class="w-full accent-teal-400">
                        </div>
                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span id="sp-dcm-wl-lbl" class="text-gray-400">Nivel:</span><span id="sp-dcm-wl-val" class="font-bold text-sky-300">-</span></div>
                            <input type="range" id="sp-dcm-wl-sl" min="-1000" max="4096" value="1000" class="w-full accent-sky-400">
                        </div>
                        <button type="button" id="sp-dcm-invert" class="w-full bg-gray-800 hover:bg-gray-700 text-amber-200 border border-gray-700 rounded py-1 text-[10.5px] font-bold">◐ Invertir Rx</button>
                    </div>
                    <button type="button" id="sp-dcm-import-pat" class="hidden w-full bg-sky-800/80 hover:bg-sky-700 text-sky-100 border border-sky-500/60 rounded py-1.5 text-[10.5px] font-bold">👤 Cargar datos de paciente DICOM</button>
                </div>
            `;

            container.appendChild(panel);

            ['mousedown', 'touchstart', 'pointerdown', 'wheel'].forEach(ev => {
                panel.addEventListener(ev, e => e.stopPropagation(), { passive: ev === 'wheel' || ev === 'touchstart' });
            });

            const hdr = document.getElementById('sp-dcm-hdr');
            let dragP = null;
            const startD = (cx, cy) => {
                const r = panel.getBoundingClientRect();
                const pr = (panel.offsetParent || document.body).getBoundingClientRect();
                panel.style.left = `${r.left - pr.left}px`;
                panel.style.top = `${r.top - pr.top}px`;
                dragP = { sx: cx, sy: cy, ox: r.left - pr.left, oy: r.top - pr.top };
            };
            const moveD = (cx, cy) => {
                if (!dragP) return;
                const pw = panel.offsetParent ? panel.offsetParent.clientWidth : window.innerWidth;
                const ph = panel.offsetParent ? panel.offsetParent.clientHeight : window.innerHeight;
                panel.style.left = `${Math.max(4, Math.min(pw - panel.offsetWidth - 4, dragP.ox + (cx - dragP.sx)))}px`;
                panel.style.top = `${Math.max(4, Math.min(ph - 42, dragP.oy + (cy - dragP.sy)))}px`;
            };
            const endD = () => { dragP = null; };

            hdr.addEventListener('mousedown', e => { if (e.target.tagName !== 'BUTTON') startD(e.clientX, e.clientY); });
            window.addEventListener('mousemove', e => { if (dragP) moveD(e.clientX, e.clientY); });
            window.addEventListener('mouseup', endD);
            hdr.addEventListener('touchstart', e => { if (e.target.tagName !== 'BUTTON' && e.touches.length === 1) startD(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
            window.addEventListener('touchmove', e => { if (dragP && e.touches.length === 1) moveD(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
            window.addEventListener('touchend', endD);

            document.getElementById('sp-dcm-close').onclick = () => panel.classList.add('hidden');
            document.getElementById('sp-dcm-min').onclick = () => {
                mainPanelCollapsed = !mainPanelCollapsed;
                document.getElementById('sp-dcm-body').classList.toggle('hidden', mainPanelCollapsed);
                document.getElementById('sp-dcm-min').innerText = mainPanelCollapsed ? '+' : '−';
            };

            const getCurVol = () => stageDicomState[getActiveStageKey()];

            document.getElementById('sp-dcm-ww-sl').addEventListener('input', function() {
                const vol = getCurVol();
                if (!vol || vol.kind !== 'gray') return;
                vol.ww = Math.max(1, Number(this.value));
                document.getElementById('sp-dcm-ww-val').textContent = Math.round(vol.ww);
                scheduleLiveWLUpdate(vol);
            });
            document.getElementById('sp-dcm-wl-sl').addEventListener('input', function() {
                const vol = getCurVol();
                if (!vol || vol.kind !== 'gray') return;
                vol.wl = Number(this.value);
                document.getElementById('sp-dcm-wl-val').textContent = Math.round(vol.wl);
                scheduleLiveWLUpdate(vol);
            });
            document.getElementById('sp-dcm-invert').onclick = () => {
                const vol = getCurVol();
                if (!vol || vol.kind !== 'gray') return;
                vol.invert = !vol.invert;
                scheduleLiveWLUpdate(vol);
            };
            const applyPreset = (wwMul, wlShiftFrac) => {
                const vol = getCurVol();
                if (!vol || vol.kind !== 'gray') return;
                vol.ww = Math.max(1, vol.autoWW * wwMul);
                vol.wl = vol.autoWL + vol.autoWW * wlShiftFrac;
                openOrRefreshMainDicomPanel(vol, false);
                scheduleLiveWLUpdate(vol);
            };
            document.getElementById('sp-dcm-p-auto').onclick = () => {
                const vol = getCurVol();
                if (!vol || vol.kind !== 'gray') return;
                vol.ww = vol.defaultWW; vol.wl = vol.defaultWL;
                openOrRefreshMainDicomPanel(vol, false);
                scheduleLiveWLUpdate(vol);
            };
            document.getElementById('sp-dcm-p-bone').onclick = () => applyPreset(0.75, 0.08);
            document.getElementById('sp-dcm-p-soft').onclick = () => applyPreset(1.30, -0.06);
            document.getElementById('sp-dcm-p-hi').onclick   = () => applyPreset(0.45, 0.02);
            document.getElementById('sp-dcm-import-pat').onclick = () => {
                const vol = getCurVol();
                if (vol && vol.meta) importDicomPatientToForm(vol.meta);
            };

            return panel;
        }

        function openOrRefreshMainDicomPanel(dcmObj, forceShow) {
            const panel = ensureMainDicomPanel();
            const tx = L();
            document.getElementById('sp-dcm-title').textContent = tx.panelTitle;
            document.getElementById('sp-dcm-ww-lbl').textContent = tx.wwLbl;
            document.getElementById('sp-dcm-wl-lbl').textContent = tx.wlLbl;
            document.getElementById('sp-dcm-invert').textContent = tx.invBtn;
            document.getElementById('sp-dcm-p-auto').textContent = tx.autoBtn;
            document.getElementById('sp-dcm-p-bone').textContent = tx.presetBone;
            document.getElementById('sp-dcm-p-soft').textContent = tx.presetSoft;
            document.getElementById('sp-dcm-p-hi').textContent = tx.presetHi;
            document.getElementById('sp-dcm-import-pat').textContent = tx.patImportBtn;

            if (!dcmObj || !dcmObj.meta) { panel.classList.add('hidden'); return; }

            const m = dcmObj.meta;
            const calHtml = m.cmPerPx
                ? `<div class="text-emerald-400 font-bold">📏 ${esc(tx.calBadge)} ${(m.cmPerPx * 10).toFixed(3)} mm/px</div>`
                : `<div class="text-amber-300">📏 ${esc(tx.calNoneLong)}</div>`;
            document.getElementById('sp-dcm-meta').innerHTML = `
                <div class="flex justify-between"><span>${esc(m.modality || 'DICOM')}</span><strong class="text-white">${m.cols}×${m.rows} • ${m.bitsStored}b</strong></div>
                ${calHtml}
            `;

            const wlBox = document.getElementById('sp-dcm-wl-controls');
            if (dcmObj.kind === 'gray') {
                wlBox.classList.remove('hidden');
                const span = Math.max(10, dcmObj.maxVal - dcmObj.minVal);
                const wwSl = document.getElementById('sp-dcm-ww-sl');
                const wlSl = document.getElementById('sp-dcm-wl-sl');
                wwSl.min = 1; wwSl.max = Math.max(20, Math.round(span * 1.5));
                wwSl.step = span > 200 ? Math.max(1, Math.round(span / 400)) : 1;
                wwSl.value = Math.round(dcmObj.ww);
                wlSl.min = Math.round(dcmObj.minVal); wlSl.max = Math.round(dcmObj.maxVal);
                wlSl.step = span > 200 ? Math.max(1, Math.round(span / 400)) : 1;
                wlSl.value = Math.round(dcmObj.wl);
                document.getElementById('sp-dcm-ww-val').textContent = Math.round(dcmObj.ww);
                document.getElementById('sp-dcm-wl-val').textContent = Math.round(dcmObj.wl);
            } else {
                wlBox.classList.add('hidden');
            }

            const hasPat = !!(m.patientName || m.patientId || m.patientAge);
            document.getElementById('sp-dcm-import-pat').classList.toggle('hidden', !hasPat);

            if (forceShow) {
                mainPanelCollapsed = false;
                document.getElementById('sp-dcm-body').classList.remove('hidden');
                document.getElementById('sp-dcm-min').innerText = '−';
                panel.classList.remove('hidden');
            }
        }

        // ====================================================================
        // 8. INTEGRACIÓN LIMPIA CON BARRA SUPERIOR, IMAGE LOADER Y DRAG & DROP
        // ====================================================================
        async function processSingleDicomDirectly(file) {
            if (!file) return;
            notify(L().loading, false);
            try {
                const obj = await decodeAnyFileToStudyObject(file);
                let img = null, mainObj = null;
                if (obj.kind === 'gray' && obj.vol) {
                    img = await canvasToImage(renderGrayscaleVolumeToCanvas(obj.vol));
                    mainObj = obj.vol;
                } else {
                    img = obj.img;
                    mainObj = { kind: 'rendered', meta: obj.meta };
                }
                applyDicomImageToCurrentStage(img, mainObj, false);
                if (mainObj.kind === 'gray') openOrRefreshMainDicomPanel(mainObj, true);
                const m = obj.meta || {};
                const calNote = m.cmPerPx ? ` • ${L().calBadge} ${(m.cmPerPx * 10).toFixed(3)} mm/px` : '';
                notify(`${L().loadedOk} (${m.cols}×${m.rows})${calNote}`, false);
            } catch (err) {
                notify((err && err.message === 'COMPRESSED_UNSUPPORTED') ? L().errComp : L().errRead, true);
            }
        }

        const nativeLoader = document.getElementById('imageLoader');
        if (nativeLoader) {
            const curAccept = nativeLoader.getAttribute('accept') || '';
            if (curAccept && !curAccept.includes('.dcm')) {
                nativeLoader.setAttribute('accept', curAccept + ',.dcm,.dicom,application/dicom');
            }
            nativeLoader.addEventListener('change', function(e) {
                const f = e.target.files && e.target.files[0];
                if (f && /\.(dcm|dicom)$/i.test(f.name || '')) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    processSingleDicomDirectly(f);
                    e.target.value = '';
                }
            }, true);
        }

        const dropTarget = document.getElementById('canvas-container') || document.body;
        if (dropTarget) {
            dropTarget.addEventListener('dragover', (e) => {
                if (e.dataTransfer && e.dataTransfer.types && Array.from(e.dataTransfer.types).includes('Files')) {
                    e.preventDefault();
                }
            });
            dropTarget.addEventListener('drop', (e) => {
                const fl = e.dataTransfer && e.dataTransfer.files;
                if (!fl || !fl.length) return;
                if (fl.length > 1) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    openCdMultiViewerModal();
                    addFilesToTray(fl, false);
                } else if (/\.(dcm|dicom)$/i.test(fl[0].name || '') || fl[0].type === 'application/dicom') {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    processSingleDicomDirectly(fl[0]);
                }
            }, true);
        }

        function findHeaderToolbarRow(header) {
            const strip = header.querySelector('.sp-icon-strip-scroll');
            if (strip) return strip;
            const anchor = document.getElementById('btn-top-commercial') ||
                           document.getElementById('btn-top-pdf') ||
                           document.getElementById('btn-top-legal');
            if (anchor && header.contains(anchor)) return anchor.parentNode;
            return null;
        }

        function injectDicomButtons() {
            const tx = L();
            const header = document.querySelector('header');
            if (header) {
                const toolbar = findHeaderToolbarRow(header);
                if (toolbar) {
                    let btn = document.getElementById('btn-top-dicom');
                    if (!btn) {
                        btn = document.createElement('button');
                        btn.id = 'btn-top-dicom';
                        btn.type = 'button';
                        btn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:3px;flex-shrink:0;background:rgba(13,148,136,0.28);color:#5eead4;border:1px solid rgba(45,212,191,0.72);padding:5px 8px;border-radius:6px;font-size:11.5px;font-weight:800;line-height:1;cursor:pointer;white-space:nowrap;';
                        btn.onclick = (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            openCdMultiViewerModal();
                        };
                        const calBadge = document.getElementById('sp-cal-badge');
                        if (calBadge && calBadge.parentNode === toolbar) toolbar.insertBefore(btn, calBadge.nextSibling);
                        else toolbar.insertBefore(btn, toolbar.firstElementChild);
                    }
                    btn.textContent = tx.btnTop;
                    btn.title = tx.btnTopTip;
                }
            }

            const curVol = stageDicomState[getActiveStageKey()];
            if (document.getElementById('sp-dicom-wl-panel') && curVol) {
                openOrRefreshMainDicomPanel(curVol, false);
            }
        }

        if (typeof switchStage === 'function') {
            const prevSw = switchStage;
            switchStage = function() {
                const r = prevSw.apply(this, arguments);
                const vol = stageDicomState[getActiveStageKey()];
                const panel = document.getElementById('sp-dicom-wl-panel');
                if (panel) {
                    if (vol) openOrRefreshMainDicomPanel(vol, false);
                    else panel.classList.add('hidden');
                }
                return r;
            };
        }

        if (typeof resetAllStudy === 'function') {
            const prevReset = resetAllStudy;
            resetAllStudy = function() {
                stageDicomState.pre = null;
                stageDicomState.post = null;
                const p = document.getElementById('sp-dicom-wl-panel');
                if (p) p.classList.add('hidden');
                return prevReset.apply(this, arguments);
            };
        }

        if (typeof setLanguage === 'function') {
            const prevLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevLang.apply(this, arguments);
                injectDicomButtons();
                return r;
            };
        }

        window.addEventListener('resize', () => {
            const modal = document.getElementById('sp-cd-viewer-modal');
            if (modal && !modal.classList.contains('hidden')) {
                applySplitLayout(viewerState.layoutCount);
            }
        });

        document.addEventListener('sp-lang-sync', injectDicomButtons);
        window.addEventListener('load', () => {
            injectDicomButtons();
            setTimeout(injectDicomButtons, 500);
            setTimeout(injectDicomButtons, 1400);
        });
        injectDicomButtons();
    } catch (err) {
        console.warn('Módulo dicom_pro V3:', err);
    }
})();
