// ============================================================================
// MÓDULO INDEPENDIENTE V2 (dicom_pro.js): LECTOR UNIVERSAL DE CD / ESTUDIOS + MULTIPANTALLA (1 / 2 / 3)
// - 100% local en el navegador (privacidad médica total, sin subir estudios a la nube)
// - Lee CDs hospitalarios y carpetas completas (webkitdirectory) o múltiples archivos sueltos:
//   * Acepta DICOM (.dcm, .dicom y archivos SIN extensión como IM00001) + JPG / PNG / WebP / BMP
//   * Pre-escaneo rápido por encabezados (no satura la memoria incluso en CDs con cientos de cortes)
//   * Agrupa automáticamente por Series (TAC, RM, Rx) ordenadas por número de corte (InstanceNumber)
// - VISOR MULTIPANTALLA (1, 2 o 3 paneles simultáneos):
//   * Zoom, paneo, Window/Level (contraste/brillo), inversión, presets (Hueso/Suave/Alto) y
//     navegación de cortes independiente por panel (rueda del mouse, deslizador o botones)
//   * Envía cualquier placa o corte directo a Planificar en Pre-Qx o Post-Qx con autocalibración real
// - Mantiene intacta la carga normal de imágenes y el panel flotante W/L del visor principal
// ============================================================================

