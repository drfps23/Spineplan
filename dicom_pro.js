// ============================================================================
// MÓDULO INDEPENDIENTE V1 (dicom_pro.js): LECTOR NATIVO DICOM (.dcm) SIN SERVIDOR
// - 100% local en el navegador (privacidad médica total, sin subir placas a la nube)
// - Compatible con DICOM Explicit/Implicit VR (Little/Big Endian), 8/12/16-bit,
//   RGB, RLE Lossless, JPEG Baseline y JPEG 2000 (en navegadores compatibles como Safari)
// - Autocalibración real en mm/cm desde PixelSpacing (0028,0030) o ImagerPixelSpacing
//   (0018,1164) con ajuste automático por factor de magnificación (0018,1114)
// - Panel flotante de Ventana/Nivel (Window/Level) en tiempo real + Inversión
//   (MONOCHROME1/2) y presets radiográficos (Columna/Hueso, Suave, Alto Contraste)
// - No altera ni interfiere con la carga normal de imágenes JPG / PNG / WebP
// ============================================================================

(function() {
    try {
        const LONG_VRS = new Set(['OB','OD','OF','OL','OV','OW','SQ','SV','UC','UN','UR','UT','UV']);

        const I18N_DCM = {
            es: {
                btnTop: '🩻 DICOM',
                btnTopTip: 'Abrir radiografía DICOM (.dcm) con autocalibración real',
                btnSide: '🩻 Abrir DICOM (.dcm)',
                panelTitle: '🩻 Visor DICOM • Ventana / Nivel',
                wwLbl: 'Ventana (Contraste):',
                wlLbl: 'Nivel (Brillo):',
                invBtn: '◐ Invertir Rx',
                autoBtn: '✨ Auto',
                presetBone: 'Hueso',
                presetSoft: 'Suave',
                presetHi: 'Alto Contr.',
                calBadge: 'Autocalibrado:',
                calNone: 'Sin escala PixelSpacing (calibrar manual)',
                patImportBtn: '👤 Cargar datos de paciente DICOM',
                patImported: '✅ Datos de paciente cargados.',
                loading: '🩻 Procesando archivo DICOM...',
                loadedOk: '🩻 DICOM cargado',
                errRead: '⚠️ No se pudo leer el archivo DICOM.',
                errComp: '⚠️ Este DICOM usa compresión PACS avanzada no soportada por el navegador. Expórtalo desde tu visor PACS como DICOM sin comprimir o JPG/PNG.',
                dropHint: 'Suelta tu archivo DICOM (.dcm) aquí'
            },
            en: {
                btnTop: '🩻 DICOM',
                btnTopTip: 'Open DICOM (.dcm) radiograph with real auto-calibration',
                btnSide: '🩻 Open DICOM (.dcm)',
                panelTitle: '🩻 DICOM Viewer • Window / Level',
                wwLbl: 'Window Width (Contrast):',
                wlLbl: 'Window Level (Brightness):',
                invBtn: '◐ Invert X-Ray',
                autoBtn: '✨ Auto',
                presetBone: 'Bone',
                presetSoft: 'Soft',
                presetHi: 'High Contr.',
                calBadge: 'Auto-calibrated:',
                calNone: 'No PixelSpacing tag (calibrate manually)',
                patImportBtn: '👤 Import DICOM patient info',
                patImported: '✅ Patient info imported.',
                loading: '🩻 Parsing DICOM file...',
                loadedOk: '🩻 DICOM loaded',
                errRead: '⚠️ Could not parse this DICOM file.',
                errComp: '⚠️ This DICOM uses an advanced PACS compression not decoded natively by this browser. Export from your PACS viewer as Uncompressed DICOM or JPG/PNG.',
                dropHint: 'Drop DICOM (.dcm) file here'
            }
        };

        // Almacenamiento en memoria del volumen crudo por fase (pre / post) para Window/Level en vivo
        const stageDicomState = { pre: null, post: null };
        let wlRenderRaf = null;
        let panelCollapsed = false;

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
        // 1. PARSER BINARIO DICOM PART 10 (PURO JS, SIN DEPENDENCIAS EXTERNAS)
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
            if (u === 'Y') return String(n);
            return `${n}${u}`;
        }

        function skipUndefinedSequence(dv, bytes, startOff, littleEndian, explicitVR) {
            let off = startOff;
            const len = bytes.length;
            while (off + 8 <= len) {
                const grp = dv.getUint16(off, littleEndian);
                const elm = dv.getUint16(off + 2, littleEndian);
                off += 4;
                if (grp === 0xFFFE && elm === 0xE0DD) {
                    off += 4; // Sequence Delimitation Item length (0)
                    return off;
                }
                if (grp === 0xFFFE && elm === 0xE000) {
                    const itemLen = dv.getUint32(off, littleEndian);
                    off += 4;
                    if (itemLen === 0xFFFFFFFF) {
                        off = skipUndefinedItem(dv, bytes, off, littleEndian, explicitVR);
                    } else {
                        off += itemLen;
                    }
                } else {
                    // Fallback defensivo si aparece un tag inesperado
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
                if (grp === 0xFFFE && elm === 0xE00D) {
                    off += 4; // Item Delimitation Item length (0)
                    return off;
                }
                let vr = '';
                let valLen = 0;
                if (explicitVR && grp !== 0xFFFE) {
                    vr = String.fromCharCode(bytes[off], bytes[off + 1]);
                    off += 2;
                    if (LONG_VRS.has(vr)) {
                        off += 2;
                        valLen = dv.getUint32(off, littleEndian);
                        off += 4;
                    } else {
                        valLen = dv.getUint16(off, littleEndian);
                        off += 2;
                    }
                } else {
                    valLen = dv.getUint32(off, littleEndian);
                    off += 4;
                }

                if (valLen === 0xFFFFFFFF) {
                    off = skipUndefinedSequence(dv, bytes, off, littleEndian, explicitVR);
                } else {
                    off += valLen;
                }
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
                        for (let k = 0; k + 4 <= itemLen; k += 4) {
                            offsets.push(dv.getUint32(off + k, true));
                        }
                        basicOffsetTable = offsets;
                    }
                } else if (itemLen > 0) {
                    items.push(bytes.subarray(off, sliceEnd));
                }
                off = sliceEnd;
            }

            if (!items.length) return null;

            // Si es multiframe con Basic Offset Table, tomar solo el primer frame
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
            for (const part of chosen) {
                merged.set(part, pos);
                pos += part.length;
            }
            return merged;
        }

        function decodeRleLossless(frameBytes, numPixels, bitsAllocated, samplesPerPixel) {
            if (!frameBytes || frameBytes.length < 64) return null;
            const dv = new DataView(frameBytes.buffer, frameBytes.byteOffset, frameBytes.byteLength);
            const numSegs = dv.getUint32(0, true);
            if (numSegs < 1 || numSegs > 15) return null;

            const segOffsets = [];
            for (let s = 0; s < numSegs; s++) {
                segOffsets.push(dv.getUint32(4 + s * 4, true));
            }

            const bytesPerSample = Math.max(1, bitsAllocated >> 3);
            const planeSize = numPixels;
            const planes = [];

            for (let s = 0; s < numSegs; s++) {
                const start = segOffsets[s];
                const end = (s + 1 < numSegs && segOffsets[s + 1] > start) ? segOffsets[s + 1] : frameBytes.length;
                const out = new Uint8Array(planeSize);
                let inPos = start;
                let outPos = 0;

                while (inPos < end && outPos < planeSize) {
                    const n = frameBytes[inPos++];
                    if (n <= 127) {
                        const count = n + 1;
                        for (let k = 0; k < count && inPos < end && outPos < planeSize; k++) {
                            out[outPos++] = frameBytes[inPos++];
                        }
                    } else if (n >= 129) {
                        const count = 257 - n;
                        const val = inPos < end ? frameBytes[inPos++] : 0;
                        for (let k = 0; k < count && outPos < planeSize; k++) {
                            out[outPos++] = val;
                        }
                    }
                    // n === 128 -> no-op según estándar DICOM RLE
                }
                planes.push(out);
            }

            if (samplesPerPixel === 1 && bytesPerSample === 2 && planes.length >= 2) {
                const combined = new Uint8Array(planeSize * 2);
                for (let i = 0; i < planeSize; i++) {
                    // RLE guarda byte más significativo en segmento 0 y menos significativo en segmento 1 -> convertir a Little Endian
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

        function parseDicomArrayBuffer(arrayBuffer) {
            const bytes = new Uint8Array(arrayBuffer);
            const dv = new DataView(arrayBuffer);
            const len = bytes.length;
            if (len < 132) throw new Error('FILE_TOO_SMALL');

            const hasPreamble = (bytes[128] === 0x44 && bytes[129] === 0x49 && bytes[130] === 0x43 && bytes[131] === 0x4D);
            let off = hasPreamble ? 132 : 0;

            // Si no tiene cabecera "DICM", comprobar que arranque en un grupo DICOM plausible (0x0008 / 0x0002)
            if (!hasPreamble) {
                const g0 = dv.getUint16(0, true);
                if (g0 !== 0x0008 && g0 !== 0x0002) throw new Error('NOT_DICOM');
            }

            const meta = {
                transferSyntax: '1.2.840.10008.1.2.1',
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

            // Si no tiene preamble, detectar si el primer elemento usa Explicit VR o Implicit VR
            if (!hasPreamble && len >= 8) {
                const c0 = bytes[4], c1 = bytes[5];
                const maybeVR = String.fromCharCode(c0, c1);
                const validVR = /^[A-Z]{2}$/.test(maybeVR);
                explicitVR = validVR;
            }

            while (off + 8 <= len) {
                const peekGroup = dv.getUint16(off, (off < 132 || !syntaxResolved) ? true : littleEndian);

                // Cambiar de Meta Header (0002) al Dataset principal respetando TransferSyntaxUID
                if (!syntaxResolved && peekGroup !== 0x0002) {
                    syntaxResolved = true;
                    const ts = meta.transferSyntax;
                    if (ts === '1.2.840.10008.1.2') {
                        explicitVR = false;
                        littleEndian = true;
                    } else if (ts === '1.2.840.10008.1.2.2') {
                        explicitVR = true;
                        littleEndian = false;
                    } else {
                        explicitVR = true;
                        littleEndian = true;
                    }
                    meta.littleEndian = littleEndian;
                }

                const isMetaGroup = (!syntaxResolved);
                const curLE = isMetaGroup ? true : littleEndian;
                const curExp = isMetaGroup ? true : explicitVR;

                const grp = dv.getUint16(off, curLE);
                const elm = dv.getUint16(off + 2, curLE);
                off += 4;

                let vr = '';
                let valLen = 0;

                if (grp === 0xFFFE) {
                    valLen = dv.getUint32(off, curLE);
                    off += 4;
                    if (valLen !== 0xFFFFFFFF && valLen > 0) off += valLen;
                    continue;
                }

                if (curExp) {
                    vr = String.fromCharCode(bytes[off], bytes[off + 1]);
                    off += 2;
                    if (LONG_VRS.has(vr)) {
                        off += 2; // 2 bytes reservados
                        valLen = dv.getUint32(off, curLE);
                        off += 4;
                    } else {
                        valLen = dv.getUint16(off, curLE);
                        off += 2;
                    }
                } else {
                    valLen = dv.getUint32(off, curLE);
                    off += 4;
                }

                // Pixel Data (7FE0,0010)
                if (grp === 0x7FE0 && elm === 0x0010) {
                    meta.pixelDataOffset = off;
                    meta.pixelDataLength = valLen;
                    meta.pixelDataEncapsulated = (valLen === 0xFFFFFFFF);
                    break;
                }

                // Secuencias o elementos de longitud indefinida
                if (valLen === 0xFFFFFFFF) {
                    off = skipUndefinedSequence(dv, bytes, off, curLE, curExp);
                    continue;
                }

                if (off + valLen > len) break;

                const tagKey = (grp << 16) | elm;
                switch (tagKey) {
                    case 0x00020010: meta.transferSyntax = readAscii(bytes, off, valLen); break;
                    case 0x00080060: meta.modality = readAscii(bytes, off, valLen); break;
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

            if (meta.pixelDataOffset < 0 || !meta.rows || !meta.cols) {
                throw new Error('NO_PIXEL_DATA');
            }

            // Determinar autocalibración real (cm por píxel)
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
        // 2. DECODIFICACIÓN DE PÍXELES + ESTADÍSTICAS PARA WINDOW / LEVEL REAL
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

            let minV = Infinity;
            let maxV = -Infinity;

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

            if (!isFinite(minV) || !isFinite(maxV) || maxV <= minV) {
                minV = 0; maxV = 255;
            }

            // Percentiles 2% y 98% por muestreo rápido para auto-ventana nítida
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

        function renderGrayscaleVolumeToCanvas(vol) {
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
            const ww = Math.max(1, vol.ww);
            const low = vol.wl - ww / 2;
            const scale = 255 / ww;
            const inv = !!vol.invert;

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
                    data[j]     = rawBytes[i] || 0;
                    data[j + 1] = rawBytes[i + n] || 0;
                    data[j + 2] = rawBytes[i + 2 * n] || 0;
                    data[j + 3] = 255;
                }
            } else {
                for (let i = 0; i < n; i++) {
                    const j = i * 4, k = i * 3;
                    data[j]     = rawBytes[k] || 0;
                    data[j + 1] = rawBytes[k + 1] || 0;
                    data[j + 2] = rawBytes[k + 2] || 0;
                    data[j + 3] = 255;
                }
            }
            cx.putImageData(imgData, 0, 0);
            return c;
        }

        function loadDataUrlAsImage(url) {
            return new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => reject(new Error('IMG_DECODE_FAIL'));
                img.src = url;
            });
        }

        function canvasToImage(canvasEl) {
            const url = canvasEl.toDataURL('image/png');
            return loadDataUrlAsImage(url);
        }

        // ====================================================================
        // 3. CARGA LIMPIA EN SPINEPLAN PRO (SIN TOCAR FLUJOS EXISTENTES)
        // ====================================================================
        function fitCameraToNewImage(img) {
            try { if (typeof deactivateTool === 'function') deactivateTool(); } catch (e) {}
            try { if (typeof dragObj !== 'undefined') dragObj = null; } catch (e) {}

            // Ocultar overlays vacíos si aún estaban visibles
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
                // Nueva radiografía DICOM: aplicar autocalibración real si existe PixelSpacing
                if (dcmObj.meta && dcmObj.meta.cmPerPx) {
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

        async function processDicomFile(file) {
            if (!file) return;
            notify(L().loading, false);
            try {
                const buf = await file.arrayBuffer();
                const { meta, bytes, dv } = parseDicomArrayBuffer(buf);

                let img = null;
                let dcmObj = null;

                if (meta.pixelDataEncapsulated) {
                    const frameBytes = extractEncapsulatedFrame(dv, bytes, meta.pixelDataOffset);
                    if (!frameBytes || frameBytes.length < 16) throw new Error('COMPRESSED_UNSUPPORTED');

                    if (meta.transferSyntax === '1.2.840.10008.1.2.5') {
                        // RLE Lossless decodificado a volumen crudo con Window/Level completo
                        const decoded = decodeRleLossless(frameBytes, meta.rows * meta.cols, meta.bitsAllocated, meta.samplesPerPixel);
                        if (!decoded) throw new Error('COMPRESSED_UNSUPPORTED');
                        if (meta.samplesPerPixel === 3) {
                            const c = renderRgbRawToCanvas(decoded, meta);
                            img = await canvasToImage(c);
                            dcmObj = { kind: 'rendered', meta };
                        } else {
                            const vol = buildRawGrayscaleVolume(decoded, meta, true);
                            const c = renderGrayscaleVolumeToCanvas(vol);
                            img = await canvasToImage(c);
                            dcmObj = vol;
                        }
                    } else {
                        // Intentar decodificación nativa del navegador (JPEG Baseline, PNG y JPEG 2000 en Safari/iPadOS)
                        const isJpeg = (frameBytes[0] === 0xFF && frameBytes[1] === 0xD8);
                        const isJp2  = (frameBytes[0] === 0xFF && frameBytes[1] === 0x4F) ||
                                       (frameBytes[4] === 0x6A && frameBytes[5] === 0x50);
                        const mime = isJpeg ? 'image/jpeg' : (isJp2 ? 'image/jp2' : 'image/jpeg');
                        const blob = new Blob([frameBytes], { type: mime });
                        const objUrl = URL.createObjectURL(blob);
                        try {
                            const rawImg = await loadDataUrlAsImage(objUrl);
                            const c = document.createElement('canvas');
                            c.width = rawImg.naturalWidth || meta.cols;
                            c.height = rawImg.naturalHeight || meta.rows;
                            const cx = c.getContext('2d');
                            cx.drawImage(rawImg, 0, 0);
                            // Convertir a dataURL estable para PDF y autosave
                            img = await canvasToImage(c);
                            dcmObj = { kind: 'rendered', meta };
                        } catch (decErr) {
                            throw new Error('COMPRESSED_UNSUPPORTED');
                        } finally {
                            URL.revokeObjectURL(objUrl);
                        }
                    }
                } else {
                    // Sin compresión: soporte completo 8/12/16-bit Grayscale (con Window/Level real) y RGB
                    const byteEnd = Math.min(bytes.length, meta.pixelDataOffset + meta.pixelDataLength);
                    const rawSlice = bytes.subarray(meta.pixelDataOffset, byteEnd);

                    if (meta.samplesPerPixel === 3) {
                        const c = renderRgbRawToCanvas(rawSlice, meta);
                        img = await canvasToImage(c);
                        dcmObj = { kind: 'rendered', meta };
                    } else {
                        const vol = buildRawGrayscaleVolume(rawSlice, meta, meta.littleEndian);
                        const c = renderGrayscaleVolumeToCanvas(vol);
                        img = await canvasToImage(c);
                        dcmObj = vol;
                    }
                }

                applyDicomImageToCurrentStage(img, dcmObj, false);
                openOrRefreshDicomPanel(dcmObj, true);

                const calNote = meta.cmPerPx
                    ? ` • ${L().calBadge} ${(meta.cmPerPx * 10).toFixed(3)} mm/px`
                    : ` • ${L().calNone}`;
                notify(`${L().loadedOk} (${meta.cols}×${meta.rows}${meta.modality ? ' ' + meta.modality : ''})${calNote}`, false);
            } catch (err) {
                console.warn('dicom_pro error:', err);
                if (err && err.message === 'COMPRESSED_UNSUPPORTED') {
                    notify(L().errComp, true);
                } else {
                    notify(L().errRead, true);
                }
            }
        }

        // ====================================================================
        // 4. PANEL FLOTANTE DE VENTANA / NIVEL (WINDOW / LEVEL EN VIVO)
        // ====================================================================
        function scheduleLiveWLUpdate(vol) {
            if (!vol || vol.kind !== 'gray') return;
            if (wlRenderRaf) cancelAnimationFrame(wlRenderRaf);
            wlRenderRaf = requestAnimationFrame(() => {
                wlRenderRaf = null;
                const c = renderGrayscaleVolumeToCanvas(vol);
                const url = c.toDataURL('image/jpeg', 0.92);
                const img = new Image();
                img.onload = () => {
                    // Actualizar imagen manteniendo zoom, pan y todas las mediciones intactas
                    applyDicomImageToCurrentStage(img, vol, true);
                };
                img.src = url;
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

        function ensureDicomPanel() {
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
                            <div class="flex justify-between text-[10px]">
                                <span id="sp-dcm-ww-lbl" class="text-gray-400">Ventana (Contraste):</span>
                                <span id="sp-dcm-ww-val" class="font-bold text-teal-300">-</span>
                            </div>
                            <input type="range" id="sp-dcm-ww-sl" min="1" max="4096" value="2000" class="w-full accent-teal-400">
                        </div>

                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]">
                                <span id="sp-dcm-wl-lbl" class="text-gray-400">Nivel (Brillo):</span>
                                <span id="sp-dcm-wl-val" class="font-bold text-sky-300">-</span>
                            </div>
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

            // Arrastre limpio desde la barra de título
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
                panelCollapsed = !panelCollapsed;
                document.getElementById('sp-dcm-body').classList.toggle('hidden', panelCollapsed);
                document.getElementById('sp-dcm-min').innerText = panelCollapsed ? '+' : '−';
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
                openOrRefreshDicomPanel(vol, false);
                scheduleLiveWLUpdate(vol);
            };

            document.getElementById('sp-dcm-p-auto').onclick = () => {
                const vol = getCurVol();
                if (!vol || vol.kind !== 'gray') return;
                vol.ww = vol.defaultWW;
                vol.wl = vol.defaultWL;
                openOrRefreshDicomPanel(vol, false);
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

        function openOrRefreshDicomPanel(dcmObj, forceShow) {
            const panel = ensureDicomPanel();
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

            if (!dcmObj || !dcmObj.meta) {
                panel.classList.add('hidden');
                return;
            }

            const m = dcmObj.meta;
            const calHtml = m.cmPerPx
                ? `<div class="text-emerald-400 font-bold">📏 ${esc(tx.calBadge)} ${(m.cmPerPx * 10).toFixed(3)} mm/px</div>`
                : `<div class="text-amber-300">📏 ${esc(tx.calNone)}</div>`;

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
                wwSl.min = 1;
                wwSl.max = Math.max(20, Math.round(span * 1.5));
                wwSl.step = span > 200 ? Math.max(1, Math.round(span / 400)) : 1;
                wwSl.value = Math.round(dcmObj.ww);

                wlSl.min = Math.round(dcmObj.minVal);
                wlSl.max = Math.round(dcmObj.maxVal);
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
                panelCollapsed = false;
                document.getElementById('sp-dcm-body').classList.remove('hidden');
                document.getElementById('sp-dcm-min').innerText = '−';
                panel.classList.remove('hidden');
            }
        }

        // ====================================================================
        // 5. INPUT DEDICADO + DETECCIÓN AUTOMÁTICA DE .dcm + DRAG & DROP
        // ====================================================================
        function ensureHiddenDicomInput() {
            let inp = document.getElementById('sp-dicom-file-input');
            if (inp) return inp;
            inp = document.createElement('input');
            inp.type = 'file';
            inp.id = 'sp-dicom-file-input';
            // Sin restricción estricta de accept para admitir archivos DICOM sin extensión de CDs hospitalarios (ej. IM00001)
            inp.className = 'hidden';
            inp.addEventListener('change', (e) => {
                const f = e.target.files && e.target.files[0];
                e.target.value = '';
                if (f) processDicomFile(f);
            });
            document.body.appendChild(inp);
            return inp;
        }

        window.openDicomFileDialog = function() {
            ensureHiddenDicomInput().click();
        };

        // Si el usuario elige un .dcm desde el cargador normal de imagen, redirigirlo a nuestro parser (JPG/PNG siguen igual)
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
                    processDicomFile(f);
                    e.target.value = '';
                }
            }, true);
        }

        // Drag & drop de archivos .dcm directamente sobre el área de la radiografía
        const dropTarget = document.getElementById('canvas-container') || document.body;
        if (dropTarget) {
            dropTarget.addEventListener('dragover', (e) => {
                if (e.dataTransfer && e.dataTransfer.types && Array.from(e.dataTransfer.types).includes('Files')) {
                    e.preventDefault();
                }
            });
            dropTarget.addEventListener('drop', (e) => {
                const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
                if (f && (/\.(dcm|dicom)$/i.test(f.name || '') || f.type === 'application/dicom')) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    processDicomFile(f);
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
                            window.openDicomFileDialog();
                        };
                        const calBadge = document.getElementById('sp-cal-badge');
                        if (calBadge && calBadge.parentNode === toolbar) {
                            toolbar.insertBefore(btn, calBadge.nextSibling);
                        } else {
                            toolbar.insertBefore(btn, toolbar.firstElementChild);
                        }
                    }
                    btn.textContent = tx.btnTop;
                    btn.title = tx.btnTopTip;
                }
            }

            // Actualizar textos del panel si existe
            const curVol = stageDicomState[getActiveStageKey()];
            if (document.getElementById('sp-dicom-wl-panel') && curVol) {
                openOrRefreshDicomPanel(curVol, false);
            }
        }

        if (typeof switchStage === 'function') {
            const prevSw = switchStage;
            switchStage = function() {
                const r = prevSw.apply(this, arguments);
                const vol = stageDicomState[getActiveStageKey()];
                const panel = document.getElementById('sp-dicom-wl-panel');
                if (panel) {
                    if (vol) openOrRefreshDicomPanel(vol, false);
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

        document.addEventListener('sp-lang-sync', injectDicomButtons);
        window.addEventListener('load', () => {
            injectDicomButtons();
            setTimeout(injectDicomButtons, 500);
            setTimeout(injectDicomButtons, 1400);
        });
        injectDicomButtons();
    } catch (err) {
        console.warn('Módulo dicom_pro V1:', err);
    }
})();