(function() {
    try {
        const LONG_VRS = new Set(['OB','OD','OF','OL','OV','OW','SQ','SV','UC','UN','UR','UT','UV']);
        const IMAGE_EXT_RE = /\.(jpe?g|png|webp|bmp|gif)$/i;
        const SKIP_EXT_RE = /\.(exe|dll|bat|inf|ini|txt|xml|html?|htm|js|css|pdf|zip|rar|cab|msi|ico|ttf|woff2?|json|csv|doc|docx|xls|xlsx|log|dat|bin|cfg|sys|jar|app|dmg|sh)$/i;
        const SKIP_NAME_RE = /^(dicomdir|autorun\.inf|thumbs\.db|\.ds_store|desktop\.ini|readme.*)$/i;

        const I18N_DCM = {
            es: {
                btnTop: '💿 CD / DICOM',
                btnTopTip: 'Abrir CD, carpeta de estudio o DICOM / imágenes y visor multipantalla (1-3 paneles)',
                modalTitle: '💿 Visor de CD, Estudios y Multipantalla (DICOM + Imágenes)',
                modalSub: 'Lee CDs hospitalarios, carpetas o archivos (DICOM, JPG, PNG) sin subir datos a internet',
                btnOpenCD: '💿 Abrir CD / Carpeta',
                btnOpenFiles: '📄 Abrir Archivo(s)',
                btnQuickSingle: '⚡ Cargar directo al visor',
                layoutLbl: 'Pantalla:',
                seriesHdr: 'Series / Imágenes del Estudio',
                seriesEmpty: 'Inserta tu CD en la PC y pulsa "💿 Abrir CD / Carpeta" (selecciona la unidad del CD o la carpeta del estudio), o usa "📄 Abrir Archivo(s)" en PC, tablet o celular.',
                scanning: '🔍 Escaneando estudio...',
                foundSummary: 'series / grupos detectados',
                slicesUnit: 'cortes',
                imgUnit: 'img',
                panelActive: 'ACTIVO',
                panelEmpty: 'Toca una serie o imagen a la izquierda para verla aquí',
                btnToPre: '📐 Planificar Pre-Qx',
                btnToPost: '📐 Planificar Post-Qx',
                wlAuto: 'Auto',
                wlBone: 'Hueso',
                wlSoft: 'Suave',
                wlInv: '◐ Inv',
                wlReset: '↺ Reset',
                calOk: 'Autocalibrado',
                calNone: 'Sin escala mm',
                // Panel flotante en visor principal
                panelTitle: '🩻 Visor DICOM • Ventana / Nivel',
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
                loading: '🩻 Procesando archivo...',
                loadedOk: '🩻 Estudio cargado',
                errRead: '⚠️ No se pudo leer el archivo.',
                errComp: '⚠️ Compresión PACS avanzada no decodificable en este navegador. Expórtalo como DICOM sin comprimir o JPG/PNG.',
                noValidFound: '⚠️ No se encontraron imágenes ni archivos DICOM legibles en la selección.'
            },
            en: {
                btnTop: '💿 CD / DICOM',
                btnTopTip: 'Open hospital CD, study folder, DICOM/images & split-screen viewer (1-3 panels)',
                modalTitle: '💿 CD, Study & Split-Screen Viewer (DICOM + Images)',
                modalSub: 'Reads hospital CDs, folders, or files (DICOM, JPG, PNG) locally in your browser',
                btnOpenCD: '💿 Open CD / Folder',
                btnOpenFiles: '📄 Open File(s)',
                btnQuickSingle: '⚡ Load directly to canvas',
                layoutLbl: 'Layout:',
                seriesHdr: 'Study Series / Images',
                seriesEmpty: 'Insert the CD on your PC and click "💿 Open CD / Folder" (select the CD drive or study folder), or use "📄 Open File(s)" on PC, tablet, or phone.',
                scanning: '🔍 Scanning study...',
                foundSummary: 'series / groups found',
                slicesUnit: 'slices',
                imgUnit: 'img',
                panelActive: 'ACTIVE',
                panelEmpty: 'Select a series or image on the left to view it here',
                btnToPre: '📐 Plan in Pre-Op',
                btnToPost: '📐 Plan in Post-Op',
                wlAuto: 'Auto',
                wlBone: 'Bone',
                wlSoft: 'Soft',
                wlInv: '◐ Inv',
                wlReset: '↺ Reset',
                calOk: 'Auto-calibrated',
                calNone: 'No mm scale',
                panelTitle: '🩻 DICOM Viewer • Window / Level',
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
                loading: '🩻 Processing file...',
                loadedOk: '🩻 Study loaded',
                errRead: '⚠️ Could not read this file.',
                errComp: '⚠️ Advanced PACS compression not supported natively by this browser. Export as Uncompressed DICOM or JPG/PNG.',
                noValidFound: '⚠️ No readable DICOM or standard images were found in the selection.'
            }
        };

        // Estado del visor principal (Ventana/Nivel en vivo por fase pre/post)
        const stageDicomState = { pre: null, post: null };
        let wlRenderRaf = null;
        let mainPanelCollapsed = false;

        // Estado del Visor de CD / Multipantalla (1, 2 o 3 paneles)
        const viewerState = {
            seriesList: [],          // [{ id, title, modality, isDicom, items: [{file, kind, instanceNum, sliceLoc, name}], thumbUrl }]
            layoutCount: 2,          // 1 | 2 | 3
            activeSlot: 0,           // 0 | 1 | 2
            slots: [null, null, null],
            decodeCache: new Map(),  // fileKey -> decoded object (LRU máx 14 entradas)
            patientMeta: null
        };

        function createEmptySlot(idx) {
            return {
                slotIndex: idx,
                seriesId: null,
                sliceIdx: 0,
                decoded: null,       // { kind: 'gray'|'image', vol?, img?, meta? }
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
        // 1. PARSER BINARIO DICOM PART 10 (HEADER FAST-SCAN + DECODIFICACIÓN FULL)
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
                    case 0x00080060: meta.modality = readAscii(bytes, off, valLen); break;
                    case 0x00081030: meta.studyDesc = readAscii(bytes, off, valLen); break;
                    case 0x0008103E: meta.seriesDesc = readAscii(bytes, off, valLen); break;
                    case 0x00100010: meta.patientName = cleanDicomName(readAscii(bytes, off, valLen)); break;
                    case 0x00100020: meta.patientId = readAscii(bytes, off, valLen); break;
                    case 0x00101010: meta.patientAge = cleanDicomAge(readAscii(bytes, off, valLen)); break;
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

            // Ignorar DICOMDIR (Media Storage Directory SOP Class)
            if (meta.sopClassUid === '1.2.840.10008.1.3.10') {
                throw new Error('IS_DICOMDIR');
            }

            if (!headerOnly && (meta.pixelDataOffset < 0 || !meta.rows || !meta.cols)) {
                throw new Error('NO_PIXEL_DATA');
            }
            if (headerOnly && (!meta.rows || !meta.cols)) {
                throw new Error('NO_IMAGE_DIMS');
            }

            let mmPerPx = null;
            let calSource = '';
            if (meta.pixelSpacing) {
                mmPerPx = (meta.pixelSpacing[0] + meta.pixelSpacing[1]) / 2;
                calSource = 'PixelSpacing';
            } else if (meta.imagerPixelSpacing) {
                const rawMm = (meta.imagerPixelSpacing[0] + meta.imagerPixelSpacing[1]) / 2;
                mmPerPx = (meta.magFactor && meta.magFactor > 0.5) ? (rawMm / meta.magFactor) : rawMm;
                calSource = meta.magFactor ? `ImagerSpacing/${meta.magFactor.toFixed(2)}` : 'ImagerPixelSpacing';
            }
            meta.cmPerPx = (mmPerPx && mmPerPx > 0.005 && mmPerPx < 10) ? (mmPerPx / 10) : null;
            meta.calSource = calSource;

            return { meta, bytes, dv };
        }

        // ====================================================================
        // 2. DECODIFICACIÓN DE PÍXELES Y RENDER A CANVAS (DICOM + IMÁGENES)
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
                data[j]     = g;
                data[j + 1] = g;
                data[j + 2] = g;
                data[j + 3] = 255;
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

        async function decodeAnyFileToStudyObject(file) {
            // 1. Imagen estándar (JPG, PNG, WebP, BMP, GIF)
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
                        meta: {
                            modality: 'IMG',
                            rows: c.height,
                            cols: c.width,
                            bitsStored: 8,
                            cmPerPx: null,
                            patientName: '',
                            patientId: '',
                            patientAge: ''
                        }
                    };
                } finally {
                    URL.revokeObjectURL(url);
                }
            }

            // 2. Archivo DICOM (.dcm, .dicom o sin extensión de CD)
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
                        const img = await canvasToImage(c);
                        return { kind: 'image', img, meta };
                    }
                    const vol = buildRawGrayscaleVolume(decoded, meta, true);
                    return { kind: 'gray', vol, meta };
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
                    const img = await canvasToImage(c);
                    return { kind: 'image', img, meta };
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
                const img = await canvasToImage(c);
                return { kind: 'image', img, meta };
            }
            const vol = buildRawGrayscaleVolume(rawSlice, meta, meta.littleEndian);
            return { kind: 'gray', vol, meta };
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
                if (viewerState.decodeCache.size > 14) {
                    const firstKey = viewerState.decodeCache.keys().next().value;
                    viewerState.decodeCache.delete(firstKey);
                }
                return obj;
            });
        }

        // ====================================================================
        // 3. ESCANEO RÁPIDO DE CD / CARPETA COMPLETA (DICOM + IMÁGENES)
        // ====================================================================
        async function fastInspectFileForStudy(file) {
            if (!file || file.size < 140) return null;
            const name = file.name || '';
            if (SKIP_NAME_RE.test(name) || SKIP_EXT_RE.test(name)) return null;

            // Imagen estándar
            if (IMAGE_EXT_RE.test(name) || (file.type && file.type.startsWith('image/'))) {
                const rel = (file.webkitRelativePath || name);
                const parts = rel.split('/');
                const folder = parts.length > 1 ? parts[parts.length - 2] : (getLang() === 'es' ? 'Imágenes' : 'Images');
                return {
                    kind: 'image',
                    file,
                    name,
                    seriesKey: `IMG::${folder}`,
                    seriesTitle: folder,
                    modality: 'IMG',
                    seriesNumber: 900,
                    instanceNum: 0,
                    sliceLoc: 0,
                    patientMeta: null
                };
            }

            // Pre-escaneo DICOM leyendo solo los primeros 48 KB (rápido incluso con cientos de cortes en un CD)
            try {
                const headSlice = file.slice(0, Math.min(file.size, 49152));
                const buf = await headSlice.arrayBuffer();
                const bytes = new Uint8Array(buf);
                const hasDicm = (bytes.length >= 132 && bytes[128] === 0x44 && bytes[129] === 0x49 && bytes[130] === 0x43 && bytes[131] === 0x4D);
                const isDcmExt = /\.(dcm|dicom)$/i.test(name);
                // Si no tiene DICM y tiene otra extensión desconocida (no sin-extensión ni .dcm/.ima), saltar
                if (!hasDicm && !isDcmExt && /\.[a-z0-9]{2,5}$/i.test(name) && !/\.ima$/i.test(name)) {
                    return null;
                }

                const { meta } = parseDicomArrayBuffer(buf, true);
                const rel = (file.webkitRelativePath || name);
                const parts = rel.split('/');
                const folder = parts.length > 1 ? parts[parts.length - 2] : 'DICOM';
                const seriesKey = meta.seriesUid || `DCM::${folder}::${meta.modality || ''}::${meta.seriesDesc || ''}`;
                const sNumTxt = (meta.seriesNumber !== null) ? `S${meta.seriesNumber} · ` : '';
                const seriesTitle = `${sNumTxt}${meta.seriesDesc || meta.studyDesc || folder}`;

                return {
                    kind: 'dicom',
                    file,
                    name,
                    seriesKey,
                    seriesTitle: seriesTitle.slice(0, 42),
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

        async function scanFilesIntoSeries(fileList) {
            const files = Array.from(fileList || []);
            if (!files.length) return [];

            const statusEl = document.getElementById('sp-cd-scan-status');
            if (statusEl) statusEl.textContent = `${L().scanning} (0 / ${files.length})`;

            const seriesMap = new Map();
            let firstPat = null;

            for (let i = 0; i < files.length; i++) {
                if (i % 20 === 0 && statusEl) {
                    statusEl.textContent = `${L().scanning} (${i} / ${files.length})`;
                    await new Promise(r => setTimeout(r, 0));
                }
                const info = await fastInspectFileForStudy(files[i]);
                if (!info) continue;

                if (!firstPat && info.patientMeta) firstPat = info.patientMeta;

                if (!seriesMap.has(info.seriesKey)) {
                    seriesMap.set(info.seriesKey, {
                        id: info.seriesKey,
                        title: info.seriesTitle,
                        modality: info.modality,
                        seriesNumber: info.seriesNumber,
                        isDicom: info.kind === 'dicom',
                        items: []
                    });
                }
                seriesMap.get(info.seriesKey).items.push(info);
            }

            const seriesArr = Array.from(seriesMap.values()).sort((a, b) => a.seriesNumber - b.seriesNumber);
            seriesArr.forEach(s => {
                s.items.sort((a, b) => {
                    if (a.instanceNum !== b.instanceNum) return a.instanceNum - b.instanceNum;
                    if (a.sliceLoc !== b.sliceLoc) return a.sliceLoc - b.sliceLoc;
                    return a.name.localeCompare(b.name, undefined, { numeric: true });
                });
            });

            viewerState.patientMeta = firstPat;
            return seriesArr;
        }

        // ====================================================================
        // 4. VISOR PRINCIPAL: APLICAR A PRE-QX / POST-QX + PANEL FLOTANTE W/L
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
                // Clonar parámetros de ventana actuales elegidos por el usuario en el panel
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

        async function processSingleFileDirectly(file) {
            if (!file) return;
            notify(L().loading, false);
            try {
                const obj = await decodeAnyFileToStudyObject(file);
                let img = null;
                let mainObj = null;
                if (obj.kind === 'gray' && obj.vol) {
                    const c = renderGrayscaleVolumeToCanvas(obj.vol);
                    img = await canvasToImage(c);
                    mainObj = obj.vol;
                } else {
                    img = obj.img;
                    mainObj = { kind: 'rendered', meta: obj.meta };
                }
                applyDicomImageToCurrentStage(img, mainObj, false);
                if (mainObj.kind === 'gray') openOrRefreshMainDicomPanel(mainObj, true);
                const m = obj.meta || {};
                const calNote = m.cmPerPx
                    ? ` • ${L().calBadge} ${(m.cmPerPx * 10).toFixed(3)} mm/px`
                    : '';
                notify(`${L().loadedOk} (${m.cols}×${m.rows})${calNote}`, false);
            } catch (err) {
                notify((err && err.message === 'COMPRESSED_UNSUPPORTED') ? L().errComp : L().errRead, true);
            }
        }

        // ====================================================================
        // 5. VISOR MULTIPANTALLA (1, 2 O 3 PANELES) + EXPLORADOR DE CD / SERIES
        // ====================================================================
        function drawSlotCanvas(slotIdx) {
            const slot = viewerState.slots[slotIdx];
            const can = document.getElementById(`sp-cd-can-${slotIdx}`);
            if (!slot || !can) return;

            const wrap = can.parentElement;
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const w = Math.max(120, Math.round(wrap.clientWidth || 300));
            const h = Math.max(120, Math.round(wrap.clientHeight || 300));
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
                g.font = '600 11.5px "Segoe UI", Arial, sans-serif';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillText(slot.errorMsg, w / 2, h / 2, w - 24);
                g.restore();
                return;
            }

            if (!slot.decoded) {
                g.fillStyle = '#475569';
                g.font = '600 11.5px "Segoe UI", Arial, sans-serif';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillText(L().panelEmpty, w / 2, h / 2, w - 24);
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
                if (slot.decoded.kind !== 'gray' && slot.invert) {
                    g.filter = 'invert(1)';
                }
                g.drawImage(drawable, dx, dy, dw, dh);
                g.restore();

                // HUD técnico discreto en las esquinas (como estación PACS)
                const series = viewerState.seriesList.find(s => s.id === slot.seriesId);
                const m = slot.decoded.meta || {};
                g.font = '600 10px monospace';
                g.fillStyle = 'rgba(226, 232, 240, 0.88)';
                g.shadowColor = 'rgba(0,0,0,0.95)';
                g.shadowBlur = 3;
                g.textAlign = 'left';
                g.textBaseline = 'top';
                const topLeft = series ? `${series.title}` : '';
                if (topLeft) g.fillText(topLeft, 8, 8, w - 90);
                if (series && series.items.length > 1) {
                    g.fillStyle = '#38bdf8';
                    g.fillText(`${slot.sliceIdx + 1} / ${series.items.length}`, 8, 22);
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

        function updateSlotToolbarUI(slotIdx) {
            const slot = viewerState.slots[slotIdx];
            const series = viewerState.seriesList.find(s => s.id === slot.seriesId);
            const sliceBar = document.getElementById(`sp-cd-slice-bar-${slotIdx}`);
            const sliceSl  = document.getElementById(`sp-cd-slice-sl-${slotIdx}`);
            const sliceLbl = document.getElementById(`sp-cd-slice-lbl-${slotIdx}`);
            const wlRow    = document.getElementById(`sp-cd-wl-row-${slotIdx}`);
            const actRow   = document.getElementById(`sp-cd-act-row-${slotIdx}`);
            const card     = document.getElementById(`sp-cd-slot-${slotIdx}`);

            if (card) {
                const isAct = (viewerState.activeSlot === slotIdx);
                card.style.borderColor = isAct ? '#38bdf8' : '#1e293b';
                card.style.boxShadow = isAct ? '0 0 0 1px rgba(56,189,248,0.55)' : 'none';
            }

            if (sliceBar && sliceSl && sliceLbl) {
                const multi = !!(series && series.items.length > 1);
                sliceBar.classList.toggle('hidden', !multi);
                if (multi) {
                    sliceSl.min = 0;
                    sliceSl.max = series.items.length - 1;
                    sliceSl.value = slot.sliceIdx;
                    sliceLbl.textContent = `${slot.sliceIdx + 1}/${series.items.length}`;
                }
            }

            if (wlRow) {
                const isGray = !!(slot.decoded && slot.decoded.kind === 'gray');
                wlRow.classList.toggle('hidden', !isGray);
            }

            if (actRow) {
                actRow.classList.toggle('hidden', !slot.decoded);
            }
        }

        async function loadSliceIntoSlot(slotIdx, seriesId, sliceIdx, keepWL) {
            const slot = viewerState.slots[slotIdx];
            const series = viewerState.seriesList.find(s => s.id === seriesId);
            if (!slot || !series || !series.items.length) return;

            const clampedIdx = Math.max(0, Math.min(series.items.length - 1, sliceIdx));
            const sameSeries = (slot.seriesId === seriesId);

            slot.seriesId = seriesId;
            slot.sliceIdx = clampedIdx;
            slot.loading = true;
            slot.errorMsg = '';
            if (!sameSeries) {
                slot.zoom = 1;
                slot.panX = 0;
                slot.panY = 0;
            }
            updateSlotToolbarUI(slotIdx);
            drawSlotCanvas(slotIdx);

            try {
                const decoded = await getCachedDecode(series.items[clampedIdx]);
                // Evitar condición de carrera si el usuario ya cambió rápido de corte
                if (slot.seriesId !== seriesId || slot.sliceIdx !== clampedIdx) return;

                slot.decoded = decoded;
                slot.loading = false;
                if (decoded.kind === 'gray' && decoded.vol) {
                    if (!keepWL || !sameSeries || slot.ww === null) {
                        slot.ww = decoded.vol.defaultWW;
                        slot.wl = decoded.vol.defaultWL;
                        slot.invert = decoded.vol.invert;
                    }
                } else if (!sameSeries) {
                    slot.ww = null; slot.wl = null; slot.invert = false;
                }
            } catch (err) {
                slot.loading = false;
                slot.decoded = null;
                slot.errorMsg = (err && err.message === 'COMPRESSED_UNSUPPORTED') ? L().errComp : L().errRead;
            }

            updateSlotToolbarUI(slotIdx);
            drawSlotCanvas(slotIdx);
        }

        function renderSeriesListUI() {
            const listEl = document.getElementById('sp-cd-series-list');
            const sumEl  = document.getElementById('sp-cd-scan-status');
            if (!listEl) return;

            const tx = L();
            if (!viewerState.seriesList.length) {
                listEl.innerHTML = `<div class="text-[11px] text-gray-400 p-2 leading-relaxed">${esc(tx.seriesEmpty)}</div>`;
                if (sumEl) sumEl.textContent = '';
                return;
            }

            if (sumEl) {
                const totalFiles = viewerState.seriesList.reduce((acc, s) => acc + s.items.length, 0);
                const patTxt = (viewerState.patientMeta && viewerState.patientMeta.patientName)
                    ? ` • ${viewerState.patientMeta.patientName}`
                    : '';
                sumEl.textContent = `✅ ${viewerState.seriesList.length} ${tx.foundSummary} (${totalFiles})${patTxt}`;
            }

            listEl.innerHTML = viewerState.seriesList.map((s, idx) => {
                const countTxt = s.items.length > 1 ? `${s.items.length} ${tx.slicesUnit}` : `1 ${tx.imgUnit}`;
                const badgeClr = s.isDicom ? 'bg-teal-900/70 text-teal-200 border-teal-600/60' : 'bg-sky-900/70 text-sky-200 border-sky-600/60';
                return `
                    <button type="button" data-cd-sidx="${idx}" class="w-full text-left bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-sky-500/70 rounded-lg p-2 transition-colors flex items-center justify-between gap-2">
                        <div class="min-w-0 flex-1">
                            <div class="text-[11px] font-bold text-gray-100 truncate">${esc(s.title)}</div>
                            <div class="flex items-center gap-1.5 mt-1">
                                <span class="text-[9.5px] font-bold px-1.5 py-0.2 rounded border ${badgeClr}">${esc(s.modality)}</span>
                                <span class="text-[10px] text-gray-400">${esc(countTxt)}</span>
                            </div>
                        </div>
                        <span class="text-sky-400 font-bold text-xs shrink-0">→</span>
                    </button>
                `;
            }).join('');

            listEl.querySelectorAll('[data-cd-sidx]').forEach(btn => {
                btn.onclick = () => {
                    const s = viewerState.seriesList[Number(btn.getAttribute('data-cd-sidx'))];
                    if (!s) return;
                    const midIdx = s.items.length > 2 ? Math.floor(s.items.length / 2) : 0;
                    loadSliceIntoSlot(viewerState.activeSlot, s.id, midIdx, false);
                };
            });
        }

        function applySplitLayout(count) {
            viewerState.layoutCount = (count === 1 || count === 3) ? count : 2;
            if (viewerState.activeSlot >= viewerState.layoutCount) {
                viewerState.activeSlot = 0;
            }

            const grid = document.getElementById('sp-cd-slots-grid');
            if (grid) {
                const isNarrow = window.innerWidth < 720;
                if (viewerState.layoutCount === 1) {
                    grid.style.gridTemplateColumns = '1fr';
                } else if (viewerState.layoutCount === 2) {
                    grid.style.gridTemplateColumns = isNarrow ? '1fr' : '1fr 1fr';
                } else {
                    grid.style.gridTemplateColumns = isNarrow ? '1fr' : '1fr 1fr 1fr';
                }
            }

            for (let i = 0; i < 3; i++) {
                const el = document.getElementById(`sp-cd-slot-${i}`);
                if (el) el.classList.toggle('hidden', i >= viewerState.layoutCount);
                updateSlotToolbarUI(i);
            }

            document.querySelectorAll('[data-cd-lay]').forEach(b => {
                const n = Number(b.getAttribute('data-cd-lay'));
                const act = n === viewerState.layoutCount;
                b.className = act
                    ? 'px-2.5 py-1 rounded text-[11px] font-extrabold bg-sky-600 text-white border border-sky-400'
                    : 'px-2.5 py-1 rounded text-[11px] font-bold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
            });

            requestAnimationFrame(() => {
                for (let i = 0; i < viewerState.layoutCount; i++) drawSlotCanvas(i);
            });
        }

        function bindSlotCanvasInteractions(slotIdx) {
            const can = document.getElementById(`sp-cd-can-${slotIdx}`);
            if (!can || can.dataset.bound === '1') return;
            can.dataset.bound = '1';

            let dragMode = null; // 'pan' | 'wl'
            let lastX = 0, lastY = 0;
            let pinchDist0 = 0, zoom0 = 1;

            can.addEventListener('mousedown', (e) => {
                viewerState.activeSlot = slotIdx;
                for (let k = 0; k < 3; k++) updateSlotToolbarUI(k);
                const slot = viewerState.slots[slotIdx];
                if (!slot || !slot.decoded) return;

                if (e.button === 2 && slot.decoded.kind === 'gray') {
                    dragMode = 'wl';
                } else if (e.button === 0) {
                    dragMode = e.shiftKey && slot.decoded.kind === 'gray' ? 'wl' : 'pan';
                }
                lastX = e.clientX;
                lastY = e.clientY;
            });

            can.addEventListener('contextmenu', e => e.preventDefault());

            window.addEventListener('mousemove', (e) => {
                if (!dragMode) return;
                const slot = viewerState.slots[slotIdx];
                if (!slot || !slot.decoded) return;
                const dx = e.clientX - lastX;
                const dy = e.clientY - lastY;
                lastX = e.clientX;
                lastY = e.clientY;

                if (dragMode === 'pan') {
                    slot.panX += dx;
                    slot.panY += dy;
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
                viewerState.activeSlot = slotIdx;
                for (let k = 0; k < 3; k++) updateSlotToolbarUI(k);

                const series = viewerState.seriesList.find(s => s.id === slot.seriesId);
                // Si la serie tiene varios cortes (TAC/RM) y NO se mantiene Ctrl -> navegar cortes con la rueda
                if (series && series.items.length > 1 && !e.ctrlKey) {
                    const dir = e.deltaY > 0 ? 1 : -1;
                    loadSliceIntoSlot(slotIdx, slot.seriesId, slot.sliceIdx + dir, true);
                } else {
                    // Zoom fluido sobre la placa
                    const factor = e.deltaY < 0 ? 1.12 : 0.89;
                    slot.zoom = Math.max(0.4, Math.min(8, slot.zoom * factor));
                    drawSlotCanvas(slotIdx);
                }
            }, { passive: false });

            // Soporte táctil (1 dedo = paneo, 2 dedos = zoom pellizco)
            can.addEventListener('touchstart', (e) => {
                viewerState.activeSlot = slotIdx;
                for (let k = 0; k < 3; k++) updateSlotToolbarUI(k);
                const slot = viewerState.slots[slotIdx];
                if (!slot || !slot.decoded) return;

                if (e.touches.length === 1) {
                    dragMode = 'pan';
                    lastX = e.touches[0].clientX;
                    lastY = e.touches[0].clientY;
                } else if (e.touches.length === 2) {
                    dragMode = 'pinch';
                    pinchDist0 = Math.hypot(
                        e.touches[0].clientX - e.touches[1].clientX,
                        e.touches[0].clientY - e.touches[1].clientY
                    ) || 1;
                    zoom0 = slot.zoom;
                }
            }, { passive: true });

            can.addEventListener('touchmove', (e) => {
                const slot = viewerState.slots[slotIdx];
                if (!slot || !slot.decoded || !dragMode) return;
                e.preventDefault();
                if (dragMode === 'pan' && e.touches.length === 1) {
                    const dx = e.touches[0].clientX - lastX;
                    const dy = e.touches[0].clientY - lastY;
                    lastX = e.touches[0].clientX;
                    lastY = e.touches[0].clientY;
                    slot.panX += dx;
                    slot.panY += dy;
                    drawSlotCanvas(slotIdx);
                } else if (dragMode === 'pinch' && e.touches.length === 2) {
                    const d = Math.hypot(
                        e.touches[0].clientX - e.touches[1].clientX,
                        e.touches[0].clientY - e.touches[1].clientY
                    );
                    slot.zoom = Math.max(0.4, Math.min(8, zoom0 * (d / pinchDist0)));
                    drawSlotCanvas(slotIdx);
                }
            }, { passive: false });

            can.addEventListener('touchend', () => { dragMode = null; });
        }

        async function handleStudySelectionFiles(fileList) {
            if (!fileList || !fileList.length) return;
            const series = await scanFilesIntoSeries(fileList);
            if (!series.length) {
                const st = document.getElementById('sp-cd-scan-status');
                if (st) st.textContent = L().noValidFound;
                return;
            }

            viewerState.seriesList = series;
            viewerState.decodeCache.clear();
            viewerState.slots = [createEmptySlot(0), createEmptySlot(1), createEmptySlot(2)];

            // Elegir layout inicial inteligente (1 si solo hay 1 imagen, 2 si hay 2+, 3 si hay 3+ en pantalla ancha)
            if (series.length === 1 && series[0].items.length === 1) {
                viewerState.layoutCount = 1;
            } else if (series.length >= 3 && window.innerWidth >= 1024) {
                viewerState.layoutCount = 3;
            } else {
                viewerState.layoutCount = 2;
            }

            renderSeriesListUI();
            applySplitLayout(viewerState.layoutCount);

            // Auto-cargar las primeras series/imágenes en los paneles disponibles
            if (series.length === 1 && series[0].items.length > 1) {
                // Una sola serie con múltiples imágenes/cortes: cargar corte inicial y medio
                loadSliceIntoSlot(0, series[0].id, 0, false);
                if (viewerState.layoutCount >= 2) {
                    loadSliceIntoSlot(1, series[0].id, Math.floor(series[0].items.length / 2), false);
                }
            } else {
                const countToFill = Math.min(viewerState.layoutCount, series.length);
                for (let i = 0; i < countToFill; i++) {
                    const s = series[i];
                    const startIdx = s.items.length > 2 ? Math.floor(s.items.length / 2) : 0;
                    loadSliceIntoSlot(i, s.id, startIdx, false);
                }
            }
        }

        function ensureCdMultiViewerModal() {
            let modal = document.getElementById('sp-cd-viewer-modal');
            if (modal) return modal;

            const tx = L();
            modal = document.createElement('div');
            modal.id = 'sp-cd-viewer-modal';
            modal.style.zIndex = '2147483644';
            modal.className = 'hidden fixed inset-0 bg-black/92 flex items-center justify-center p-1.5 sm:p-3 backdrop-blur-sm';

            const makeSlotHtml = (idx) => `
                <div id="sp-cd-slot-${idx}" class="bg-gray-950 border-2 border-gray-800 rounded-xl flex flex-col overflow-hidden min-h-[240px]">
                    <div class="bg-gray-900 px-2 py-1.5 border-b border-gray-800 flex items-center justify-between gap-1 text-[10px] shrink-0">
                        <span class="font-extrabold text-sky-300">Panel ${idx + 1}</span>
                        <div class="flex items-center gap-1">
                            <button type="button" data-slot-zoom="${idx}:in" class="bg-gray-800 hover:bg-gray-700 text-gray-200 px-1.5 py-0.5 rounded font-bold">+</button>
                            <button type="button" data-slot-zoom="${idx}:out" class="bg-gray-800 hover:bg-gray-700 text-gray-200 px-1.5 py-0.5 rounded font-bold">−</button>
                            <button type="button" data-slot-zoom="${idx}:reset" class="bg-gray-800 hover:bg-gray-700 text-gray-300 px-1.5 py-0.5 rounded font-semibold">${esc(tx.wlReset)}</button>
                        </div>
                    </div>

                    <div class="relative flex-1 bg-black min-h-[180px] overflow-hidden">
                        <canvas id="sp-cd-can-${idx}" style="width:100%;height:100%;display:block;touch-action:none;cursor:grab;"></canvas>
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

                    <div id="sp-cd-act-row-${idx}" class="hidden bg-gray-950 px-2 py-1.5 border-t border-gray-800 flex gap-1.5 text-[10.5px] shrink-0">
                        <button type="button" data-slot-send="${idx}:pre" class="flex-1 bg-emerald-700 hover:bg-emerald-600 text-white font-bold py-1 rounded transition-colors">${esc(tx.btnToPre)}</button>
                        <button type="button" data-slot-send="${idx}:post" class="flex-1 bg-sky-700 hover:bg-sky-600 text-white font-bold py-1 rounded transition-colors">${esc(tx.btnToPost)}</button>
                    </div>
                </div>
            `;

            modal.innerHTML = `
                <div class="bg-gray-900 border-2 border-teal-500/80 rounded-xl w-full h-[94vh] max-w-[1440px] flex flex-col overflow-hidden shadow-2xl text-xs text-gray-200" onclick="event.stopPropagation()">
                    <!-- Header -->
                    <div class="bg-gray-950 px-3.5 py-2.5 border-b border-gray-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
                        <div>
                            <h3 id="sp-cd-title" class="text-teal-300 font-bold text-sm">${esc(tx.modalTitle)}</h3>
                            <p id="sp-cd-sub" class="text-[10px] text-gray-400">${esc(tx.modalSub)}</p>
                        </div>
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <button type="button" id="sp-cd-btn-dir" class="bg-teal-600 hover:bg-teal-500 text-white font-extrabold px-3 py-1.5 rounded-lg text-xs shadow transition-colors">${esc(tx.btnOpenCD)}</button>
                            <button type="button" id="sp-cd-btn-files" class="bg-sky-700 hover:bg-sky-600 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow transition-colors">${esc(tx.btnOpenFiles)}</button>
                            <div class="flex items-center gap-1 bg-gray-900 border border-gray-700 rounded-lg px-2 py-1 ml-1">
                                <span id="sp-cd-lay-lbl" class="text-[10px] text-gray-400 font-bold mr-0.5">${esc(tx.layoutLbl)}</span>
                                <button type="button" data-cd-lay="1">1</button>
                                <button type="button" data-cd-lay="2">2</button>
                                <button type="button" data-cd-lay="3">3</button>
                            </div>
                            <button type="button" id="sp-cd-close" class="text-gray-300 hover:text-white bg-gray-800 rounded-lg px-2.5 py-1.5 font-bold text-sm">&times;</button>
                        </div>
                    </div>

                    <!-- Inputs ocultos: 1 para CD/Carpeta completa (webkitdirectory) y 1 para múltiples archivos -->
                    <input type="file" id="sp-cd-dir-input" webkitdirectory directory multiple class="hidden">
                    <input type="file" id="sp-cd-files-input" multiple class="hidden">

                    <!-- Cuerpo principal: Lista de series a la izquierda + 1/2/3 Paneles a la derecha -->
                    <div class="flex-1 flex flex-col md:flex-row overflow-hidden">
                        <div class="w-full md:w-64 bg-gray-950/90 border-b md:border-b-0 md:border-r border-gray-800 flex flex-col shrink-0 max-h-[26vh] md:max-h-none">
                            <div class="px-3 py-2 border-b border-gray-800 flex items-center justify-between">
                                <span id="sp-cd-ser-hdr" class="text-[10.5px] font-bold uppercase text-sky-400">${esc(tx.seriesHdr)}</span>
                            </div>
                            <div id="sp-cd-scan-status" class="px-3 py-1 text-[10px] text-emerald-300 font-semibold empty:hidden"></div>
                            <div id="sp-cd-series-list" class="p-2 space-y-1.5 overflow-y-auto flex-1"></div>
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

            document.getElementById('sp-cd-dir-input').onchange = (e) => {
                const fl = e.target.files;
                if (fl && fl.length) handleStudySelectionFiles(fl);
                e.target.value = '';
            };
            document.getElementById('sp-cd-files-input').onchange = (e) => {
                const fl = e.target.files;
                if (fl && fl.length) handleStudySelectionFiles(fl);
                e.target.value = '';
            };

            modal.querySelectorAll('[data-cd-lay]').forEach(btn => {
                btn.onclick = () => applySplitLayout(Number(btn.getAttribute('data-cd-lay')));
            });

            modal.querySelectorAll('[data-slot-zoom]').forEach(btn => {
                btn.onclick = () => {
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
                btn.onclick = () => {
                    const [iStr, dStr] = btn.getAttribute('data-slot-step').split(':');
                    const i = Number(iStr);
                    const slot = viewerState.slots[i];
                    if (slot && slot.seriesId) loadSliceIntoSlot(i, slot.seriesId, slot.sliceIdx + Number(dStr), true);
                };
            });

            for (let i = 0; i < 3; i++) {
                const sl = document.getElementById(`sp-cd-slice-sl-${i}`);
                if (sl) {
                    sl.addEventListener('input', function() {
                        const slot = viewerState.slots[i];
                        if (slot && slot.seriesId) loadSliceIntoSlot(i, slot.seriesId, Number(this.value) || 0, true);
                    });
                }
                bindSlotCanvasInteractions(i);
            }

            modal.querySelectorAll('[data-slot-wl]').forEach(btn => {
                btn.onclick = () => {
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
                btn.onclick = () => {
                    const [iStr, stageKey] = btn.getAttribute('data-slot-send').split(':');
                    sendSlotToMainPlanner(Number(iStr), stageKey);
                };
            });

            renderSeriesListUI();
            applySplitLayout(viewerState.layoutCount);
            return modal;
        }

        function openCdMultiViewerModal() {
            const modal = ensureCdMultiViewerModal();
            const tx = L();
            document.getElementById('sp-cd-title').textContent = tx.modalTitle;
            document.getElementById('sp-cd-sub').textContent = tx.modalSub;
            document.getElementById('sp-cd-btn-dir').textContent = tx.btnOpenCD;
            document.getElementById('sp-cd-btn-files').textContent = tx.btnOpenFiles;
            document.getElementById('sp-cd-lay-lbl').textContent = tx.layoutLbl;
            document.getElementById('sp-cd-ser-hdr').textContent = tx.seriesHdr;

            modal.classList.remove('hidden');
            renderSeriesListUI();
            applySplitLayout(viewerState.layoutCount);
        }

        window.openCdMultiViewerModal = openCdMultiViewerModal;
        window.openDicomFileDialog = openCdMultiViewerModal;

        // ====================================================================
        // 6. PANEL FLOTANTE DE VENTANA / NIVEL PARA EL LIENZO PRINCIPAL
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
        // 7. INTEGRACIÓN LIMPIA CON BARRA SUPERIOR, IMAGE LOADER Y DRAG & DROP
        // ====================================================================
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
                    processSingleFileDirectly(f);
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
                    handleStudySelectionFiles(fl);
                } else if (/\.(dcm|dicom)$/i.test(fl[0].name || '') || fl[0].type === 'application/dicom') {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    processSingleFileDirectly(fl[0]);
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
        console.warn('Módulo dicom_pro V2:', err);
    }
})();
