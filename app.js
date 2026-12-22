/**
 * CertifObra - Municipalidad de Oncativo (Plan MUVI - Multi-Año y Multi-Etapa)
 * Full Engine with Etapa 2 & Etapa 3 Templates, Annual Budgets, Canvas Map Rendering, Official Logo & Landscape Actas
 */

const ACTIVE_WORKSPACE_SLUG = (() => {
  try {
    const p = new URLSearchParams(window.location.search).get('workspace');
    if (p && /^[a-z0-9_-]{3,40}$/i.test(p.trim())) return p.trim().toLowerCase();
  } catch (_) {}
  return 'plan_muvi_oncativo';
})();
const WS_STORAGE_SUFFIX = ACTIVE_WORKSPACE_SLUG === 'plan_muvi_oncativo' ? '' : `__ws_${ACTIVE_WORKSPACE_SLUG}`;
const STORAGE_KEY = 'certifobra_oncativo_muvi_v8' + WS_STORAGE_SUFFIX;

const DEFAULT_ONCATIVO_CONFIG = {
  municipalidad: "MUNICIPALIDAD DE ONCATIVO",
  secretaria: "SECRETARIA DE INFRAESTRUCTURA Y AMBIENTE",
  nombreObra: "PLAN MUVI / ETAPA 3",
  etapa: "ETAPA 3",
  montoTotalEtapa: null,
  montoPorVivienda: null,
  montoPorM2: null,
  unidadesTotalesM2: 96.00,
  fondoReparoPct: 5.0
};

// PLANTILLAS REUTILIZABLES POR ETAPA (Etapa 2 y Etapa 3)
const STAGE_TEMPLATES = {
  etapa2: {
    stageKey: 'etapa2',
    label: 'ETAPA 2',
    shortCode: 'E2',
    defaultMontoPorM2: null,
    defaultUnidadesDupla: 96.00,
    defaultUnidadesRifa: 48.00,
    fondoReparoPct: 5.0,
    items: [
      { num: 1, detalle: "Mampostería de elevación", unidad: "%", incidencia: 29.00 },
      { num: 2, detalle: "Columnas y vigas de encadenado superior", unidad: "%", incidencia: 4.00 },
      { num: 3, detalle: "Armado y llenado de losa", unidad: "%", incidencia: 32.00 },
      { num: 4, detalle: "Cubierta de Techo plano", unidad: "%", incidencia: 22.00 },
      { num: 5, detalle: "Base de tanque y revoque", unidad: "%", incidencia: 6.00 },
      { num: 6, detalle: "Mampostería de mesada", unidad: "%", incidencia: 4.00 },
      { num: 7, detalle: "Verja medianera y pilar", unidad: "%", incidencia: 3.00 }
    ]
  },
  etapa3: {
    stageKey: 'etapa3',
    label: 'ETAPA 3',
    shortCode: 'E3',
    defaultMontoPorM2: null,
    defaultUnidadesDupla: 96.00,
    defaultUnidadesRifa: 49.00,
    fondoReparoPct: 5.0,
    items: [
      { num: 1, detalle: "Carpeta Bajo Piso Cerámico", unidad: "%", incidencia: 5.00 },
      { num: 2, detalle: "Colocación de Marcos", unidad: "%", incidencia: 5.00 },
      { num: 3, detalle: "Revoque exterior completo", unidad: "%", incidencia: 21.00 },
      { num: 4, detalle: "Revoque interior", unidad: "%", incidencia: 22.00 },
      { num: 5, detalle: "Revoque cielorraso", unidad: "%", incidencia: 11.00 },
      { num: 6, detalle: "Colocación de Piso Cerámico", unidad: "%", incidencia: 12.00 },
      { num: 7, detalle: "Colocación de Zócalo", unidad: "%", incidencia: 2.00 },
      { num: 8, detalle: "Revestimientos", unidad: "%", incidencia: 4.00 },
      { num: 9, detalle: "Colocación mesada", unidad: "%", incidencia: 1.00 },
      { num: 10, detalle: "Colocación de Antepechos", unidad: "%", incidencia: 1.00 },
      { num: 11, detalle: "Vereda de Acceso y Municipal", unidad: "%", incidencia: 3.00 },
      { num: 12, detalle: "Vereda perimetral", unidad: "%", incidencia: 3.00 },
      { num: 13, detalle: "Detalles finales", unidad: "%", incidencia: 10.00 }
    ]
  }
};

// MONTOS CONFIGURADOS POR AÑO Y ETAPA (pendientes hasta carga de respaldo JSON o ingreso manual)
const DEFAULT_MONTOS_POR_ANIO_ETAPA = {
  2026: {
    etapa2: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 },
    etapa3: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 }
  },
  2027: {
    etapa2: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 },
    etapa3: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 }
  }
};

function cloneDefaultMontosPorAnioEtapa() {
  return JSON.parse(JSON.stringify(DEFAULT_MONTOS_POR_ANIO_ETAPA));
}

function normalizeMontosPorAnioEtapa(rawMontos) {
  const result = cloneDefaultMontosPorAnioEtapa();
  if (!rawMontos || typeof rawMontos !== 'object') return result;

  Object.keys(rawMontos).forEach(yearKey => {
    const yr = parseInt(yearKey, 10);
    if (isNaN(yr) || yr < 2000 || yr > 2100) return;
    const yrObj = rawMontos[yearKey];
    if (!yrObj || typeof yrObj !== 'object') return;
    if (!result[yr]) {
      result[yr] = {
        etapa2: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 },
        etapa3: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 }
      };
    }
    ['etapa2', 'etapa3'].forEach(sk => {
      if (yrObj[sk] && typeof yrObj[sk] === 'object') {
        const mv = yrObj[sk].montoPorVivienda;
        const m2 = yrObj[sk].montoPorM2;
        const fr = yrObj[sk].fondoReparoPct;
        result[yr][sk] = {
          montoPorVivienda: (mv !== null && mv !== undefined && mv !== '' && !isNaN(Number(mv)) && Number(mv) > 0) ? Number(mv) : null,
          montoPorM2: (m2 !== null && m2 !== undefined && m2 !== '' && !isNaN(Number(m2)) && Number(m2) > 0) ? Number(m2) : (result[yr][sk].montoPorM2 || null),
          fondoReparoPct: (fr !== null && fr !== undefined && !isNaN(Number(fr))) ? Math.max(0, Number(fr)) : 5.0
        };
      }
    });
  });
  return result;
}

function getConfiguredBudget(anio, stageKey) {
  if (!appState.tandasAnios) {
    appState.tandasAnios = [];
  } else {
    appState.tandasAnios = normalizeTandasAnios(appState.tandasAnios);
  }
  if (!appState.montosPorAnioEtapa) {
    appState.montosPorAnioEtapa = cloneDefaultMontosPorAnioEtapa();
  }
  const yr = parseInt(anio, 10);
  if (isNaN(yr) || !appState.montosPorAnioEtapa[yr]) return null;
  const cfg = appState.montosPorAnioEtapa[yr][stageKey];
  if (!cfg || cfg.montoPorVivienda === null || cfg.montoPorVivienda === undefined || isNaN(Number(cfg.montoPorVivienda)) || Number(cfg.montoPorVivienda) <= 0) {
    return null;
  }
  return {
    montoPorVivienda: Number(cfg.montoPorVivienda),
    montoPorM2: cfg.montoPorM2 ? Number(cfg.montoPorM2) : (STAGE_TEMPLATES[stageKey] ? STAGE_TEMPLATES[stageKey].defaultMontoPorM2 : 214000),
    fondoReparoPct: cfg.fondoReparoPct !== undefined ? Number(cfg.fondoReparoPct) : 5.0
  };
}

function normalizeStageKey(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (s === 'etapa2' || s === 'e2' || s === '2' || s.includes('etapa 2') || s.includes('etapa2')) return 'etapa2';
  return 'etapa3';
}

function getStageLabel(stageKey, customLabel) {
  if (customLabel && String(customLabel).trim() !== '') return String(customLabel).trim().toUpperCase();
  const sk = normalizeStageKey(stageKey);
  return STAGE_TEMPLATES[sk] ? STAGE_TEMPLATES[sk].label : 'ETAPA 3';
}

function getStageShortCode(stageKey, customLabel) {
  const sk = normalizeStageKey(stageKey || customLabel);
  return sk === 'etapa2' ? 'E2' : 'E3';
}

function parseLocationMeta(nombre, fallbackNumero = '') {
  const str = String(nombre || '').trim();
  const mzMatch = str.match(/Mz\.?\s*([A-Za-z0-9-]+)/i);
  const loteMatch = str.match(/Lote\s*([A-Za-z0-9-]+)/i);
  let numero = fallbackNumero;
  if (/CASA\s*RIFA/i.test(str)) {
    numero = 'CASA RIFA';
  } else {
    const numMatch = str.match(/VIVIENDA\s*:?\s*([A-Za-z0-9-]+)/i) || str.match(/CASA\s*:?\s*([A-Za-z0-9-]+)/i);
    if (numMatch && numMatch[1]) {
      numero = numMatch[1].trim();
    } else if (str) {
      numero = str.split('(')[0].trim();
    }
  }
  return {
    numero: numero || '',
    manzana: mzMatch ? mzMatch[1].trim() : '',
    lote: loteMatch ? loteMatch[1].trim() : '',
    nombre: str || ''
  };
}

function formatViviendaNombreFromMeta(meta, fallbackLabel = 'VIVIENDA: 1') {
  if (!meta) return fallbackLabel;
  const num = String(meta.numero || '').trim();
  const mz = String(meta.manzana || '').trim();
  const lote = String(meta.lote || '').trim();
  if (!num && !mz && !lote) {
    return meta.nombre || fallbackLabel;
  }
  const base = num
    ? (/^VIVIENDA/i.test(num) ? num.toUpperCase() : `VIVIENDA: ${num.toUpperCase()}`)
    : (meta.nombre ? meta.nombre.split('(')[0].trim() : fallbackLabel);
  const locParts = [];
  if (mz) locParts.push(`Mz ${mz}`);
  if (lote) locParts.push(`Lote ${lote}`);
  return locParts.length > 0 ? `${base} (${locParts.join(' ')})` : base;
}

function getConfiguredStageKeys(proj) {
  if (!proj || !proj.etapas || typeof proj.etapas !== 'object') return [];
  const keys = [];
  if (proj.etapas.etapa2) keys.push('etapa2');
  if (proj.etapas.etapa3) keys.push('etapa3');
  return keys;
}

function getMissingStageKey(proj) {
  const configured = getConfiguredStageKeys(proj);
  if (!configured.includes('etapa2')) return 'etapa2';
  if (!configured.includes('etapa3')) return 'etapa3';
  return null;
}

function getActiveStage(proj) {
  if (!proj) return null;
  if (!proj.etapas || typeof proj.etapas !== 'object') {
    sanitizeProjectData(proj);
  }
  const sk = proj.activeStageKey && proj.etapas[proj.activeStageKey]
    ? proj.activeStageKey
    : (proj.etapas.etapa3 ? 'etapa3' : (proj.etapas.etapa2 ? 'etapa2' : null));
  if (sk) proj.activeStageKey = sk;
  return sk ? proj.etapas[sk] : null;
}

function getStageByKey(proj, stageKey) {
  if (!proj) return null;
  if (!proj.etapas) sanitizeProjectData(proj);
  const sk = normalizeStageKey(stageKey);
  return proj.etapas[sk] || null;
}

function resolveStageContext(projOrStage, stageKeyOpt) {
  if (!projOrStage) return { proj: null, stage: null, stageKey: 'etapa3' };
  if (projOrStage.etapas && typeof projOrStage.etapas === 'object') {
    const sk = stageKeyOpt ? normalizeStageKey(stageKeyOpt) : (projOrStage.activeStageKey || (projOrStage.etapas.etapa3 ? 'etapa3' : 'etapa2'));
    const stage = projOrStage.etapas[sk] || getActiveStage(projOrStage);
    return { proj: projOrStage, stage, stageKey: stage ? stage.stageKey : sk };
  }
  return { proj: projOrStage, stage: projOrStage, stageKey: normalizeStageKey(projOrStage.stageKey || projOrStage.etapa) };
}

function getEffectiveMontoPorVivienda(stage) {
  if (!stage) return 0;
  if (stage.presupuestoPendiente === true) return 0;
  if (stage.montoPorVivienda !== null && stage.montoPorVivienda !== undefined && !isNaN(Number(stage.montoPorVivienda)) && Number(stage.montoPorVivienda) > 0) {
    return Number(stage.montoPorVivienda);
  }
  return 0;
}

function getEffectiveMontoTotalEtapa(stage, isSingle) {
  if (!stage || stage.presupuestoPendiente === true) return 0;
  if (stage.montoTotalEtapa !== null && stage.montoTotalEtapa !== undefined && !isNaN(Number(stage.montoTotalEtapa)) && Number(stage.montoTotalEtapa) > 0) {
    return Number(stage.montoTotalEtapa);
  }
  const mv = getEffectiveMontoPorVivienda(stage);
  return isSingle ? mv : (mv * 2);
}

function syncActiveStageMirror(proj) {
  if (!proj || !proj.etapas) return;
  const stage = getActiveStage(proj);
  if (!stage) return;

  proj.activeStageKey = stage.stageKey;
  proj.contratista = stage.contratista || '';
  proj.etapa = stage.etapa || getStageLabel(stage.stageKey);
  proj.selectedCertNum = stage.selectedCertNum || 1;
  proj.totalCerts = stage.totalCerts || 8;
  proj.fecha = stage.fecha || '';
  proj.fechasCertificados = stage.fechasCertificados;
  proj.montoPorVivienda = stage.montoPorVivienda;
  proj.montoTotalEtapa = stage.montoTotalEtapa;
  proj.presupuestoPendiente = !!stage.presupuestoPendiente;
  proj.esExcepcionMonto = !!stage.esExcepcionMonto;
  proj.montoPorM2 = stage.montoPorM2;
  proj.unidadesTotalesM2 = stage.unidadesTotalesM2;
  proj.fondoReparoPct = stage.fondoReparoPct;
  proj.otrosDescuentos = stage.otrosDescuentos || 0;
  proj.vivienda1 = stage.vivienda1;
  proj.vivienda2 = stage.vivienda2;
  proj.controlAcumulado = stage.controlAcumulado;
  proj.croquisImg = stage.croquisImg || null;
  proj.croquisImgs = stage.croquisImgs;
}

function buildStageFromTemplate(stageKey, opts = {}) {
  const sk = normalizeStageKey(stageKey);
  const tpl = STAGE_TEMPLATES[sk] || STAGE_TEMPLATES.etapa3;
  const isSingle = !!opts.esUnaSolaVivienda;
  const todayISO = opts.fecha || new Date().toISOString().split('T')[0];

  let montoPorVivienda = opts.montoPorVivienda !== undefined ? opts.montoPorVivienda : null;
  let montoPorM2 = opts.montoPorM2 !== undefined ? opts.montoPorM2 : tpl.defaultMontoPorM2;
  let fondoReparoPct = opts.fondoReparoPct !== undefined ? opts.fondoReparoPct : tpl.fondoReparoPct;
  let presupuestoPendiente = false;

  if (montoPorVivienda === undefined || montoPorVivienda === null) {
    const cfg = opts.anioTanda ? getConfiguredBudget(opts.anioTanda, sk) : null;
    if (cfg) {
      montoPorVivienda = cfg.montoPorVivienda;
      montoPorM2 = cfg.montoPorM2 || tpl.defaultMontoPorM2;
      fondoReparoPct = cfg.fondoReparoPct ?? tpl.fondoReparoPct;
    } else {
      montoPorVivienda = null;
      presupuestoPendiente = true;
    }
  } else if (isNaN(Number(montoPorVivienda)) || Number(montoPorVivienda) <= 0) {
    montoPorVivienda = null;
    presupuestoPendiente = true;
  } else {
    montoPorVivienda = Number(montoPorVivienda);
  }

  const montoTotalEtapa = presupuestoPendiente ? null : (isSingle ? montoPorVivienda : montoPorVivienda * 2);
  const unidadesM2 = opts.unidadesTotalesM2 || (isSingle ? tpl.defaultUnidadesRifa : tpl.defaultUnidadesDupla);

  const v1Name = opts.v1Nombre || 'VIVIENDA: 1';
  const v2Name = isSingle ? 'VIVIENDA 2 (N/A)' : (opts.v2Nombre || 'VIVIENDA: 2');

  const cloneItems = (avMap) => tpl.items.map(it => ({
    num: it.num,
    detalle: it.detalle,
    unidad: it.unidad || '%',
    incidencia: it.incidencia,
    avances: (avMap && avMap[it.num]) ? { ...avMap[it.num] } : {}
  }));

  return {
    stageKey: sk,
    etapa: opts.etapa || tpl.label,
    contratista: (opts.contratista || '').trim().toUpperCase(),
    selectedCertNum: opts.selectedCertNum || 1,
    totalCerts: Math.max(8, opts.totalCerts || 8),
    fecha: todayISO,
    fechasCertificados: opts.fechasCertificados ? { ...opts.fechasCertificados } : { 1: todayISO },
    montoPorVivienda,
    montoTotalEtapa,
    presupuestoPendiente,
    esExcepcionMonto: !!opts.esExcepcionMonto,
    montoPorM2: montoPorM2 || tpl.defaultMontoPorM2,
    unidadesTotalesM2: unidadesM2,
    fondoReparoPct: fondoReparoPct ?? 5.0,
    otrosDescuentos: opts.otrosDescuentos || 0,
    vivienda1: { nombre: v1Name, items: cloneItems(opts.avancesV1) },
    vivienda2: isSingle ? { nombre: 'VIVIENDA 2 (N/A)', items: [] } : { nombre: v2Name, items: cloneItems(opts.avancesV2) },
    controlAcumulado: opts.controlAcumulado ? JSON.parse(JSON.stringify(opts.controlAcumulado)) : {},
    croquisImg: opts.croquisImg || null,
    croquisImgs: opts.croquisImgs ? { ...opts.croquisImgs } : {}
  };
}

// Global App State
let appState = {
  activeProjectId: null,
  tandasAnios: [],
  montosPorAnioEtapa: cloneDefaultMontosPorAnioEtapa(),
  inicioFilters: { anio: 'ALL', etapa: 'ALL', query: '' },
  projects: []
};

function normalizeTandasAnios(raw) {
  if (!Array.isArray(raw)) return [];
  const set = new Set();
  raw.forEach(v => {
    const yr = parseInt(v, 10);
    if (!isNaN(yr) && yr >= 2020 && yr <= 2050) set.add(yr);
  });
  return Array.from(set).sort((a, b) => b - a);
}

// Temporary state for New Work modal croquis preview
let newWorkDraftCroquisImg = null;

// UI Navigation & Cascading Certification Selector State
let uiNavState = {
  mainSection: 'inicio',   // 'inicio' | 'certificacion' | 'historial'
  certSubTab: 'vivienda1', // 'vivienda1' | 'vivienda2' | 'certificado' | 'datos'
  certYear: null,          // '2026' | '2027' | 'UNASSIGNED'
  certStage: 'etapa3',     // 'etapa2' | 'etapa3'
  hasActiveWork: true,
  selectionCleared: false
};

// ==========================================
// INDEXEDDB MULTI-TIER PERSISTENCE ENGINE
// ==========================================
const IDB_NAME = 'CertifObraOncativoDB' + WS_STORAGE_SUFFIX;
const IDB_STORE = 'appStateStore';
const IDB_VERSION = 1;

function openIndexedDB() {
  return new Promise((resolve) => {
    if (!window.indexedDB) {
      resolve(null);
      return;
    }
    try {
      const request = indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = (e) => resolve(e.target.result);
      request.onerror = (e) => {
        console.warn('IndexedDB no accesible:', e);
        resolve(null);
      };
    } catch (err) {
      console.warn('Excepción abriendo IndexedDB:', err);
      resolve(null);
    }
  });
}

async function saveToIndexedDB(state) {
  try {
    const db = await openIndexedDB();
    if (!db) return;
    const ts = (state && typeof state.updatedAt === 'number' && !isNaN(state.updatedAt)) ? state.updatedAt : Date.now();
    const stateCopy = JSON.parse(JSON.stringify(state));
    delete stateCopy._compactWithoutLargeImages;
    stateCopy.updatedAt = ts;
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.put({ id: 'latest_state', state: stateCopy, updatedAt: ts });
  } catch (err) {
    console.warn('Error al guardar en IndexedDB:', err);
  }
}

async function loadFromIndexedDBWithMeta() {
  try {
    const db = await openIndexedDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get('latest_state');
        req.onsuccess = () => {
          if (req.result && req.result.state) {
            const stateObj = req.result.state;
            const stateTs = (typeof stateObj.updatedAt === 'number' && !isNaN(stateObj.updatedAt)) ? stateObj.updatedAt : 0;
            const recTs = (typeof req.result.updatedAt === 'number' && !isNaN(req.result.updatedAt)) ? req.result.updatedAt : 0;
            resolve({ state: stateObj, updatedAt: Math.max(stateTs, recTs) });
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  } catch (err) {
    console.warn('Error leyendo IndexedDB:', err);
    return null;
  }
}

async function loadFromIndexedDB() {
  const res = await loadFromIndexedDBWithMeta();
  return res ? res.state : null;
}

// ==========================================
// STORAGE MANAGEMENT & AUTO-SAVE
// ==========================================
let debounceSaveTimer = null;

function triggerDebouncedSave() {
  updateSaveIndicator(false);
  if (debounceSaveTimer) clearTimeout(debounceSaveTimer);
  debounceSaveTimer = setTimeout(() => {
    saveToStorage();
  }, 350);
}

function flushPendingInputs() {
  const activeEl = document.activeElement;
  if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT')) {
    try {
      activeEl.blur();
    } catch (_) {}
  }
}

// Window lifecycle listeners to guarantee saving on close or tab switch
window.addEventListener('beforeunload', () => {
  flushPendingInputs();
  saveToStorage();
});

window.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    flushPendingInputs();
    saveToStorage();
  }
});

const CROQUIS_VAULT_KEY = 'certifobra_croquis_vault_v1' + WS_STORAGE_SUFFIX;

function cleanObsoleteStorageKeys() {
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k !== STORAGE_KEY && k !== 'certifobra_backup_latest' && k !== CROQUIS_VAULT_KEY && (k.startsWith('certifobra_oncativo_muvi_v') || k.startsWith('certHistorial_'))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach(k => {
      try { localStorage.removeItem(k); } catch (_) {}
    });
  } catch (_) {}
}

function createCompactStateWithoutLargeImages(state, maxImgLen = 200000) {
  if (!state || !state.projects) return state;
  try {
    const clone = JSON.parse(JSON.stringify(state));
    clone._compactWithoutLargeImages = true;
    const stripTarget = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      if (obj.croquisGeneralImg && typeof obj.croquisGeneralImg === 'string' && obj.croquisGeneralImg.length > maxImgLen) {
        delete obj.croquisGeneralImg;
      }
      if (obj.croquisImg && typeof obj.croquisImg === 'string' && obj.croquisImg.length > maxImgLen) {
        delete obj.croquisImg;
      }
      if (obj.croquisImgs && typeof obj.croquisImgs === 'object') {
        Object.keys(obj.croquisImgs).forEach(k => {
          if (typeof obj.croquisImgs[k] === 'string' && obj.croquisImgs[k].length > maxImgLen) {
            delete obj.croquisImgs[k];
          }
        });
      }
    };
    clone.projects.forEach(p => {
      stripTarget(p);
      if (p && p.etapas && typeof p.etapas === 'object') {
        Object.keys(p.etapas).forEach(sk => stripTarget(p.etapas[sk]));
      }
    });
    return clone;
  } catch (_) {
    return state;
  }
}

function hydrateMissingCroquisFromSource(targetState, sourceState) {
  if (!targetState || !Array.isArray(targetState.projects) || !sourceState || !Array.isArray(sourceState.projects)) {
    return;
  }
  const hydrateObj = (tObj, sObj) => {
    if (!tObj || !sObj) return;
    if ((!tObj.croquisGeneralImg || tObj.croquisGeneralImg.length < 50) && sObj.croquisGeneralImg && typeof sObj.croquisGeneralImg === 'string' && sObj.croquisGeneralImg.length > 50) {
      tObj.croquisGeneralImg = sObj.croquisGeneralImg;
    }
    if ((!tObj.croquisImg || tObj.croquisImg.length < 50) && sObj.croquisImg && typeof sObj.croquisImg === 'string' && sObj.croquisImg.length > 50) {
      tObj.croquisImg = sObj.croquisImg;
    }
    if (sObj.croquisImgs && typeof sObj.croquisImgs === 'object') {
      if (!tObj.croquisImgs || typeof tObj.croquisImgs !== 'object') tObj.croquisImgs = {};
      Object.keys(sObj.croquisImgs).forEach(k => {
        if ((!tObj.croquisImgs[k] || tObj.croquisImgs[k].length < 50) && typeof sObj.croquisImgs[k] === 'string' && sObj.croquisImgs[k].length > 50) {
          tObj.croquisImgs[k] = sObj.croquisImgs[k];
        }
      });
    }
  };

  targetState.projects.forEach(tp => {
    if (!tp) return;
    const sp = sourceState.projects.find(p => p && p.id === tp.id) ||
      (tp.contratista ? sourceState.projects.find(p => p && p.contratista && p.contratista.toUpperCase().trim() === tp.contratista.toUpperCase().trim()) : null);
    if (!sp) return;

    hydrateObj(tp, sp);
    if (tp.etapas && sp.etapas) {
      ['etapa2', 'etapa3'].forEach(sk => {
        if (tp.etapas[sk] && sp.etapas[sk]) {
          hydrateObj(tp.etapas[sk], sp.etapas[sk]);
        }
      });
    }
    syncActiveStageMirror(tp);
  });
}

function updateSaveIndicator(isDone) {
  const badge = document.getElementById('saveStatusIndicator');
  if (!badge) return;

  if (!isDone) {
    badge.className = "hidden sm:flex items-center gap-1.5 bg-amber-950/80 border border-amber-500/40 text-amber-300 text-[11px] px-2 py-1.5 rounded-lg font-medium shadow-inner whitespace-nowrap";
    badge.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-amber-400"></i><span id="saveStatusText">Guardando...</span>`;
  } else {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    badge.className = "hidden sm:flex items-center gap-1.5 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[11px] px-2 py-1.5 rounded-lg font-medium shadow-inner whitespace-nowrap";
    badge.innerHTML = `<i class="fa-solid fa-circle-check text-emerald-400"></i><span id="saveStatusText">Guardado ${timeStr}</span>`;
  }
}

function saveToStorage(options = {}) {
  if (appState && Array.isArray(appState.projects)) {
    appState.projects.forEach(p => syncActiveStageMirror(p));
  }
  const prevTs = (appState && typeof appState.updatedAt === 'number' && !isNaN(appState.updatedAt)) ? appState.updatedAt : 0;
  appState.updatedAt = Math.max(Date.now(), prevTs + 1);
  delete appState._compactWithoutLargeImages;

  try {
    const serialized = JSON.stringify(appState);
    try {
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch (quotaErr) {
      console.warn("Cuota de localStorage excedida, ejecutando limpieza y optimización...", quotaErr);
      cleanObsoleteStorageKeys();
      try {
        localStorage.setItem(STORAGE_KEY, serialized);
      } catch (quotaErr2) {
        console.warn("Guardando versión compacta de emergencia (sin imágenes grandes)...", quotaErr2);
        const compactState = createCompactStateWithoutLargeImages(appState, 200000);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(compactState));
        } catch (quotaErr3) {
          console.warn("Guardando versión ultra-compacta (sin imágenes) en localStorage...", quotaErr3);
          const ultraCompact = createCompactStateWithoutLargeImages(appState, 0);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(ultraCompact));
        }
      }
    }

    try {
      localStorage.setItem('certifobra_backup_latest', serialized);
    } catch (_) {}
  } catch (err) {
    console.error("Error al guardar en localStorage:", err);
  }

  // Double redundancy: Save full state (with croquis and updatedAt) to IndexedDB
  saveToIndexedDB(appState);

  updateProjectCountBadge();
  updateSaveIndicator(true);

  if (!(options && options.skipCloud) && window.certifObraCloud && window.certifObraCloud.isSyncReady()) {
    if (options && options.flushCloud) {
      window.certifObraCloud.flushCloudSaveNow(false);
    } else {
      window.certifObraCloud.scheduleCloudSave();
    }
  }
}

window.applyCloudStateToApp = function(cloudState) {
  if (!cloudState || !Array.isArray(cloudState.projects)) return;
  appState = cloudState;
  appState.projects.forEach(p => {
    sanitizeProjectData(p);
    if (p.croquisGeneralImg && typeof p.croquisGeneralImg === 'string' && p.croquisGeneralImg.length > 50) {
      saveCroquisToPermanentCache(`${p.id}::general`, '', null, p.croquisGeneralImg);
    }
    getConfiguredStageKeys(p).forEach(sk => {
      const st = p.etapas[sk];
      if (!st) return;
      if (st.croquisImg && typeof st.croquisImg === 'string' && st.croquisImg.length > 50) {
        saveCroquisToPermanentCache(`${p.id}::${sk}`, st.contratista, st.selectedCertNum || 1, st.croquisImg);
      }
      if (st.croquisImgs && typeof st.croquisImgs === 'object') {
        Object.keys(st.croquisImgs).forEach(cK => {
          if (typeof st.croquisImgs[cK] === 'string' && st.croquisImgs[cK].length > 50) {
            saveCroquisToPermanentCache(`${p.id}::${sk}`, st.contratista, cK, st.croquisImgs[cK]);
          }
        });
      }
    });
  });

  if (!appState.tandasAnios) appState.tandasAnios = [];
  else appState.tandasAnios = normalizeTandasAnios(appState.tandasAnios);
  if (!appState.montosPorAnioEtapa) appState.montosPorAnioEtapa = cloneDefaultMontosPorAnioEtapa();
  if (!appState.inicioFilters) appState.inicioFilters = { anio: 'ALL', etapa: 'ALL', query: '' };
  if (!appState.activeProjectId || !appState.projects.some(p => p.id === appState.activeProjectId)) {
    appState.activeProjectId = appState.projects.length > 0 ? appState.projects[0].id : null;
  }

  saveToStorage({ skipCloud: true });
  syncCertSelectorsFromActiveProject();
  renderCertificationCascade();
  if (uiNavState.hasActiveWork) {
    loadCurrentDataToForm();
    updateCalculations();
  }
  renderMontosAnioEtapaConfig();
  renderHistorialTable();
  renderResumenCasasTable();
  renderInstitutionalLogos();
};

async function loadFromStorageWithFallbacks() {
  let idbValidated = null;
  let idbUpdatedAt = 0;
  try {
    const idbMeta = await loadFromIndexedDBWithMeta();
    if (idbMeta && idbMeta.state) {
      const v = validateAndNormalizeBackupState(idbMeta.state);
      if (v.ok) {
        idbValidated = v.state;
        idbUpdatedAt = idbMeta.updatedAt || v.state.updatedAt || 0;
      }
    }
  } catch (e) {
    console.warn("Fallo al consultar IndexedDB:", e);
  }

  // 1. Try primary localStorage key
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const validated = validateAndNormalizeBackupState(parsed);
      if (validated.ok) {
        const lsUpdatedAt = (parsed && typeof parsed.updatedAt === 'number' && !isNaN(parsed.updatedAt))
          ? parsed.updatedAt
          : (validated.state.updatedAt || 0);
        const lsIsCompact = !!(parsed && parsed._compactWithoutLargeImages);

        if (idbValidated) {
          if (idbUpdatedAt > lsUpdatedAt) {
            appState = idbValidated;
            appState.updatedAt = idbUpdatedAt;
            console.log("Datos más recientes recuperados desde IndexedDB.");
            return;
          }
          if (lsIsCompact) {
            hydrateMissingCroquisFromSource(validated.state, idbValidated);
            console.log("Edición más reciente cargada desde localStorage y croquis hidratados desde IndexedDB.");
          }
        }

        appState = validated.state;
        if (lsUpdatedAt > 0) appState.updatedAt = lsUpdatedAt;
        console.log("Datos cargados exitosamente de localStorage principal.");
        return;
      }
    }
  } catch (e) {
    console.warn("Fallo al leer STORAGE_KEY principal:", e);
  }

  // 2. Try latest backup key in localStorage
  try {
    const backupRaw = localStorage.getItem('certifobra_backup_latest');
    if (backupRaw) {
      const parsedBackup = JSON.parse(backupRaw);
      const validatedBackup = validateAndNormalizeBackupState(parsedBackup);
      if (validatedBackup.ok) {
        const bTs = (parsedBackup && typeof parsedBackup.updatedAt === 'number' && !isNaN(parsedBackup.updatedAt)) ? parsedBackup.updatedAt : 0;
        if (idbValidated && idbUpdatedAt > bTs) {
          appState = idbValidated;
          appState.updatedAt = idbUpdatedAt;
          console.log("Datos más recientes recuperados desde IndexedDB.");
          saveToStorage();
          return;
        }
        appState = validatedBackup.state;
        console.log("Datos restaurados desde copia de respaldo de localStorage.");
        saveToStorage();
        return;
      }
    }
  } catch (e) {}

  // 3. Search older localStorage keys
  try {
    let bestOldState = null;
    let maxProjects = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.includes('certifobra') || k.includes('muvi')) && k !== STORAGE_KEY && k !== CROQUIS_VAULT_KEY) {
        try {
          const val = JSON.parse(localStorage.getItem(k));
          const validatedOld = validateAndNormalizeBackupState(val);
          if (validatedOld.ok && validatedOld.state.projects.length > maxProjects) {
            maxProjects = validatedOld.state.projects.length;
            bestOldState = validatedOld.state;
          }
        } catch (_) {}
      }
    }
    if (bestOldState && maxProjects > 0) {
      if (idbValidated && idbUpdatedAt > (bestOldState.updatedAt || 0)) {
        appState = idbValidated;
        appState.updatedAt = idbUpdatedAt;
      } else {
        appState = bestOldState;
      }
      console.log(`Datos migrados desde versión previa (${appState.projects.length} obras encontradas).`);
      saveToStorage();
      return;
    }
  } catch (e) {}

  // 4. Fallback to IndexedDB
  if (idbValidated) {
    appState = idbValidated;
    if (idbUpdatedAt > 0) appState.updatedAt = idbUpdatedAt;
    console.log("Datos recuperados exitosamente desde IndexedDB.");
    saveToStorage();
    return;
  }
}

function loadFromStorage() {
  loadFromStorageWithFallbacks();
}

const OFFICIAL_DATASET_VERSION = '2026-12-09_MULTIANIO_MULTIETAPA_v5';

// INITIALIZATION
document.addEventListener('DOMContentLoaded', async () => {
  await loadFromStorageWithFallbacks();
  if (!appState.tandasAnios) {
    appState.tandasAnios = [];
  } else {
    appState.tandasAnios = normalizeTandasAnios(appState.tandasAnios);
  }
  if (!appState.montosPorAnioEtapa) {
    appState.montosPorAnioEtapa = cloneDefaultMontosPorAnioEtapa();
  }
  if (!appState.inicioFilters) {
    appState.inicioFilters = { anio: 'ALL', etapa: 'ALL', query: '' };
  }

  if (!appState.projects || !Array.isArray(appState.projects) || appState.projects.length === 0) {
    appState.projects = [];
    appState.activeProjectId = null;
    appState.datasetVersion = OFFICIAL_DATASET_VERSION;
  } else {
    appState.projects.forEach(p => sanitizeProjectData(p));
    if (!appState.activeProjectId || !appState.projects.some(p => p.id === appState.activeProjectId)) {
      appState.activeProjectId = appState.projects[0].id;
    }
    appState.datasetVersion = OFFICIAL_DATASET_VERSION;
    saveToStorage({ skipCloud: true });
  }

  recoverCroquisFromOlderStorage(false);

  syncCertSelectorsFromActiveProject();
  renderCertificationCascade();
  if (uiNavState.hasActiveWork) {
    loadCurrentDataToForm();
    updateCalculations();
  }
  renderMontosAnioEtapaConfig();
  renderHistorialTable();
  renderInstitutionalLogos();
  switchMainSection('inicio');
  updateSaveIndicator(true);

  if (window.certifObraCloud && typeof window.certifObraCloud.init === 'function') {
    await window.certifObraCloud.init();
  }
});

function updateProjectCountBadge() {
  const badge = document.getElementById('projectCountBadge');
  if (badge) {
    badge.innerText = appState.projects ? appState.projects.length : 0;
  }
}

function getCurrentProject() {
  const proj = appState.projects.find(p => p.id === appState.activeProjectId);
  if (proj) sanitizeProjectData(proj);
  return proj || null;
}

function getCertDate(projOrStage, certNum, stageKeyOpt) {
  const { stage } = resolveStageContext(projOrStage, stageKeyOpt);
  if (!stage) return new Date().toISOString().split('T')[0];
  const num = certNum || stage.selectedCertNum || 1;
  if (stage.fechasCertificados && stage.fechasCertificados[num]) {
    return stage.fechasCertificados[num];
  }
  if (num === 'final') {
    return stage.fechaCertificadoFinal || stage.fecha || new Date().toISOString().split('T')[0];
  }
  if (stage.fecha) return stage.fecha;
  return new Date().toISOString().split('T')[0];
}

function getProjectTotalCerts(projOrStage, stageKeyOpt) {
  const { stage } = resolveStageContext(projOrStage, stageKeyOpt);
  if (!stage) return 8;
  let maxC = stage.totalCerts || 8;
  if (typeof stage.selectedCertNum === 'number' && stage.selectedCertNum > maxC) {
    maxC = stage.selectedCertNum;
  }
  const checkViv = (viv) => {
    if (viv && viv.items) {
      viv.items.forEach(it => {
        if (it.avances) {
          Object.keys(it.avances).forEach(k => {
            const num = parseInt(k, 10);
            if (!isNaN(num) && num > maxC) maxC = num;
          });
        }
      });
    }
  };
  checkViv(stage.vivienda1);
  checkViv(stage.vivienda2);
  return Math.max(8, maxC);
}

function isProjectEligibleForCF(projOrStage, stageKeyOpt) {
  const { proj, stage } = resolveStageContext(projOrStage, stageKeyOpt);
  if (!stage) return false;

  const checkViv = (viv) => {
    if (!viv || !viv.items || viv.items.length === 0) return false;
    return viv.items.every(item => {
      let sumAvances = 0;
      if (item.avances && typeof item.avances === 'object') {
        Object.keys(item.avances).forEach(c => {
          const cNum = parseInt(c, 10);
          if (!isNaN(cNum) && cNum >= 1) {
            const val = Number(item.avances[c]) || 0;
            sumAvances += val;
          }
        });
      }
      return sumAvances >= 99.99;
    });
  };

  const isSingle = proj ? !!proj.esUnaSolaVivienda : false;
  const v1Ready = checkViv(stage.vivienda1);
  const v2Ready = isSingle ? true : checkViv(stage.vivienda2);
  return v1Ready && v2Ready;
}

function getItemAvanceSumExcludingCert(item, excludeCertNum) {
  let sum = 0;
  if (item && item.avances && typeof item.avances === 'object') {
    const excl = parseInt(excludeCertNum, 10);
    Object.keys(item.avances).forEach(k => {
      const cNum = parseInt(k, 10);
      if (!isNaN(cNum) && cNum >= 1 && cNum !== excl) {
        const v = Number(item.avances[k]);
        if (!isNaN(v)) sum += v;
      }
    });
  }
  return Math.round(sum * 10000) / 10000;
}

function validateItemAvance(item, certNum, rawVal) {
  const isEmpty = rawVal === '' || rawVal === null || rawVal === undefined;
  const val = isEmpty ? 0 : Number(rawVal);
  const sumOthers = getItemAvanceSumExcludingCert(item, certNum);
  const maxAllowed = Math.max(0, Math.round((100 - sumOthers) * 10000) / 10000);

  if (isNaN(val)) {
    return { valid: false, reason: 'nan', value: 0, isEmpty, maxAllowed, sumOthers };
  }
  if (val < 0) {
    return { valid: false, reason: 'negative', value: val, isEmpty, maxAllowed, sumOthers };
  }
  if (val > maxAllowed + 1e-6) {
    return { valid: false, reason: 'exceeds_100', value: val, isEmpty, maxAllowed, sumOthers };
  }
  return { valid: true, value: val, isEmpty, maxAllowed, sumOthers };
}

function detectProjectAvanceExcesses(projOrStage, stageKeyOpt) {
  const { proj, stage } = resolveStageContext(projOrStage, stageKeyOpt);
  const excesses = [];
  if (!stage) return excesses;
  const isSingle = proj ? !!proj.esUnaSolaVivienda : false;
  const checkViv = (viv, vivKey) => {
    if (!viv || !Array.isArray(viv.items)) return;
    viv.items.forEach(item => {
      let total = 0;
      let hasNegative = false;
      if (item && item.avances && typeof item.avances === 'object') {
        Object.keys(item.avances).forEach(k => {
          const cNum = parseInt(k, 10);
          if (!isNaN(cNum) && cNum >= 1) {
            const v = Number(item.avances[k]);
            if (!isNaN(v)) {
              if (v < 0) hasNegative = true;
              total += v;
            }
          }
        });
      }
      total = Math.round(total * 10000) / 10000;
      if (total > 100 + 1e-6 || hasNegative) {
        excesses.push({
          vivKey,
          vivName: viv.nombre || (vivKey === 'v1' ? 'Vivienda 1' : 'Vivienda 2'),
          stageLabel: stage.etapa || getStageLabel(stage.stageKey),
          itemNum: item.num,
          detalle: item.detalle || `Ítem ${item.num}`,
          total,
          hasNegative
        });
      }
    });
  };
  checkViv(stage.vivienda1, 'v1');
  if (!isSingle) checkViv(stage.vivienda2, 'v2');
  return excesses;
}

function renderAvanceExcessWarnings(proj) {
  const stage = getActiveStage(proj);
  const excesses = detectProjectAvanceExcesses(proj, stage ? stage.stageKey : null);
  ['v1', 'v2'].forEach(vivKey => {
    const secId = vivKey === 'v1' ? 'section-vivienda1' : 'section-vivienda2';
    const bannerId = vivKey === 'v1' ? 'v1ExcessWarningBanner' : 'v2ExcessWarningBanner';
    const section = document.getElementById(secId);
    if (!section) return;

    const vivExcesses = excesses.filter(e => e.vivKey === vivKey);
    let banner = document.getElementById(bannerId);

    if (vivExcesses.length === 0) {
      if (banner) banner.remove();
      return;
    }

    if (!banner) {
      banner = document.createElement('div');
      banner.id = bannerId;
      banner.className = 'no-print bg-amber-50 border border-amber-400 text-amber-900 rounded-xl p-3 text-xs font-medium space-y-1';
      const headerEl = section.firstElementChild;
      if (headerEl && headerEl.nextSibling) {
        section.insertBefore(banner, headerEl.nextSibling);
      } else {
        section.prepend(banner);
      }
    }

    const listHtml = vivExcesses.map(e => {
      const reasonTxt = e.hasNegative && e.total <= 100
        ? `contiene valores negativos (acumulado ${e.total.toFixed(2)}%)`
        : `acumulado ${e.total.toFixed(2)}% (excede el 100% en ${(e.total - 100).toFixed(2)}%)`;
      return `<li><strong>Ítem ${e.itemNum} — ${escapeHtml(e.detalle)}:</strong> ${reasonTxt}</li>`;
    }).join('');

    banner.innerHTML = `
      <div class="font-bold flex items-center gap-1.5 text-amber-950">
        <i class="fa-solid fa-triangle-exclamation text-amber-600"></i>
        <span>Se detectaron excesos o inconsistencias en datos existentes (no se corrigieron automáticamente):</span>
      </div>
      <ul class="list-disc pl-5 space-y-0.5">${listHtml}</ul>
    `;
  });
}

function showAvanceValidationNotice(vivKey, msg) {
  const secId = vivKey === 'v1' ? 'section-vivienda1' : 'section-vivienda2';
  const noticeId = vivKey === 'v1' ? 'v1AvanceValidationNotice' : 'v2AvanceValidationNotice';
  const section = document.getElementById(secId);
  if (!section) return;

  let notice = document.getElementById(noticeId);
  if (!msg) {
    if (notice) notice.remove();
    return;
  }

  if (!notice) {
    notice = document.createElement('div');
    notice.id = noticeId;
    notice.setAttribute('role', 'alert');
    notice.className = 'no-print bg-rose-50 border border-rose-400 text-rose-900 rounded-xl p-3 text-xs font-semibold flex items-center justify-between gap-3';
    const headerEl = section.firstElementChild;
    if (headerEl && headerEl.nextSibling) {
      section.insertBefore(notice, headerEl.nextSibling);
    } else {
      section.prepend(notice);
    }
  }
  notice.innerHTML = `
    <div class="flex items-center gap-2">
      <i class="fa-solid fa-circle-exclamation text-rose-600"></i>
      <span>${escapeHtml(msg)}</span>
    </div>
    <button type="button" onclick="this.parentElement.remove()" class="text-rose-500 hover:text-rose-800 font-bold px-1" title="Cerrar aviso">&times;</button>
  `;
}

function hasMatrixAvancesForCert(projOrStage, certNum, stageKeyOpt) {
  const { proj, stage } = resolveStageContext(projOrStage, stageKeyOpt);
  if (!stage || certNum === 'final') return false;
  const isSingle = proj ? !!proj.esUnaSolaVivienda : false;
  const key = String(certNum);
  const checkViv = (viv) => {
    if (!viv || !Array.isArray(viv.items)) return false;
    return viv.items.some(item =>
      item && item.avances && typeof item.avances === 'object' &&
      Object.prototype.hasOwnProperty.call(item.avances, key) &&
      item.avances[key] !== '' && item.avances[key] !== null && item.avances[key] !== undefined
    );
  };
  if (checkViv(stage.vivienda1)) return true;
  if (!isSingle && checkViv(stage.vivienda2)) return true;
  return false;
}

function isHistoricalControlOnlyCert(projOrStage, certNum, stageKeyOpt) {
  const { proj, stage } = resolveStageContext(projOrStage, stageKeyOpt);
  if (!stage || certNum === 'final') return false;
  const entry = stage.controlAcumulado && stage.controlAcumulado[certNum];
  if (!entry || typeof entry !== 'object') return false;
  if (entry.fromMatrix === true) return false;
  if (hasMatrixAvancesForCert(proj, certNum, stage.stageKey)) return false;
  const hasHistoricalAmounts = (Number(entry.bruto) || 0) > 0 || (Number(entry.liquido) || 0) > 0 || (Number(entry.fReparo) || 0) > 0;
  return hasHistoricalAmounts;
}

function syncControlAcumuladoForCert(projOrStage, certNum, markFromMatrix = true, stageKeyOpt) {
  const { proj, stage } = resolveStageContext(projOrStage, stageKeyOpt);
  if (!stage || certNum === 'final') return;
  const cNum = parseInt(certNum, 10);
  if (isNaN(cNum) || cNum < 1) return;

  if (!markFromMatrix && isHistoricalControlOnlyCert(proj, cNum, stage.stageKey)) {
    return;
  }

  const isSingle = proj ? !!proj.esUnaSolaVivienda : false;
  const montoPorVivienda = getEffectiveMontoPorVivienda(stage);

  let v1Pct = 0;
  if (stage.vivienda1 && Array.isArray(stage.vivienda1.items)) {
    stage.vivienda1.items.forEach(item => {
      const inc = Number(item.incidencia) || 0;
      const avance = item.avances && item.avances[cNum] !== undefined ? (Number(item.avances[cNum]) || 0) : 0;
      v1Pct += inc * (avance / 100);
    });
  }

  let v2Pct = 0;
  if (!isSingle && stage.vivienda2 && Array.isArray(stage.vivienda2.items)) {
    stage.vivienda2.items.forEach(item => {
      const inc = Number(item.incidencia) || 0;
      const avance = item.avances && item.avances[cNum] !== undefined ? (Number(item.avances[cNum]) || 0) : 0;
      v2Pct += inc * (avance / 100);
    });
  }

  const brutoV1 = montoPorVivienda * (v1Pct / 100);
  const brutoV2 = isSingle ? 0 : (montoPorVivienda * (v2Pct / 100));
  const bruto = brutoV1 + brutoV2;
  const fReparo = bruto * ((stage.fondoReparoPct ?? 5) / 100);
  const otrosDesc = stage.otrosDescuentos || 0;
  const liquido = bruto - fReparo - otrosDesc;

  if (!stage.controlAcumulado || typeof stage.controlAcumulado !== 'object') {
    stage.controlAcumulado = {};
  }
  stage.controlAcumulado[cNum] = {
    bruto: bruto,
    liquido: liquido,
    fReparo: fReparo,
    fromMatrix: true
  };
  if (proj && proj.etapas) syncActiveStageMirror(proj);
}

function validateItemsArray(items, label) {
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: `${label} no contiene ítems válidos.` };
  }
  const valid = items.every(it => it && typeof it === 'object' && (it.detalle !== undefined || it.num !== undefined));
  if (!valid) {
    return { ok: false, error: `${label} contiene rubros con estructura incompatible.` };
  }
  return { ok: true };
}

function normalizeItemsArray(items) {
  return items.map((it, idx) => ({
    ...it,
    num: it.num !== undefined ? it.num : (idx + 1),
    detalle: it.detalle !== undefined ? String(it.detalle) : `Ítem ${idx + 1}`,
    unidad: it.unidad || '%',
    incidencia: Number(it.incidencia) || 0,
    avances: (it.avances && typeof it.avances === 'object' && !Array.isArray(it.avances)) ? { ...it.avances } : {}
  }));
}

function validateAndNormalizeBackupState(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'El archivo no contiene una estructura de respaldo válida.' };
  }

  let sourceProjects = null;
  let sourceActiveId = null;

  if (Array.isArray(raw)) {
    sourceProjects = raw;
  } else if (Array.isArray(raw.projects)) {
    sourceProjects = raw.projects;
    sourceActiveId = raw.activeProjectId || null;
  } else {
    return { ok: false, error: 'Falta la lista de obras ("projects") en el archivo de respaldo.' };
  }

  if (sourceProjects.length === 0) {
    return { ok: false, error: 'El archivo de respaldo no contiene ninguna obra registrada.' };
  }

  let clonedProjects;
  try {
    clonedProjects = JSON.parse(JSON.stringify(sourceProjects));
  } catch (err) {
    return { ok: false, error: 'No se pudo leer el contenido del respaldo.' };
  }

  for (let i = 0; i < clonedProjects.length; i++) {
    const p = clonedProjects[i];
    if (!p || typeof p !== 'object' || Array.isArray(p)) {
      return { ok: false, error: `La obra en posición ${i + 1} tiene un formato inválido.` };
    }

    const hasStages = p.etapas && typeof p.etapas === 'object' && !Array.isArray(p.etapas) &&
      (p.etapas.etapa2 || p.etapas.etapa3);

    const hasIdentity = (typeof p.contratista === 'string' && p.contratista.trim() !== '') ||
      (typeof p.nombreObra === 'string' && p.nombreObra.trim() !== '') ||
      (typeof p.id === 'string' && p.id.trim() !== '') ||
      (hasStages && Object.values(p.etapas).some(st => st && typeof st.contratista === 'string' && st.contratista.trim() !== ''));
    if (!hasIdentity) {
      return { ok: false, error: `La obra en posición ${i + 1} no tiene contratista, nombre ni identificador.` };
    }

    if (hasStages) {
      const stageKeys = Object.keys(p.etapas).filter(k => k === 'etapa2' || k === 'etapa3');
      if (stageKeys.length === 0) {
        return { ok: false, error: `La obra "${p.nombreObra || p.id || (i + 1)}" no contiene etapas válidas.` };
      }
      for (const sk of stageKeys) {
        const st = p.etapas[sk];
        if (!st || typeof st !== 'object') {
          return { ok: false, error: `La etapa ${sk} de "${p.nombreObra || p.id || (i + 1)}" tiene un formato inválido.` };
        }
        const v1Check = validateItemsArray(st.vivienda1 && st.vivienda1.items, `La obra "${p.nombreObra || st.contratista || p.id}" (${sk} vivienda1)`);
        if (!v1Check.ok) return v1Check;
        st.vivienda1.items = normalizeItemsArray(st.vivienda1.items);

        if (st.vivienda2 && st.vivienda2.items !== undefined && !Array.isArray(st.vivienda2.items)) {
          return { ok: false, error: `La obra "${p.nombreObra || p.id}" (${sk}) contiene datos incompatibles en vivienda2.` };
        }
        if (st.vivienda2 && Array.isArray(st.vivienda2.items) && st.vivienda2.items.length > 0) {
          const v2Check = validateItemsArray(st.vivienda2.items, `La obra "${p.nombreObra || st.contratista || p.id}" (${sk} vivienda2)`);
          if (!v2Check.ok) return v2Check;
          st.vivienda2.items = normalizeItemsArray(st.vivienda2.items);
        }
      }
    } else {
      // Legacy single-stage backup structure
      const v1Check = validateItemsArray(p.vivienda1 && p.vivienda1.items, `La obra "${p.contratista || p.id || (i + 1)}" (vivienda1)`);
      if (!v1Check.ok) return v1Check;
      p.vivienda1.items = normalizeItemsArray(p.vivienda1.items);

      if (p.vivienda2 && p.vivienda2.items !== undefined && !Array.isArray(p.vivienda2.items)) {
        return { ok: false, error: `La obra "${p.contratista || p.id || (i + 1)}" contiene datos incompatibles en vivienda2.` };
      }
      if (p.vivienda2 && Array.isArray(p.vivienda2.items) && p.vivienda2.items.length > 0) {
        const v2Check = validateItemsArray(p.vivienda2.items, `La obra "${p.contratista || p.id || (i + 1)}" (vivienda2)`);
        if (!v2Check.ok) return v2Check;
        p.vivienda2.items = normalizeItemsArray(p.vivienda2.items);
      }
    }

    if (!p.id || typeof p.id !== 'string') {
      p.id = 'proj_imp_' + i + '_' + Date.now();
    }

    sanitizeProjectData(p);
  }

  const validActiveId = sourceActiveId && clonedProjects.some(p => p.id === sourceActiveId)
    ? sourceActiveId
    : clonedProjects[0].id;

  const normalizedState = {
    activeProjectId: validActiveId,
    datasetVersion: OFFICIAL_DATASET_VERSION,
    tandasAnios: normalizeTandasAnios(raw.tandasAnios),
    montosPorAnioEtapa: normalizeMontosPorAnioEtapa(raw.montosPorAnioEtapa),
    inicioFilters: (raw.inicioFilters && typeof raw.inicioFilters === 'object')
      ? {
          anio: raw.inicioFilters.anio || 'ALL',
          etapa: raw.inicioFilters.etapa || 'ALL',
          query: raw.inicioFilters.query || ''
        }
      : { anio: 'ALL', etapa: 'ALL', query: '' },
    projects: clonedProjects
  };
  if (typeof raw.updatedAt === 'number' && !isNaN(raw.updatedAt)) {
    normalizedState.updatedAt = raw.updatedAt;
  }

  return { ok: true, state: normalizedState };
}

function getTotalFondoReparoAcumulado(projOrStage, stageKeyOpt) {
  const { proj, stage } = resolveStageContext(projOrStage, stageKeyOpt);
  if (!stage) return 0;
  const totalCerts = getProjectTotalCerts(proj, stage.stageKey);
  let sumFondo = 0;
  for (let c = 1; c <= totalCerts; c++) {
    const certFinancials = getCertTotals(proj, c, stage.stageKey);
    sumFondo += certFinancials.fReparo || 0;
  }
  return sumFondo;
}

function updateTableHeadersAndFooters(totalCerts) {
  const configs = [
    { headerId: 'v1TableColspanHeader', subRowId: 'v1TableSubheaderRow', footerId: 'v1FooterColspan', isPrint: false },
    { headerId: 'v1PrintColspanHeader', subRowId: 'v1PrintSubheaderRow', footerId: 'v1PrintFooterColspan', isPrint: true },
    { headerId: 'v2TableColspanHeader', subRowId: 'v2TableSubheaderRow', footerId: 'v2FooterColspan', isPrint: false },
    { headerId: 'v2PrintColspanHeader', subRowId: 'v2PrintSubheaderRow', footerId: 'v2PrintFooterColspan', isPrint: true }
  ];

  configs.forEach(cfg => {
    const header = document.getElementById(cfg.headerId);
    if (header) {
      header.setAttribute('colspan', totalCerts);
      header.innerText = `% AVANCE (CERTIFICADOS 1 A ${totalCerts})`;
    }

    const footer = document.getElementById(cfg.footerId);
    if (footer) {
      footer.setAttribute('colspan', totalCerts);
    }

    const subRow = document.getElementById(cfg.subRowId);
    if (subRow) {
      let html = '';
      if (!cfg.isPrint) {
        html += `<td colspan="3" class="border-r"></td>`;
        for (let c = 1; c <= totalCerts; c++) {
          html += `<td class="p-1 border-r min-w-[44px]">${c}</td>`;
        }
        html += `<td colspan="4"></td>`;
      } else {
        html += `<td colspan="3" class="border-r border-slate-400 border-b-2 border-slate-900"></td>`;
        for (let c = 1; c <= totalCerts; c++) {
          html += `<td class="p-1 border-r border-slate-400 border-b-2 border-slate-900 w-8">${c}</td>`;
        }
        html += `<td colspan="4" class="border-b-2 border-slate-900"></td>`;
      }
      subRow.innerHTML = html;
    }
  });
}

function sanitizeStageData(st, p, sk) {
  const stageKey = normalizeStageKey(sk || st.stageKey || st.etapa);
  const tpl = STAGE_TEMPLATES[stageKey] || STAGE_TEMPLATES.etapa3;
  const isSingle = !!p.esUnaSolaVivienda;

  st.stageKey = stageKey;
  if (!st.etapa) st.etapa = tpl.label;
  if (st.contratista === undefined || st.contratista === null) st.contratista = '';
  if (!st.selectedCertNum) st.selectedCertNum = 1;
  if (st.fondoReparoPct === undefined || st.fondoReparoPct === null || isNaN(st.fondoReparoPct)) {
    st.fondoReparoPct = tpl.fondoReparoPct;
  }
  if (!st.montoPorM2 || isNaN(st.montoPorM2)) st.montoPorM2 = tpl.defaultMontoPorM2;
  if (!st.unidadesTotalesM2 || isNaN(st.unidadesTotalesM2)) {
    st.unidadesTotalesM2 = isSingle ? tpl.defaultUnidadesRifa : tpl.defaultUnidadesDupla;
  }
  if (isSingle && st.unidadesTotalesM2 === 96.00) {
    st.unidadesTotalesM2 = tpl.defaultUnidadesRifa;
  }

  // Budget handling: preserve imported/configured budgets, or mark pending when missing
  const rawViv = Number(st.montoPorVivienda);
  const rawTot = Number(st.montoTotalEtapa);
  const hasViv = st.montoPorVivienda !== null && st.montoPorVivienda !== undefined && !isNaN(rawViv) && rawViv > 0;
  const hasTot = st.montoTotalEtapa !== null && st.montoTotalEtapa !== undefined && !isNaN(rawTot) && rawTot > 0;

  if (st.presupuestoPendiente === true || (!hasViv && !hasTot)) {
    st.presupuestoPendiente = true;
    st.montoPorVivienda = null;
    st.montoTotalEtapa = null;
  } else {
    st.presupuestoPendiente = false;
    st.montoPorVivienda = hasViv ? rawViv : (isSingle ? rawTot : (rawTot / 2));
    st.montoTotalEtapa = hasTot ? rawTot : (isSingle ? st.montoPorVivienda : (st.montoPorVivienda * 2));
    if (isSingle && Math.abs(st.montoTotalEtapa - (st.montoPorVivienda * 2)) < 0.01) {
      st.montoTotalEtapa = st.montoPorVivienda;
    }
  }

  if (!st.vivienda1) {
    st.vivienda1 = { nombre: (p.viviendasMeta && p.viviendasMeta.v1 ? p.viviendasMeta.v1.nombre : "VIVIENDA 1"), items: [] };
  }
  if (!Array.isArray(st.vivienda1.items)) st.vivienda1.items = [];

  if (isSingle) {
    st.vivienda2 = { nombre: "VIVIENDA 2 (N/A)", items: [] };
  } else {
    if (!st.vivienda2) {
      st.vivienda2 = { nombre: (p.viviendasMeta && p.viviendasMeta.v2 ? p.viviendasMeta.v2.nombre : "VIVIENDA 2"), items: [] };
    }
    if (!Array.isArray(st.vivienda2.items)) st.vivienda2.items = [];
  }

  st.totalCerts = getProjectTotalCerts(st);

  if (!st.fechasCertificados || typeof st.fechasCertificados !== 'object') {
    st.fechasCertificados = {};
    if (st.fecha) {
      st.fechasCertificados[st.selectedCertNum] = st.fecha;
    }
  }
  if (!st.controlAcumulado || typeof st.controlAcumulado !== 'object') {
    st.controlAcumulado = {};
  }
  if (!st.croquisImgs || typeof st.croquisImgs !== 'object') {
    st.croquisImgs = {};
    if (st.croquisImg) {
      st.croquisImgs[st.selectedCertNum || 1] = st.croquisImg;
    }
  }
  if (st.otrosDescuentos === undefined || isNaN(st.otrosDescuentos)) {
    st.otrosDescuentos = 0;
  }
}

function sanitizeProjectData(p) {
  if (!p) return;
  if (!p.municipalidad) p.municipalidad = DEFAULT_ONCATIVO_CONFIG.municipalidad;
  if (!p.secretaria) p.secretaria = DEFAULT_ONCATIVO_CONFIG.secretaria;
  if (!p.nombreObra) p.nombreObra = DEFAULT_ONCATIVO_CONFIG.nombreObra;

  // Normalize anioTanda: valid integer or null (Sin año asignado — never guessed from cert dates!)
  if (p.anioTanda !== null && p.anioTanda !== undefined && p.anioTanda !== '') {
    const parsedYr = parseInt(p.anioTanda, 10);
    p.anioTanda = (!isNaN(parsedYr) && parsedYr >= 2000 && parsedYr <= 2100) ? parsedYr : null;
  } else {
    p.anioTanda = null;
  }

  // Migrate legacy single-stage project into multi-stage structure if p.etapas is missing
  if (!p.etapas || typeof p.etapas !== 'object' || (!p.etapas.etapa2 && !p.etapas.etapa3)) {
    const inferredSk = normalizeStageKey(p.etapa || 'etapa3');
    p.etapas = {};
    p.etapas[inferredSk] = {
      stageKey: inferredSk,
      etapa: p.etapa || getStageLabel(inferredSk),
      contratista: p.contratista || '',
      selectedCertNum: p.selectedCertNum || 1,
      totalCerts: p.totalCerts || 8,
      fecha: p.fecha || new Date().toISOString().split('T')[0],
      fechasCertificados: p.fechasCertificados ? { ...p.fechasCertificados } : {},
      montoPorVivienda: p.montoPorVivienda,
      montoTotalEtapa: p.montoTotalEtapa,
      presupuestoPendiente: !!p.presupuestoPendiente,
      esExcepcionMonto: !!p.esExcepcionMonto,
      montoPorM2: p.montoPorM2,
      unidadesTotalesM2: p.unidadesTotalesM2,
      fondoReparoPct: p.fondoReparoPct,
      otrosDescuentos: p.otrosDescuentos || 0,
      vivienda1: p.vivienda1 || { nombre: 'VIVIENDA 1', items: [] },
      vivienda2: p.vivienda2 || { nombre: 'VIVIENDA 2 (N/A)', items: [] },
      controlAcumulado: p.controlAcumulado || {},
      croquisImg: p.croquisImg || null,
      croquisImgs: p.croquisImgs || {}
    };
    p.activeStageKey = inferredSk;
  }

  const firstStage = p.etapas.etapa3 || p.etapas.etapa2;
  const refV1 = (p.viviendasMeta && p.viviendasMeta.v1) ? p.viviendasMeta.v1.nombre : (firstStage && firstStage.vivienda1 ? firstStage.vivienda1.nombre : (p.vivienda1 ? p.vivienda1.nombre : ''));
  const refV2 = (p.viviendasMeta && p.viviendasMeta.v2) ? p.viviendasMeta.v2.nombre : (firstStage && firstStage.vivienda2 ? firstStage.vivienda2.nombre : (p.vivienda2 ? p.vivienda2.nombre : ''));

  const isCasaRifa = (refV1 && refV1.toUpperCase().includes('CASA RIFA')) || (p.nombreObra && p.nombreObra.toUpperCase().includes('CASA RIFA'));
  const noV2 = !refV2 || refV2.toUpperCase().includes('N/A');

  if (p.tipoObra === 'rifa' || p.esUnaSolaVivienda === true || isCasaRifa || noV2) {
    p.esUnaSolaVivienda = true;
    p.tipoObra = 'rifa';
  } else {
    p.esUnaSolaVivienda = false;
    p.tipoObra = 'dupla';
  }

  // Build/normalize shared viviendasMeta (v1, v2)
  if (!p.viviendasMeta || typeof p.viviendasMeta !== 'object') {
    p.viviendasMeta = {};
  }
  if (!p.viviendasMeta.v1) {
    p.viviendasMeta.v1 = parseLocationMeta(refV1 || 'VIVIENDA: 1');
  }
  if (!p.viviendasMeta.v1.nombre) {
    p.viviendasMeta.v1.nombre = formatViviendaNombreFromMeta(p.viviendasMeta.v1, 'VIVIENDA: 1');
  }

  if (p.esUnaSolaVivienda) {
    p.viviendasMeta.v2 = null;
  } else {
    if (!p.viviendasMeta.v2) {
      p.viviendasMeta.v2 = parseLocationMeta(refV2 || 'VIVIENDA: 2');
    }
    if (!p.viviendasMeta.v2.nombre) {
      p.viviendasMeta.v2.nombre = formatViviendaNombreFromMeta(p.viviendasMeta.v2, 'VIVIENDA: 2');
    }
  }

  // Sanitize every configured stage
  ['etapa2', 'etapa3'].forEach(sk => {
    if (p.etapas[sk]) {
      sanitizeStageData(p.etapas[sk], p, sk);
    }
  });

  if (!p.activeStageKey || !p.etapas[p.activeStageKey]) {
    p.activeStageKey = p.etapas.etapa3 ? 'etapa3' : 'etapa2';
  }

  syncActiveStageMirror(p);
}

// Sin datos históricos precargados en código público: las obras se cargan desde Supabase o respaldo JSON.

// ==========================================
// NAVEGACIÓN PRINCIPAL Y CASCADA DE CERTIFICACIÓN
// (Año → Etapa → Albañil → Certificado)
// ==========================================
function getProjectYearKey(proj) {
  if (!proj || proj.anioTanda === null || proj.anioTanda === undefined || isNaN(parseInt(proj.anioTanda, 10))) {
    return 'UNASSIGNED';
  }
  return String(parseInt(proj.anioTanda, 10));
}

function getAvailableCertYears() {
  const yearsSet = new Set();
  let hasUnassigned = false;
  (appState.tandasAnios || []).forEach(y => {
    const yr = parseInt(y, 10);
    if (!isNaN(yr) && yr >= 2020 && yr <= 2050) yearsSet.add(yr);
  });
  (appState.projects || []).forEach(p => {
    if (!p) return;
    if (p.anioTanda !== null && p.anioTanda !== undefined && !isNaN(parseInt(p.anioTanda, 10))) {
      yearsSet.add(parseInt(p.anioTanda, 10));
    } else {
      hasUnassigned = true;
    }
  });
  const list = Array.from(yearsSet).sort((a, b) => b - a).map(y => String(y));
  if (hasUnassigned) list.push('UNASSIGNED');
  return list;
}

function getProjectsMissingStageInYear(yearKey, stageKey) {
  if (!yearKey) return [];
  const sk = normalizeStageKey(stageKey);
  return (appState.projects || []).filter(p => {
    if (!p) return false;
    sanitizeProjectData(p);
    return getProjectYearKey(p) === String(yearKey) && !(p.etapas && p.etapas[sk]);
  });
}

function getProjectsForCertYearAndStage(yearKey, stageKey) {
  const sk = normalizeStageKey(stageKey);
  return (appState.projects || []).filter(p => {
    if (!p) return false;
    sanitizeProjectData(p);
    return getProjectYearKey(p) === String(yearKey) && !!(p.etapas && p.etapas[sk]);
  });
}

function formatContractorOptionLabel(proj, stageKey) {
  const sk = normalizeStageKey(stageKey);
  const stage = (proj.etapas && proj.etapas[sk]) ? proj.etapas[sk] : getActiveStage(proj);
  const rawCont = stage && typeof stage.contratista === 'string' ? stage.contratista.trim() : '';
  const contractorLabel = rawCont !== '' ? rawCont : 'Sin albañil asignado';

  const isSingle = !!proj.esUnaSolaVivienda;
  const m1 = proj.viviendasMeta && proj.viviendasMeta.v1 ? proj.viviendasMeta.v1 : parseLocationMeta(stage && stage.vivienda1 ? stage.vivienda1.nombre : '');
  const m2 = (!isSingle && proj.viviendasMeta && proj.viviendasMeta.v2) ? proj.viviendasMeta.v2 : (!isSingle && stage && stage.vivienda2 ? parseLocationMeta(stage.vivienda2.nombre) : null);

  let idPart = '';
  if (isSingle) {
    const v1Label = m1.numero || extractShortName(stage && stage.vivienda1 ? stage.vivienda1.nombre : proj.nombreObra || 'Vivienda');
    const locParts = [];
    if (m1.manzana) locParts.push(`Mz ${m1.manzana}`);
    if (m1.lote) locParts.push(`Lote ${m1.lote}`);
    idPart = locParts.length > 0 ? `${v1Label} (${locParts.join(' ')})` : (proj.nombreObra || v1Label);
  } else {
    const n1 = m1.numero || extractShortName(stage && stage.vivienda1 ? stage.vivienda1.nombre : '1');
    const n2 = (m2 && m2.numero) ? m2.numero : extractShortName(stage && stage.vivienda2 ? stage.vivienda2.nombre : '2');
    const mz = m1.manzana || (m2 && m2.manzana) || '';
    const vivNums = `Viv. ${n1} y ${n2}`;
    idPart = mz ? `${vivNums} (Mz ${mz})` : (proj.nombreObra ? `${vivNums} · ${proj.nombreObra}` : vivNums);
  }

  return `${contractorLabel} — ${idPart}`;
}

function syncCertSelectorsFromActiveProject() {
  const proj = getCurrentProject();
  if (!proj) {
    const years = getAvailableCertYears();
    uiNavState.certYear = years[0] || null;
    uiNavState.certStage = 'etapa3';
    uiNavState.hasActiveWork = false;
    return;
  }
  uiNavState.certYear = getProjectYearKey(proj);
  uiNavState.certStage = proj.activeStageKey || (proj.etapas && proj.etapas.etapa3 ? 'etapa3' : 'etapa2');
  uiNavState.hasActiveWork = !!(proj.etapas && proj.etapas[uiNavState.certStage]);
  uiNavState.selectionCleared = false;
}

function setCertActionControlsDisabled(disabled) {
  const ids = ['btnAddNewCert', 'btnExportPdfCert', 'btnExportPdfViv1', 'btnExportPdfViv2', 'btnDeleteWorkInDatos'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = !!disabled;
  });
}

function renderCertificationCascade() {
  const yearSel = document.getElementById('certYearSelect');
  const stageSel = document.getElementById('certStageSelect');
  const projSel = document.getElementById('projectSelect');
  const certSel = document.getElementById('certSelect');
  const badgeWorks = document.getElementById('badgeMatchingWorksCount');
  const badgeStage = document.getElementById('badgeStageStatus');
  const badgeCerts = document.getElementById('badgeTotalCerts');
  const btnAdd = document.getElementById('btnAddMissingStage');
  const btnAddLabel = document.getElementById('btnAddMissingStageLabel');
  const btnAddDatos = document.getElementById('btnAddStageInDatos');
  const btnAddDatosLabel = document.getElementById('btnAddStageInDatosLabel');
  const chip = document.getElementById('certActiveSummaryChip');

  updateProjectCountBadge();

  // 1. AÑO
  const years = getAvailableCertYears();
  if (!uiNavState.certYear || !years.includes(uiNavState.certYear)) {
    const currentProj = getCurrentProject();
    const curY = currentProj ? getProjectYearKey(currentProj) : null;
    uiNavState.certYear = (curY && years.includes(curY)) ? curY : (years[0] || null);
  }
  if (yearSel) {
    yearSel.innerHTML = '';
    if (years.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.innerText = 'Sin años';
      yearSel.appendChild(opt);
      yearSel.disabled = true;
    } else {
      yearSel.disabled = false;
      years.forEach(yKey => {
        const opt = document.createElement('option');
        opt.value = yKey;
        opt.innerText = yKey === 'UNASSIGNED' ? 'Sin año asignado' : yKey;
        if (yKey === uiNavState.certYear) opt.selected = true;
        yearSel.appendChild(opt);
      });
    }
  }

  // 2. ETAPA (siempre ofrece Etapa 2 y Etapa 3)
  if (!uiNavState.certStage || (uiNavState.certStage !== 'etapa2' && uiNavState.certStage !== 'etapa3')) {
    const currentProj = getCurrentProject();
    uiNavState.certStage = (currentProj && currentProj.activeStageKey) ? currentProj.activeStageKey : 'etapa3';
  }
  if (stageSel) {
    stageSel.value = uiNavState.certStage;
  }

  // 3. ALBAÑIL (obras filtradas por Año + Etapa)
  const matching = uiNavState.certYear ? getProjectsForCertYearAndStage(uiNavState.certYear, uiNavState.certStage) : [];
  if (badgeWorks) {
    badgeWorks.innerText = `${matching.length} ${matching.length === 1 ? 'obra' : 'obras'}`;
  }

  if (matching.length === 0) {
    uiNavState.hasActiveWork = false;
    if (projSel) {
      projSel.innerHTML = '';
      const opt = document.createElement('option');
      opt.value = '';
      opt.innerText = 'Todavía no hay obras para esta etapa';
      projSel.appendChild(opt);
      projSel.disabled = true;
    }
    if (certSel) {
      certSel.innerHTML = '';
      const opt = document.createElement('option');
      opt.value = '';
      opt.innerText = 'Sin certificados';
      certSel.appendChild(opt);
      certSel.disabled = true;
    }
    setCertActionControlsDisabled(true);
    if (btnAddDatos) btnAddDatos.classList.add('hidden');
    if (badgeStage) badgeStage.innerText = '0 obras';
    if (badgeCerts) badgeCerts.innerText = '0 actas';
    if (chip) chip.innerText = 'Todavía no hay obras para esta etapa';

    const emptyTitle = document.getElementById('certEmptyStateTitle');
    const emptyDetail = document.getElementById('certEmptyStateDetail');
    const yLbl = uiNavState.certYear === 'UNASSIGNED' ? 'Sin año asignado' : (uiNavState.certYear || 'este año');
    const sLbl = uiNavState.certStage === 'etapa2' ? 'Etapa 2' : 'Etapa 3';
    if (emptyTitle) {
      emptyTitle.innerText = 'Todavía no hay obras para esta etapa';
    }
    if (emptyDetail) {
      emptyDetail.innerText = `No hay obras cargadas para ${yLbl} — ${sLbl}. Podés crear una obra nueva o agregar ${sLbl} a una ficha existente de ${yLbl}.`;
    }

    // Show existing fichas from the same year that are missing this stage
    const eligibleBox = document.getElementById('certEmptyEligibleFichasBox');
    const eligibleTitle = document.getElementById('certEmptyEligibleTitle');
    const eligibleList = document.getElementById('certEmptyEligibleList');
    const eligibleFichas = getProjectsMissingStageInYear(uiNavState.certYear, uiNavState.certStage);
    if (eligibleBox && eligibleList) {
      if (eligibleFichas.length > 0) {
        eligibleBox.classList.remove('hidden');
        if (eligibleTitle) {
          eligibleTitle.innerText = `Fichas existentes de ${yLbl} sin ${sLbl} (${eligibleFichas.length})`;
        }
        eligibleList.innerHTML = eligibleFichas.map(p => {
          const otherSk = uiNavState.certStage === 'etapa2' ? 'etapa3' : 'etapa2';
          const otherSt = p.etapas && p.etapas[otherSk] ? p.etapas[otherSk] : getActiveStage(p);
          const otherLbl = otherSk === 'etapa2' ? 'Etapa 2' : 'Etapa 3';
          const isSingle = !!p.esUnaSolaVivienda;
          const vivText = isSingle
            ? (p.viviendasMeta && p.viviendasMeta.v1 ? p.viviendasMeta.v1.nombre : '')
            : `${p.viviendasMeta && p.viviendasMeta.v1 ? p.viviendasMeta.v1.nombre : ''} · ${p.viviendasMeta && p.viviendasMeta.v2 ? p.viviendasMeta.v2.nombre : ''}`;
          const contText = (otherSt && otherSt.contratista) ? otherSt.contratista : 'Sin albañil asignado';
          return `
            <div class="bg-white border border-emerald-200 rounded-lg p-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div class="space-y-0.5">
                <div class="text-xs font-bold text-slate-900">${escapeHtml(p.nombreObra || vivText)}</div>
                <div class="text-[11px] text-slate-600">${escapeHtml(vivText)}</div>
                <div class="text-[10px] text-slate-500">Tiene ${otherLbl} (${escapeHtml(contText)})</div>
              </div>
              <button type="button" onclick="openAddStageModalForProject('${p.id}', '${uiNavState.certStage}')" class="btn-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition shadow whitespace-nowrap inline-flex items-center gap-1.5">
                <i class="fa-solid fa-plus"></i> Agregar ${sLbl} a esta ficha
              </button>
            </div>
          `;
        }).join('');
      } else {
        eligibleBox.classList.add('hidden');
        eligibleList.innerHTML = '';
      }
    }

    applyNavigationVisibility();
    return;
  }

  // If the previously open work was deleted, leave selection cleared until user chooses another
  if (uiNavState.selectionCleared) {
    uiNavState.hasActiveWork = false;
    if (projSel) {
      projSel.disabled = false;
      projSel.innerHTML = '';
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.innerText = '— Seleccioná una obra —';
      placeholder.selected = true;
      projSel.appendChild(placeholder);
      matching.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.innerText = formatContractorOptionLabel(p, uiNavState.certStage);
        projSel.appendChild(opt);
      });
    }
    if (certSel) {
      certSel.innerHTML = '';
      const opt = document.createElement('option');
      opt.value = '';
      opt.innerText = 'Sin certificados';
      certSel.appendChild(opt);
      certSel.disabled = true;
    }
    setCertActionControlsDisabled(true);
    if (btnAdd) btnAdd.classList.add('hidden');
    if (btnAddDatos) btnAddDatos.classList.add('hidden');
    if (badgeStage) badgeStage.innerText = 'Sin selección';
    if (badgeCerts) badgeCerts.innerText = '0 actas';
    if (chip) chip.innerText = 'Sin obra seleccionada';
    const emptyTitle = document.getElementById('certEmptyStateTitle');
    const emptyDetail = document.getElementById('certEmptyStateDetail');
    if (emptyTitle) emptyTitle.innerText = 'Sin obra seleccionada';
    if (emptyDetail) emptyDetail.innerText = 'La obra abierta fue eliminada. Elegí otra obra en el desplegable Albañil o creá una nueva obra.';
    const eligibleBox = document.getElementById('certEmptyEligibleFichasBox');
    if (eligibleBox) eligibleBox.classList.add('hidden');
    applyNavigationVisibility();
    return;
  }

  // Preserve previous project selection if still valid in matching; otherwise pick first matching
  let activeProj = matching.find(p => p.id === appState.activeProjectId);
  if (!activeProj) {
    activeProj = matching[0];
    appState.activeProjectId = activeProj.id;
  }
  activeProj.activeStageKey = uiNavState.certStage;
  syncActiveStageMirror(activeProj);
  uiNavState.hasActiveWork = true;

  if (projSel) {
    projSel.disabled = false;
    projSel.innerHTML = '';
    matching.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.innerText = formatContractorOptionLabel(p, uiNavState.certStage);
      if (p.id === activeProj.id) opt.selected = true;
      projSel.appendChild(opt);
    });
  }

  // Update stage badge, + Etapa button & summary chip
  const configured = getConfiguredStageKeys(activeProj);
  const missingKey = getMissingStageKey(activeProj);
  const missingLabel = missingKey === 'etapa2' ? 'Etapa 2' : 'Etapa 3';

  if (badgeStage) {
    badgeStage.innerText = configured.length === 2 ? 'E2 + E3' : `${configured.length}/2`;
  }
  if (missingKey) {
    if (btnAdd) {
      btnAdd.disabled = false;
      btnAdd.classList.remove('hidden');
    }
    if (btnAddLabel) btnAddLabel.innerText = `Agregar ${missingLabel}`;
    if (btnAddDatos) btnAddDatos.classList.remove('hidden');
    if (btnAddDatosLabel) btnAddDatosLabel.innerText = `Agregar ${missingLabel} a esta ficha`;
  } else {
    if (btnAdd) btnAdd.classList.add('hidden');
    if (btnAddDatos) btnAddDatos.classList.add('hidden');
  }

  if (chip) {
    const yText = activeProj.anioTanda ? `Tanda ${activeProj.anioTanda}` : 'Sin año asignado';
    const stageObj = getActiveStage(activeProj);
    const tipoText = activeProj.esUnaSolaVivienda ? 'Vivienda individual (Rifa)' : 'Dupla (2 viviendas)';
    const pendText = stageObj && stageObj.presupuestoPendiente ? ' · Monto pendiente' : '';
    chip.innerText = `${yText} · ${tipoText}${pendText}`;
  }

  setCertActionControlsDisabled(false);
  if (certSel) certSel.disabled = false;

  // Toggle Viv 2 PDF button based on single vs dupla
  const btnPdfV2 = document.getElementById('btnExportPdfViv2');
  if (btnPdfV2) {
    if (activeProj.esUnaSolaVivienda) btnPdfV2.classList.add('hidden');
    else btnPdfV2.classList.remove('hidden');
  }

  // 4. CERTIFICADO
  renderCertSelect();
  applyNavigationVisibility();
}

// Backward-compatible selector render aliases
function renderProjectSelect() {
  renderCertificationCascade();
}

function renderStageSelect() {
  renderCertificationCascade();
}

function renderCertSelect() {
  const select = document.getElementById('certSelect');
  if (!select) return;
  if (!uiNavState.hasActiveWork) {
    select.innerHTML = `<option value="">Sin certificados</option>`;
    select.disabled = true;
    return;
  }

  select.disabled = false;
  select.innerHTML = '';

  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  const currentCert = stage ? stage.selectedCertNum : 1;
  const totalCerts = getProjectTotalCerts(proj, stage ? stage.stageKey : null);
  const eligibleCF = isProjectEligibleForCF(proj, stage ? stage.stageKey : null);

  for (let i = 1; i <= totalCerts; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.innerText = `Acta N° ${i} (Certificado ${i})`;
    if (i === currentCert) opt.selected = true;
    select.appendChild(opt);
  }

  const optFinal = document.createElement('option');
  optFinal.value = 'final';
  if (eligibleCF) {
    optFinal.innerText = `🏁 Certificado Final (Devolución Fondo Reparo)`;
    optFinal.className = "font-extrabold text-emerald-800 bg-emerald-50";
    if (currentCert === 'final') optFinal.selected = true;
  } else {
    optFinal.innerText = `🔒 Certificado Final (Bloqueado: Requiere 100% en todos los ítems)`;
    optFinal.disabled = true;
    optFinal.className = "text-slate-400 bg-slate-100 italic";
  }
  select.appendChild(optFinal);

  const badge = document.getElementById('badgeTotalCerts');
  if (badge) {
    badge.innerText = currentCert === 'final' ? 'Cert. Final' : `${totalCerts} actas`;
  }

  const settingsCount = document.getElementById('settingsTotalCertsCount');
  if (settingsCount) settingsCount.innerText = `${totalCerts} Actas Habilitadas`;

  updateEtapa2To3TransitionBanner();
}

function updateEtapa2To3TransitionBanner() {
  const banner = document.getElementById('etapa2CompleteBanner');
  if (!banner) return;

  const isCertSection = (uiNavState.mainSection || 'inicio') === 'certificacion';
  if (!isCertSection || !uiNavState.hasActiveWork) {
    banner.classList.add('hidden');
    return;
  }

  const proj = getCurrentProject();
  if (!proj) {
    banner.classList.add('hidden');
    return;
  }
  sanitizeProjectData(proj);

  const activeStageKey = normalizeStageKey(uiNavState.certStage || proj.activeStageKey || 'etapa3');
  if (activeStageKey !== 'etapa2' || !(proj.etapas && proj.etapas.etapa2)) {
    banner.classList.add('hidden');
    return;
  }

  const e2Complete = isProjectEligibleForCF(proj, 'etapa2');
  if (!e2Complete) {
    banner.classList.add('hidden');
    return;
  }

  const hasE3 = !!(proj.etapas && proj.etapas.etapa3);
  const titleEl = document.getElementById('etapa2CompleteTitle');
  const subEl = document.getElementById('etapa2CompleteSubtitle');
  const iconEl = document.getElementById('etapa2CompleteIcon');
  const btnPrep = document.getElementById('btnPrepareStage3');
  const btnOpen = document.getElementById('btnOpenExistingStage3');

  banner.classList.remove('hidden');
  if (hasE3) {
    const e3Cont = (proj.etapas.etapa3.contratista || '').trim() || 'Sin albañil asignado';
    banner.className = 'rounded-xl shadow-sm border p-3.5 sm:px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print bg-sky-50 border-sky-300';
    if (iconEl) iconEl.className = 'w-9 h-9 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-sm';
    if (titleEl) {
      titleEl.className = 'font-heading font-bold text-sky-950 text-sm';
      titleEl.innerText = 'Etapa 2 completa (100%) — Etapa 3 ya está creada en esta ficha';
    }
    if (subEl) {
      subEl.className = 'text-xs text-sky-900/85';
      subEl.innerText = `Etapa 3 ya se encuentra configurada (Albañil: ${e3Cont}). Abrila directamente sin duplicar la etapa.`;
    }
    if (btnPrep) btnPrep.classList.add('hidden');
    if (btnOpen) btnOpen.classList.remove('hidden');
  } else {
    banner.className = 'rounded-xl shadow-sm border p-3.5 sm:px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print bg-emerald-50 border-emerald-300';
    if (iconEl) iconEl.className = 'w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm';
    if (titleEl) {
      titleEl.className = 'font-heading font-bold text-emerald-950 text-sm';
      titleEl.innerText = 'Etapa 2 completa (100%) — Lista para pasar a Etapa 3';
    }
    if (subEl) {
      subEl.className = 'text-xs text-emerald-900/85';
      subEl.innerText = 'Reutilizá año, viviendas, manzana, lotes y croquis general en esta misma ficha con sus 13 rubros en 0% desde el Acta N.º 1.';
    }
    if (btnPrep) btnPrep.classList.remove('hidden');
    if (btnOpen) btnOpen.classList.add('hidden');
  }
}

function openExistingStageForProject(projId, stageKey) {
  const proj = (appState.projects || []).find(p => p.id === projId);
  if (!proj) return;
  sanitizeProjectData(proj);
  const sk = normalizeStageKey(stageKey);
  if (!proj.etapas || !proj.etapas[sk]) return;

  appState.activeProjectId = proj.id;
  proj.activeStageKey = sk;
  syncActiveStageMirror(proj);
  uiNavState.selectionCleared = false;
  syncCertSelectorsFromActiveProject();
  saveToStorage();
  switchMainSection('certificacion', 'vivienda1');
}

function openExistingStage3ForCurrentProject() {
  const proj = getCurrentProject();
  if (!proj) return;
  openExistingStageForProject(proj.id, 'etapa3');
}

function onCertYearChange(yearVal) {
  showAvanceValidationNotice('v1', null);
  showAvanceValidationNotice('v2', null);
  uiNavState.selectionCleared = false;
  uiNavState.certYear = yearVal || null;
  renderCertificationCascade();
  if (uiNavState.hasActiveWork) {
    loadCurrentDataToForm();
    updateCalculations();
    saveToStorage();
  }
}

function onCertStageChange(stageKey) {
  showAvanceValidationNotice('v1', null);
  showAvanceValidationNotice('v2', null);
  uiNavState.selectionCleared = false;
  uiNavState.certStage = normalizeStageKey(stageKey);
  renderCertificationCascade();
  if (uiNavState.hasActiveWork) {
    loadCurrentDataToForm();
    updateCalculations();
    saveToStorage();
  }
}

function onCertProjectChange(projId) {
  if (!projId) return;
  showAvanceValidationNotice('v1', null);
  showAvanceValidationNotice('v2', null);
  uiNavState.selectionCleared = false;
  appState.activeProjectId = projId;
  const proj = getCurrentProject();
  if (proj) {
    if (proj.etapas && proj.etapas[uiNavState.certStage]) {
      proj.activeStageKey = uiNavState.certStage;
      syncActiveStageMirror(proj);
    }
    uiNavState.certYear = getProjectYearKey(proj);
    uiNavState.hasActiveWork = true;
    if (proj.esUnaSolaVivienda && uiNavState.certSubTab === 'vivienda2') {
      uiNavState.certSubTab = 'vivienda1';
    }
  }
  renderCertificationCascade();
  loadCurrentDataToForm();
  updateCalculations();
  saveToStorage();
}

function selectProject(projId) {
  appState.activeProjectId = projId;
  showAvanceValidationNotice('v1', null);
  showAvanceValidationNotice('v2', null);
  const proj = getCurrentProject();
  if (proj) {
    syncCertSelectorsFromActiveProject();
    if (proj.esUnaSolaVivienda) {
      const secV2 = document.getElementById('section-vivienda2');
      if (secV2) secV2.classList.add('hidden');
      const tabV2 = document.getElementById('tab-vivienda2');
      if (tabV2) {
        tabV2.classList.add('hidden');
        tabV2.classList.remove('active');
      }
      const v2Tbody = document.getElementById('v2TableBody');
      if (v2Tbody) v2Tbody.innerHTML = '';
      const v2PrintTbody = document.getElementById('v2PrintTbody');
      if (v2PrintTbody) v2PrintTbody.innerHTML = '';
      if (uiNavState.certSubTab === 'vivienda2') {
        uiNavState.certSubTab = 'vivienda1';
      }
    }
  }
  renderCertificationCascade();
  loadCurrentDataToForm();
  updateCalculations();
  saveToStorage();
}

function selectStage(stageKey) {
  const proj = getCurrentProject();
  if (!proj) return;
  const sk = normalizeStageKey(stageKey);
  if (!proj.etapas || !proj.etapas[sk]) return;

  showAvanceValidationNotice('v1', null);
  showAvanceValidationNotice('v2', null);

  proj.activeStageKey = sk;
  syncActiveStageMirror(proj);
  syncCertSelectorsFromActiveProject();

  renderCertificationCascade();
  loadCurrentDataToForm();
  updateCalculations();
  saveToStorage();
}

function selectCert(certVal) {
  if (!uiNavState.hasActiveWork) return;
  showAvanceValidationNotice('v1', null);
  showAvanceValidationNotice('v2', null);
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (proj && stage) {
    if (certVal === 'final') {
      if (!isProjectEligibleForCF(proj, stage.stageKey)) {
        alert("El Certificado Final solo se puede emitir una vez que todos los ítems de las viviendas alcancen el 100% de avance acumulado en esta etapa.");
        renderCertSelect();
        return;
      }
      stage.selectedCertNum = 'final';
      if (!stage.fechasCertificados) stage.fechasCertificados = {};
      if (!stage.fechasCertificados['final']) {
        stage.fechasCertificados['final'] = new Date().toISOString().split('T')[0];
      }
    } else {
      const certNum = parseInt(certVal, 10) || 1;
      stage.selectedCertNum = certNum;
      if (!stage.fechasCertificados) stage.fechasCertificados = {};
      if (!stage.fechasCertificados[certNum]) {
        const prevDate = getCertDate(proj, certNum - 1, stage.stageKey);
        stage.fechasCertificados[certNum] = prevDate || new Date().toISOString().split('T')[0];
      }
    }
    syncActiveStageMirror(proj);
    renderCertificationCascade();
    loadCurrentDataToForm();
  }
  updateCalculations();
  saveToStorage();
}

function addNewCert() {
  if (!uiNavState.hasActiveWork) return;
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;
  const currentTotal = getProjectTotalCerts(proj, stage.stageKey);
  const nextCert = currentTotal + 1;
  stage.totalCerts = nextCert;
  stage.selectedCertNum = nextCert;

  if (!stage.fechasCertificados) stage.fechasCertificados = {};
  const prevDate = getCertDate(proj, currentTotal, stage.stageKey);
  stage.fechasCertificados[nextCert] = prevDate || new Date().toISOString().split('T')[0];
  syncActiveStageMirror(proj);

  saveToStorage();
  renderCertificationCascade();
  loadCurrentDataToForm();
  updateCalculations();
  renderHistorialTable();

  alert(`¡Se ha habilitado exitosamente el Acta y Certificado N° ${nextCert} en ${stage.etapa || getStageLabel(stage.stageKey)} para ${stage.contratista || proj.nombreObra}!`);
}

function removeLastCert() {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;
  const currentTotal = getProjectTotalCerts(proj, stage.stageKey);
  if (currentTotal <= 8) {
    alert("No se pueden eliminar las primeras 8 actas base de la etapa.");
    return;
  }

  let hasData = false;
  const checkViv = (viv) => {
    if (viv && viv.items) {
      viv.items.forEach(it => {
        if (it.avances && it.avances[currentTotal] && it.avances[currentTotal] > 0) {
          hasData = true;
        }
      });
    }
  };
  checkViv(stage.vivienda1);
  checkViv(stage.vivienda2);

  if (hasData) {
    if (!confirm(`El Acta N° ${currentTotal} tiene porcentajes de avance cargados. ¿Estás seguro de que deseas eliminarla junto con sus avances?`)) {
      return;
    }
  }

  const cleanViv = (viv) => {
    if (viv && viv.items) {
      viv.items.forEach(it => {
        if (it.avances && it.avances[currentTotal] !== undefined) {
          delete it.avances[currentTotal];
        }
      });
    }
  };
  cleanViv(stage.vivienda1);
  cleanViv(stage.vivienda2);

  if (stage.fechasCertificados && stage.fechasCertificados[currentTotal]) {
    delete stage.fechasCertificados[currentTotal];
  }
  if (stage.controlAcumulado && stage.controlAcumulado[currentTotal]) {
    delete stage.controlAcumulado[currentTotal];
  }
  if (stage.croquisImgs && stage.croquisImgs[currentTotal]) {
    delete stage.croquisImgs[currentTotal];
  }

  stage.totalCerts = currentTotal - 1;
  if (stage.selectedCertNum === 'final') {
    if (!isProjectEligibleForCF(proj, stage.stageKey)) {
      stage.selectedCertNum = currentTotal - 1;
      if (stage.controlAcumulado && stage.controlAcumulado['final']) {
        delete stage.controlAcumulado['final'];
      }
    }
  } else if (stage.selectedCertNum >= currentTotal) {
    stage.selectedCertNum = currentTotal - 1;
  }

  syncActiveStageMirror(proj);
  saveToStorage();
  renderProjectSelect();
  loadCurrentDataToForm();
  updateCalculations();
  renderHistorialTable();
}

// LOAD DATA TO FORM
function loadCurrentDataToForm() {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  const activeCert = stage.selectedCertNum || 1;
  const currentCertDate = getCertDate(proj, activeCert, stage.stageKey);
  const isSingle = !!proj.esUnaSolaVivienda;
  const stageLabel = stage.etapa || getStageLabel(stage.stageKey);

  setText('datosSubtitle', `${proj.nombreObra || 'PLAN MUVI'} · ${proj.anioTanda ? 'Tanda ' + proj.anioTanda : 'Sin año asignado'} · Editando ${stageLabel}`);
  setText('label-montoTotalEtapa', `Monto Total ${stageLabel} ($)`);
  setText('label-calcMontoTotalEtapa', `Monto Total ${stageLabel}:`);
  setText('label-calcMontoPorVivienda', `Monto Por Vivienda ${stageLabel}:`);

  const badgeAnio = document.getElementById('badgeAnioTandaStatus');
  if (badgeAnio) {
    if (proj.anioTanda) {
      badgeAnio.innerText = `Tanda ${proj.anioTanda}`;
      badgeAnio.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800';
    } else {
      badgeAnio.innerText = 'Sin año asignado';
      badgeAnio.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800';
    }
  }

  // Pending budget banner
  const pendingBanner = document.getElementById('pendingBudgetBanner');
  const btnApplyCfg = document.getElementById('btnApplyConfiguredBudget');
  if (pendingBanner) {
    if (stage.presupuestoPendiente) {
      pendingBanner.classList.remove('hidden');
      const cfg = proj.anioTanda ? getConfiguredBudget(proj.anioTanda, stage.stageKey) : null;
      if (btnApplyCfg) {
        if (cfg) {
          btnApplyCfg.classList.remove('hidden');
          btnApplyCfg.innerText = `Aplicar monto ${proj.anioTanda} (${formatCurrency(cfg.montoPorVivienda)}/viv)`;
        } else {
          btnApplyCfg.classList.add('hidden');
        }
      }
    } else {
      pendingBanner.classList.add('hidden');
    }
  }

  setValue('input-municipalidad', proj.municipalidad || DEFAULT_ONCATIVO_CONFIG.municipalidad);
  setValue('input-secretaria', proj.secretaria || DEFAULT_ONCATIVO_CONFIG.secretaria);
  setValue('input-nombreObra', proj.nombreObra || DEFAULT_ONCATIVO_CONFIG.nombreObra);
  setValue('input-anioTanda', proj.anioTanda !== null && proj.anioTanda !== undefined ? proj.anioTanda : '');
  setValue('input-contratista', stage.contratista || '');
  setValue('input-etapa', stageLabel);
  setValue('input-fecha', currentCertDate);

  if (stage.presupuestoPendiente) {
    setValue('input-montoTotalEtapa', '');
    setValue('input-montoPorVivienda', '');
  } else {
    const montoViv = getEffectiveMontoPorVivienda(stage);
    const totalEtapa = getEffectiveMontoTotalEtapa(stage, isSingle);
    setValue('input-montoTotalEtapa', totalEtapa);
    setValue('input-montoPorVivienda', montoViv);
  }

  setValue('input-montoPorM2', stage.montoPorM2 || (STAGE_TEMPLATES[stage.stageKey] ? STAGE_TEMPLATES[stage.stageKey].defaultMontoPorM2 : DEFAULT_ONCATIVO_CONFIG.montoPorM2));
  setValue('input-unidadesTotalesM2', stage.unidadesTotalesM2 || (isSingle ? 49 : 96));
  setValue('input-fondoReparoPct', stage.fondoReparoPct ?? DEFAULT_ONCATIVO_CONFIG.fondoReparoPct);

  // Shared viviendasMeta fields + stage vivienda names
  const m1 = proj.viviendasMeta && proj.viviendasMeta.v1 ? proj.viviendasMeta.v1 : parseLocationMeta(stage.vivienda1.nombre);
  setValue('input-v1Numero', m1.numero || '');
  setValue('input-v1Manzana', m1.manzana || '');
  setValue('input-v1Lote', m1.lote || '');
  setValue('input-v1Nombre', stage.vivienda1.nombre);

  if (!isSingle) {
    const m2 = proj.viviendasMeta && proj.viviendasMeta.v2 ? proj.viviendasMeta.v2 : parseLocationMeta(stage.vivienda2.nombre);
    setValue('input-v2Numero', m2.numero || '');
    setValue('input-v2Manzana', m2.manzana || '');
    setValue('input-v2Lote', m2.lote || '');
    setValue('input-v2Nombre', stage.vivienda2.nombre);
  } else {
    setValue('input-v2Numero', '');
    setValue('input-v2Manzana', '');
    setValue('input-v2Lote', '');
    setValue('input-v2Nombre', 'VIVIENDA 2 (N/A)');
  }

  setText('tabLabelViv1', extractShortName(stage.vivienda1.nombre));
  setText('tabLabelViv2', extractShortName(stage.vivienda2.nombre));
  setText('v1SectionTitle', `${stage.vivienda1.nombre} · ${stageLabel}`);
  setText('v2SectionTitle', `${stage.vivienda2.nombre} · ${stageLabel}`);

  const scopeText = document.getElementById('croquisStageScopeText');
  if (scopeText) {
    scopeText.innerText = `Opcional: sobrescribe el croquis general para ${stageLabel} — Acta N° ${activeCert === 'final' ? 'FINAL' : activeCert}, conservando los croquis históricos de cada acta.`;
  }

  updateCroquisPreviewInSettings();
  renderMontosAnioEtapaConfig();

  const totalCerts = getProjectTotalCerts(proj, stage.stageKey);
  const badge = document.getElementById('badgeTotalCerts');
  if (badge) badge.innerText = activeCert === 'final' ? 'Cert. Final' : `${totalCerts} actas`;
  const settingsCount = document.getElementById('settingsTotalCertsCount');
  if (settingsCount) settingsCount.innerText = `${totalCerts} Actas Habilitadas`;

  updateEtapa2To3TransitionBanner();
}

function updateEtapa2To3TransitionBanner() {
  const banner = document.getElementById('etapa2CompleteBanner');
  if (!banner) return;

  const isCertSection = (uiNavState.mainSection || 'inicio') === 'certificacion';
  if (!isCertSection || !uiNavState.hasActiveWork) {
    banner.classList.add('hidden');
    return;
  }

  const proj = getCurrentProject();
  if (!proj) {
    banner.classList.add('hidden');
    return;
  }
  sanitizeProjectData(proj);

  const activeStageKey = normalizeStageKey(uiNavState.certStage || proj.activeStageKey || 'etapa3');
  if (activeStageKey !== 'etapa2' || !(proj.etapas && proj.etapas.etapa2)) {
    banner.classList.add('hidden');
    return;
  }

  const e2Complete = isProjectEligibleForCF(proj, 'etapa2');
  if (!e2Complete) {
    banner.classList.add('hidden');
    return;
  }

  const hasE3 = !!(proj.etapas && proj.etapas.etapa3);
  const titleEl = document.getElementById('etapa2CompleteTitle');
  const subEl = document.getElementById('etapa2CompleteSubtitle');
  const iconEl = document.getElementById('etapa2CompleteIcon');
  const btnPrep = document.getElementById('btnPrepareStage3');
  const btnOpen = document.getElementById('btnOpenExistingStage3');

  banner.classList.remove('hidden');
  if (hasE3) {
    const e3Cont = (proj.etapas.etapa3.contratista || '').trim() || 'Sin albañil asignado';
    banner.className = 'rounded-xl shadow-sm border p-3.5 sm:px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print bg-sky-50 border-sky-300';
    if (iconEl) iconEl.className = 'w-9 h-9 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-sm';
    if (titleEl) {
      titleEl.className = 'font-heading font-bold text-sky-950 text-sm';
      titleEl.innerText = 'Etapa 2 completa (100%) — Etapa 3 ya está creada en esta ficha';
    }
    if (subEl) {
      subEl.className = 'text-xs text-sky-900/85';
      subEl.innerText = `Etapa 3 ya se encuentra configurada (Albañil: ${e3Cont}). Abrila directamente sin duplicar la etapa.`;
    }
    if (btnPrep) btnPrep.classList.add('hidden');
    if (btnOpen) btnOpen.classList.remove('hidden');
  } else {
    banner.className = 'rounded-xl shadow-sm border p-3.5 sm:px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print bg-emerald-50 border-emerald-300';
    if (iconEl) iconEl.className = 'w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm';
    if (titleEl) {
      titleEl.className = 'font-heading font-bold text-emerald-950 text-sm';
      titleEl.innerText = 'Etapa 2 completa (100%) — Lista para pasar a Etapa 3';
    }
    if (subEl) {
      subEl.className = 'text-xs text-emerald-900/85';
      subEl.innerText = 'Reutilizá año, viviendas, manzana, lotes y croquis general en esta misma ficha con sus 13 rubros en 0% desde el Acta N.º 1.';
    }
    if (btnPrep) btnPrep.classList.remove('hidden');
    if (btnOpen) btnOpen.classList.add('hidden');
  }
}

function openExistingStageForProject(projId, stageKey) {
  const proj = (appState.projects || []).find(p => p.id === projId);
  if (!proj) return;
  sanitizeProjectData(proj);
  const sk = normalizeStageKey(stageKey);
  if (!proj.etapas || !proj.etapas[sk]) return;

  appState.activeProjectId = proj.id;
  proj.activeStageKey = sk;
  syncActiveStageMirror(proj);
  uiNavState.selectionCleared = false;
  syncCertSelectorsFromActiveProject();
  saveToStorage();
  switchMainSection('certificacion', 'vivienda1');
}

function openExistingStage3ForCurrentProject() {
  const proj = getCurrentProject();
  if (!proj) return;
  openExistingStageForProject(proj.id, 'etapa3');
}

function syncViviendaMetaFromFields(vivKey) {
  const proj = getCurrentProject();
  if (!proj) return;
  if (!proj.viviendasMeta) proj.viviendasMeta = {};
  const isV1 = vivKey === 'v1';
  const num = (document.getElementById(isV1 ? 'input-v1Numero' : 'input-v2Numero') || {}).value || '';
  const mz = (document.getElementById(isV1 ? 'input-v1Manzana' : 'input-v2Manzana') || {}).value || '';
  const lote = (document.getElementById(isV1 ? 'input-v1Lote' : 'input-v2Lote') || {}).value || '';

  const meta = {
    numero: num.trim(),
    manzana: mz.trim(),
    lote: lote.trim(),
    nombre: ''
  };
  meta.nombre = formatViviendaNombreFromMeta(meta, isV1 ? 'VIVIENDA: 1' : 'VIVIENDA: 2');
  proj.viviendasMeta[vivKey] = meta;

  // Propagate shared identification across all configured stages of this ficha
  ['etapa2', 'etapa3'].forEach(sk => {
    if (proj.etapas && proj.etapas[sk]) {
      const targetViv = isV1 ? proj.etapas[sk].vivienda1 : proj.etapas[sk].vivienda2;
      if (targetViv) targetViv.nombre = meta.nombre;
    }
  });

  setValue(isV1 ? 'input-v1Nombre' : 'input-v2Nombre', meta.nombre);
  syncActiveStageMirror(proj);
  renderProjectSelect();
  updateCalculations();
  saveToStorage();
}

function updateBudgetFromTotalEtapa() {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  const raw = document.getElementById('input-montoTotalEtapa').value;
  if (raw === '' || raw === null) {
    stage.presupuestoPendiente = true;
    stage.montoTotalEtapa = null;
    stage.montoPorVivienda = null;
    stage.esExcepcionMonto = false;
    setValue('input-montoPorVivienda', '');
    syncActiveStageMirror(proj);
    loadCurrentDataToForm();
    updateCalculations();
    saveToStorage();
    return;
  }

  const totalVal = parseFloat(raw);
  if (isNaN(totalVal) || totalVal <= 0) return;

  stage.presupuestoPendiente = false;
  stage.montoTotalEtapa = totalVal;
  const isSingle = !!proj.esUnaSolaVivienda;
  stage.montoPorVivienda = isSingle ? totalVal : (totalVal / 2);
  stage.esExcepcionMonto = true;

  setValue('input-montoPorVivienda', stage.montoPorVivienda);
  syncActiveStageMirror(proj);
  loadCurrentDataToForm();
  updateCalculations();
  saveToStorage();
}

function updateBudgetFromMontoVivienda() {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  const raw = document.getElementById('input-montoPorVivienda').value;
  if (raw === '' || raw === null) {
    stage.presupuestoPendiente = true;
    stage.montoTotalEtapa = null;
    stage.montoPorVivienda = null;
    stage.esExcepcionMonto = false;
    setValue('input-montoTotalEtapa', '');
    syncActiveStageMirror(proj);
    loadCurrentDataToForm();
    updateCalculations();
    saveToStorage();
    return;
  }

  const vivVal = parseFloat(raw);
  if (isNaN(vivVal) || vivVal <= 0) return;

  stage.presupuestoPendiente = false;
  stage.montoPorVivienda = vivVal;
  const isSingle = !!proj.esUnaSolaVivienda;
  stage.montoTotalEtapa = isSingle ? vivVal : (vivVal * 2);
  stage.esExcepcionMonto = true;

  setValue('input-montoTotalEtapa', stage.montoTotalEtapa);
  syncActiveStageMirror(proj);
  loadCurrentDataToForm();
  updateCalculations();
  saveToStorage();
}

function applyConfiguredBudgetToCurrentStage() {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage || !proj.anioTanda) return;
  const cfg = getConfiguredBudget(proj.anioTanda, stage.stageKey);
  if (!cfg) {
    alert(`No hay un monto configurado aún para ${proj.anioTanda} — ${stage.etapa}.`);
    return;
  }
  const isSingle = !!proj.esUnaSolaVivienda;
  stage.presupuestoPendiente = false;
  stage.esExcepcionMonto = false;
  stage.montoPorVivienda = cfg.montoPorVivienda;
  stage.montoTotalEtapa = isSingle ? cfg.montoPorVivienda : (cfg.montoPorVivienda * 2);
  if (cfg.montoPorM2) stage.montoPorM2 = cfg.montoPorM2;
  if (cfg.fondoReparoPct !== undefined) stage.fondoReparoPct = cfg.fondoReparoPct;

  syncActiveStageMirror(proj);
  loadCurrentDataToForm();
  updateCalculations();
  saveToStorage();
}

function updateProjectData() {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  const activeCert = stage.selectedCertNum || 1;
  if (!stage.fechasCertificados) stage.fechasCertificados = {};

  const inputFechaVal = document.getElementById('input-fecha').value;
  stage.fechasCertificados[activeCert] = inputFechaVal;
  stage.fecha = inputFechaVal;

  proj.municipalidad = document.getElementById('input-municipalidad').value || DEFAULT_ONCATIVO_CONFIG.municipalidad;
  proj.secretaria = document.getElementById('input-secretaria').value || DEFAULT_ONCATIVO_CONFIG.secretaria;
  proj.nombreObra = document.getElementById('input-nombreObra').value || DEFAULT_ONCATIVO_CONFIG.nombreObra;

  const anioRaw = (document.getElementById('input-anioTanda') || {}).value;
  if (anioRaw !== undefined) {
    const parsedYr = parseInt(anioRaw, 10);
    proj.anioTanda = (!isNaN(parsedYr) && parsedYr >= 2000 && parsedYr <= 2100) ? parsedYr : null;
  }

  stage.contratista = document.getElementById('input-contratista').value;
  stage.etapa = document.getElementById('input-etapa').value || getStageLabel(stage.stageKey);

  const tpl = STAGE_TEMPLATES[stage.stageKey] || STAGE_TEMPLATES.etapa3;
  const isSingle = !!proj.esUnaSolaVivienda;
  const m2 = parseFloat(document.getElementById('input-unidadesTotalesM2').value) || (isSingle ? tpl.defaultUnidadesRifa : tpl.defaultUnidadesDupla);
  const montoM2 = parseFloat(document.getElementById('input-montoPorM2').value) || tpl.defaultMontoPorM2;
  stage.montoPorM2 = montoM2;
  stage.unidadesTotalesM2 = m2;

  const rawTotal = document.getElementById('input-montoTotalEtapa').value;
  const rawViv = document.getElementById('input-montoPorVivienda').value;
  const inputTotal = parseFloat(rawTotal);
  const inputViv = parseFloat(rawViv);

  if (rawTotal === '' && rawViv === '') {
    stage.presupuestoPendiente = true;
    stage.montoPorVivienda = null;
    stage.montoTotalEtapa = null;
  } else if (!isNaN(inputViv) && inputViv > 0) {
    stage.presupuestoPendiente = false;
    stage.montoPorVivienda = inputViv;
    stage.montoTotalEtapa = isSingle ? inputViv : (inputViv * 2);
  } else if (!isNaN(inputTotal) && inputTotal > 0) {
    stage.presupuestoPendiente = false;
    stage.montoTotalEtapa = inputTotal;
    stage.montoPorVivienda = isSingle ? inputTotal : (inputTotal / 2);
  }

  const parsedFR = parseFloat(document.getElementById('input-fondoReparoPct').value);
  stage.fondoReparoPct = isNaN(parsedFR) ? DEFAULT_ONCATIVO_CONFIG.fondoReparoPct : Math.max(0, parsedFR);

  const v1Name = document.getElementById('input-v1Nombre').value;
  const v2Name = document.getElementById('input-v2Nombre').value;
  stage.vivienda1.nombre = v1Name;
  if (!isSingle && stage.vivienda2) stage.vivienda2.nombre = v2Name;

  // Keep viviendasMeta aligned with edited names and propagate across stages
  if (!proj.viviendasMeta) proj.viviendasMeta = {};
  proj.viviendasMeta.v1 = parseLocationMeta(v1Name, proj.viviendasMeta.v1 ? proj.viviendasMeta.v1.numero : '');
  if (!isSingle) {
    proj.viviendasMeta.v2 = parseLocationMeta(v2Name, proj.viviendasMeta.v2 ? proj.viviendasMeta.v2.numero : '');
  }
  ['etapa2', 'etapa3'].forEach(sk => {
    if (proj.etapas && proj.etapas[sk]) {
      if (proj.etapas[sk].vivienda1) proj.etapas[sk].vivienda1.nombre = v1Name;
      if (!isSingle && proj.etapas[sk].vivienda2) proj.etapas[sk].vivienda2.nombre = v2Name;
    }
  });

  syncActiveStageMirror(proj);
  syncCertSelectorsFromActiveProject();

  setText('tabLabelViv1', extractShortName(stage.vivienda1.nombre));
  setText('tabLabelViv2', extractShortName(stage.vivienda2.nombre));
  setText('v1SectionTitle', `${stage.vivienda1.nombre} · ${stage.etapa}`);
  setText('v2SectionTitle', `${stage.vivienda2.nombre} · ${stage.etapa}`);

  renderCertificationCascade();
  updateCalculations();
  saveToStorage();
}

function setValue(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val ?? '';
}

function setText(id, txt) {
  const el = document.getElementById(id);
  if (el) el.innerText = txt;
}

function renderInstitutionalLogos() {
  const logoSrc = (typeof ONCATIVO_LOGO_BASE64 !== 'undefined' && ONCATIVO_LOGO_BASE64) 
    ? ONCATIVO_LOGO_BASE64 
    : 'logo_oncativo.png';
  document.querySelectorAll('.logo-oncativo-img').forEach(img => {
    img.src = logoSrc;
  });

  const faviconSrc = (typeof ONCATIVO_FAVICON_BASE64 !== 'undefined' && ONCATIVO_FAVICON_BASE64)
    ? ONCATIVO_FAVICON_BASE64
    : 'favicon.png';

  document.querySelectorAll("link[rel*='icon']").forEach(link => {
    link.href = faviconSrc;
  });
}

function extractShortName(full) {
  if (!full) return 'Vivienda';
  const match = full.match(/VIVIENDA:\s*(\d+)/i) || full.match(/Vivienda\s*(\d+)/i);
  if (match) return 'Vivienda ' + match[1];
  return full.split('(')[0].trim();
}

function extractLoteNumber(fullStr) {
  if (!fullStr) return '';
  const m = fullStr.match(/Lote\s*(\d+)/i) || fullStr.match(/VIVIENDA:\s*(\d+)/i);
  return m ? m[1] : '';
}

// CROQUIS INTELLIGENT LOOKUP & PERSISTENT VAULT
function saveCroquisToPermanentCache(projId, contratista, certNum, imgData) {
  if (!imgData || typeof imgData !== 'string' || imgData.length < 50) return;
  try {
    let vault = {};
    const raw = localStorage.getItem(CROQUIS_VAULT_KEY);
    if (raw) {
      try { vault = JSON.parse(raw) || {}; } catch (_) { vault = {}; }
    }
    const keyId = projId || '';
    const keyName = contratista ? contratista.toUpperCase().trim() : '';
    
    [keyId, keyName].filter(Boolean).forEach(k => {
      if (!vault[k]) vault[k] = { defaultImg: imgData, certs: {} };
      vault[k].defaultImg = imgData;
      if (!vault[k].certs) vault[k].certs = {};
      if (certNum) vault[k].certs[certNum] = imgData;
    });

    localStorage.setItem(CROQUIS_VAULT_KEY, JSON.stringify(vault));
  } catch (_) {}
}

function getProjectCroquisImg(proj, certNum, stageKeyOpt) {
  if (!proj) return null;
  const { stage } = resolveStageContext(proj, stageKeyOpt);
  const num = certNum || (stage ? stage.selectedCertNum : proj.selectedCertNum) || 1;

  // 1. Direct match for this specific certificate / historical acta
  if (stage && stage.croquisImgs && stage.croquisImgs[num] && typeof stage.croquisImgs[num] === 'string' && stage.croquisImgs[num].length > 50) {
    return stage.croquisImgs[num];
  }

  // 2. Stage-specific default croquisImg
  if (stage && stage.croquisImg && typeof stage.croquisImg === 'string' && stage.croquisImg.length > 50) {
    return stage.croquisImg;
  }

  // 3. Ficha-level General Croquis (shared across Etapa 2 & Etapa 3)
  if (proj.croquisGeneralImg && typeof proj.croquisGeneralImg === 'string' && proj.croquisGeneralImg.length > 50) {
    return proj.croquisGeneralImg;
  }

  // 4. Fallback to any uploaded cert croquis in this stage (descending order)
  if (stage && stage.croquisImgs && typeof stage.croquisImgs === 'object') {
    const keys = Object.keys(stage.croquisImgs)
      .map(k => parseInt(k, 10))
      .filter(n => !isNaN(n))
      .sort((a, b) => b - a);
    for (const k of keys) {
      if (stage.croquisImgs[k] && typeof stage.croquisImgs[k] === 'string' && stage.croquisImgs[k].length > 50) {
        return stage.croquisImgs[k];
      }
    }
    if (stage.croquisImgs['final'] && typeof stage.croquisImgs['final'] === 'string' && stage.croquisImgs['final'].length > 50) {
      return stage.croquisImgs['final'];
    }
  }

  // 5. Fallback to another stage's croquis only if no general croquis is set
  if (proj.etapas && typeof proj.etapas === 'object') {
    for (const sk of ['etapa3', 'etapa2']) {
      const other = proj.etapas[sk];
      if (other && other !== stage && other.croquisImg && typeof other.croquisImg === 'string' && other.croquisImg.length > 50) {
        return other.croquisImg;
      }
    }
  }

  // 6. Permanent Vault fallback
  try {
    const vaultRaw = localStorage.getItem(CROQUIS_VAULT_KEY);
    if (vaultRaw) {
      const vault = JSON.parse(vaultRaw);
      const stageVaultKey = stage ? `${proj.id}::${stage.stageKey}` : null;
      const generalVaultKey = `${proj.id}::general`;
      const keyId = proj.id;
      const keyName = (stage && stage.contratista) ? stage.contratista.toUpperCase().trim() : (proj.contratista ? proj.contratista.toUpperCase().trim() : '');
      const cached = (stageVaultKey && vault[stageVaultKey]) || vault[generalVaultKey] || vault[keyId] || (keyName ? vault[keyName] : null);
      if (cached) {
        if (cached.certs && cached.certs[num] && typeof cached.certs[num] === 'string' && cached.certs[num].length > 50) {
          return cached.certs[num];
        }
        if (cached.defaultImg && typeof cached.defaultImg === 'string' && cached.defaultImg.length > 50) {
          return cached.defaultImg;
        }
      }
    }
  } catch (_) {}

  return null;
}

/// RENDER MAP CANVAS & CONVERT TO PNG IMAGE (FOR CERTIFICADO DE OBRA)
function renderCroquisMap(v1Name, v2Name) {
  const container = document.getElementById('certPrintCroquisContainer');
  if (!container) return;

  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  const certNum = stage ? (stage.selectedCertNum || 1) : 1;
  const customImg = getProjectCroquisImg(proj, certNum, stage ? stage.stageKey : null);

  if (customImg) {
    container.innerHTML = `<img src="${customImg}" class="w-full h-full object-contain" />`;
    return;
  }

  // Draw automatic canvas map for Certificado de Obra
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 180;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.strokeRect(5, 5, 290, 170);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CROQUIS DE UBICACIÓN', 150, 22);

  const lote1 = extractLoteNumber(v1Name);
  const lote2 = extractLoteNumber(v2Name);

  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.fillRect(30, 35, 240, 110);
  ctx.strokeRect(30, 35, 240, 110);

  ctx.beginPath();
  ctx.moveTo(150, 35);
  ctx.lineTo(150, 145);
  ctx.stroke();

  ctx.fillStyle = '#0284c7';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`LOTE: ${lote1 || '1'}`, 90, 95);
  if (lote2) {
    ctx.fillText(`LOTE: ${lote2}`, 210, 95);
  }

  const dataUrl = canvas.toDataURL('image/png');
  container.innerHTML = `<img src="${dataUrl}" class="w-full h-full object-contain" />`;
}

// UPLOAD & MANAGE CUSTOM CROQUIS PHOTO
function compressImage(base64Str, maxDim, quality, callback) {
  if (!base64Str || typeof base64Str !== 'string' || !base64Str.startsWith('data:image')) {
    callback(base64Str);
    return;
  }
  const img = new Image();
  img.onload = () => {
    let w = img.width;
    let h = img.height;
    if (w > maxDim || h > maxDim) {
      if (w > h) {
        h = Math.round((h * maxDim) / w);
        w = maxDim;
      } else {
        w = Math.round((w * maxDim) / h);
        h = maxDim;
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const compressed = canvas.toDataURL('image/jpeg', quality);
    callback(compressed);
  };
  img.onerror = () => callback(base64Str);
  img.src = base64Str;
}

function handleCroquisGeneralUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const rawImg = e.target.result;
    compressImage(rawImg, 1200, 0.75, (compressedBase64) => {
      const proj = getCurrentProject();
      if (proj) {
        proj.croquisGeneralImg = compressedBase64;
        saveCroquisToPermanentCache(`${proj.id}::general`, '', null, compressedBase64);
        saveToStorage();
        updateCroquisPreviewInSettings();
        updateCalculations();
      }
    });
  };
  reader.readAsDataURL(file);
}

function removeCroquisGeneralImage() {
  const proj = getCurrentProject();
  if (!proj) return;
  delete proj.croquisGeneralImg;
  const input = document.getElementById('input-croquisGeneralImg');
  if (input) input.value = '';
  saveToStorage();
  updateCroquisPreviewInSettings();
  updateCalculations();
}

function handleCroquisImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const rawImg = e.target.result;
    compressImage(rawImg, 1200, 0.75, (compressedBase64) => {
      const proj = getCurrentProject();
      const stage = getActiveStage(proj);
      if (proj && stage) {
        const certNum = stage.selectedCertNum || 1;
        if (!stage.croquisImgs) stage.croquisImgs = {};
        stage.croquisImgs[certNum] = compressedBase64;
        stage.croquisImg = compressedBase64;
        syncActiveStageMirror(proj);
        saveCroquisToPermanentCache(`${proj.id}::${stage.stageKey}`, stage.contratista, certNum, compressedBase64);
        saveToStorage();
        updateCroquisPreviewInSettings();
        updateCalculations();
      }
    });
  };
  reader.readAsDataURL(file);
}

function removeCroquisImage() {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (proj && stage) {
    const certNum = stage.selectedCertNum || 1;
    if (stage.croquisImgs && stage.croquisImgs[certNum]) {
      delete stage.croquisImgs[certNum];
    }
    delete stage.croquisImg;
    syncActiveStageMirror(proj);
    const input = document.getElementById('input-croquisImg');
    if (input) input.value = '';
    saveToStorage();
    updateCroquisPreviewInSettings();
    updateCalculations();
  }
}

function updateCroquisPreviewInSettings() {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);

  // 1. General Croquis preview
  const genBox = document.getElementById('croquisGeneralPreviewBox');
  const btnRemoveGen = document.getElementById('btnRemoveCroquisGeneral');
  if (genBox) {
    if (proj && proj.croquisGeneralImg && proj.croquisGeneralImg.length > 50) {
      genBox.innerHTML = `<img src="${proj.croquisGeneralImg}" class="w-full h-full object-contain p-1" />`;
      if (btnRemoveGen) btnRemoveGen.classList.remove('hidden');
    } else {
      genBox.innerHTML = `<span class="text-[11px] text-slate-400 font-semibold italic text-center p-2">Sin croquis general</span>`;
      if (btnRemoveGen) btnRemoveGen.classList.add('hidden');
    }
  }

  // 2. Stage / Acta specific Croquis preview
  const previewBox = document.getElementById('croquisPreviewBox');
  const btnRemove = document.getElementById('btnRemoveCroquis');
  if (!previewBox) return;

  const certNum = stage ? (stage.selectedCertNum || 1) : 1;
  const hasStageSpecific = stage && (
    (stage.croquisImgs && stage.croquisImgs[certNum] && stage.croquisImgs[certNum].length > 50) ||
    (stage.croquisImg && stage.croquisImg.length > 50)
  );
  const croquisData = getProjectCroquisImg(proj, certNum, stage ? stage.stageKey : null);

  if (croquisData) {
    previewBox.innerHTML = `<img src="${croquisData}" class="w-full h-full object-contain p-1" />`;
    if (btnRemove) {
      if (hasStageSpecific) btnRemove.classList.remove('hidden');
      else btnRemove.classList.add('hidden');
    }
  } else {
    previewBox.innerHTML = `<span class="text-[11px] text-slate-400 font-semibold italic text-center p-2">Usa Croquis General / Auto</span>`;
    if (btnRemove) btnRemove.classList.add('hidden');
  }
}

function recoverCroquisFromOlderStorage(verbose = false) {
  let recoveredCount = 0;
  if (!appState || !appState.projects) return 0;

  try {
    // 1. Vault recovery
    const vaultRaw = localStorage.getItem(CROQUIS_VAULT_KEY);
    if (vaultRaw) {
      try {
        const vault = JSON.parse(vaultRaw);
        appState.projects.forEach(p => {
          const genCached = vault[`${p.id}::general`];
          if (genCached && genCached.defaultImg && !p.croquisGeneralImg) {
            p.croquisGeneralImg = genCached.defaultImg;
            recoveredCount++;
          }
          getConfiguredStageKeys(p).forEach(sk => {
            const st = p.etapas[sk];
            const cached = vault[`${p.id}::${sk}`] || vault[p.id] || (st.contratista ? vault[st.contratista.toUpperCase().trim()] : null);
            if (cached) {
              if (!st.croquisImgs) st.croquisImgs = {};
              if (cached.defaultImg && !st.croquisImg && !p.croquisGeneralImg) {
                st.croquisImg = cached.defaultImg;
                recoveredCount++;
              }
              if (cached.certs) {
                Object.keys(cached.certs).forEach(cK => {
                  if (cached.certs[cK] && !st.croquisImgs[cK]) {
                    st.croquisImgs[cK] = cached.certs[cK];
                    recoveredCount++;
                  }
                });
              }
            }
          });
          syncActiveStageMirror(p);
        });
      } catch (_) {}
    }

    // 2. Scan older localStorage keys
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;

      if (key.includes('certifobra') || key.includes('muvi') || key.includes('croquis') || key.includes('certHistorial')) {
        const raw = localStorage.getItem(key);
        if (!raw) continue;

        try {
          const parsed = JSON.parse(raw);
          let projectList = [];
          if (parsed && Array.isArray(parsed.projects)) projectList = parsed.projects;
          else if (Array.isArray(parsed)) projectList = parsed;
          else if (parsed && typeof parsed === 'object' && parsed.id) projectList = [parsed];

          projectList.forEach(oldP => {
            if (!oldP) return;
            const oldCroquisImg = oldP.croquisImg;
            const oldCroquisImgs = oldP.croquisImgs || {};
            const hasSingle = typeof oldCroquisImg === 'string' && oldCroquisImg.length > 50;
            const hasMultiple = typeof oldCroquisImgs === 'object' && Object.keys(oldCroquisImgs).some(k => typeof oldCroquisImgs[k] === 'string' && oldCroquisImgs[k].length > 50);

            if (hasSingle || hasMultiple) {
              let targetProj = appState.projects.find(p => p.id === oldP.id);
              if (!targetProj && oldP.contratista) {
                targetProj = appState.projects.find(p => p.contratista && p.contratista.toUpperCase().trim() === oldP.contratista.toUpperCase().trim());
              }
              if (targetProj) {
                const targetStage = targetProj.etapas && (targetProj.etapas.etapa3 || targetProj.etapas.etapa2);
                if (targetStage) {
                  if (!targetStage.croquisImgs) targetStage.croquisImgs = {};
                  let bestImg = hasSingle ? oldCroquisImg : null;
                  if (hasMultiple) {
                    const keys = Object.keys(oldCroquisImgs).map(k => parseInt(k, 10)).filter(n => !isNaN(n)).sort((a, b) => b - a);
                    for (const k of keys) {
                      if (typeof oldCroquisImgs[k] === 'string' && oldCroquisImgs[k].length > 50) {
                        if (!bestImg) bestImg = oldCroquisImgs[k];
                        if (!targetStage.croquisImgs[k]) {
                          targetStage.croquisImgs[k] = oldCroquisImgs[k];
                          recoveredCount++;
                        }
                      }
                    }
                    if (oldCroquisImgs['final'] && !targetStage.croquisImgs['final']) {
                      targetStage.croquisImgs['final'] = oldCroquisImgs['final'];
                      if (!bestImg) bestImg = oldCroquisImgs['final'];
                    }
                  }
                  if (bestImg && !targetStage.croquisImg && !targetProj.croquisGeneralImg) {
                    targetStage.croquisImg = bestImg;
                    recoveredCount++;
                  }
                  syncActiveStageMirror(targetProj);
                }
              }
            }
          });
        } catch (_) {}
      }
    }

    if (recoveredCount > 0) {
      saveToStorage();
      updateCroquisPreviewInSettings();
      updateCalculations();
      if (verbose) {
        alert(`¡Excelente! Se recuperaron ${recoveredCount} croquis/imágenes guardadas de certificados anteriores.`);
      }
    } else if (verbose) {
      alert("No se encontraron croquis base64 adicionales en las versiones anteriores guardadas en este navegador.");
    }
  } catch (e) {
    console.error("Error al recuperar croquis:", e);
    if (verbose) alert("Error al intentar recuperar croquis: " + e.message);
  }

  return recoveredCount;
}

// DYNAMIC FINANCIAL CALCULATOR FOR ANY CERTIFICATE NUMBER (STAGE-AWARE)
function getCertTotals(projOrStage, certNum, stageKeyOpt) {
  const { proj, stage } = resolveStageContext(projOrStage, stageKeyOpt);
  if (!stage) return { bruto: 0, fReparo: 0, liquido: 0, v1Pct: 0, v2Pct: 0, isHistoricalOnly: false };

  if (certNum === 'final') {
    const fReparoAcum = getTotalFondoReparoAcumulado(proj, stage.stageKey);
    const otrosDesc = stage.otrosDescuentos || 0;
    const liquido = Math.max(0, fReparoAcum - otrosDesc);
    return { bruto: 0, fReparo: 0, liquido: liquido, v1Pct: 0, v2Pct: 0, fReparoDevuelto: fReparoAcum };
  }

  const cNum = parseInt(certNum, 10);
  const isSingle = proj ? !!proj.esUnaSolaVivienda : false;
  const montoPorVivienda = getEffectiveMontoPorVivienda(stage);

  let v1Pct = 0;
  if (stage.vivienda1 && stage.vivienda1.items) {
    stage.vivienda1.items.forEach(item => {
      const inc = Number(item.incidencia) || 0;
      const avance = item.avances && item.avances[cNum] !== undefined ? (Number(item.avances[cNum]) || 0) : 0;
      v1Pct += inc * (avance / 100);
    });
  }

  let v2Pct = 0;
  if (!isSingle && stage.vivienda2 && stage.vivienda2.items) {
    stage.vivienda2.items.forEach(item => {
      const inc = Number(item.incidencia) || 0;
      const avance = item.avances && item.avances[cNum] !== undefined ? (Number(item.avances[cNum]) || 0) : 0;
      v2Pct += inc * (avance / 100);
    });
  }

  const brutoV1 = montoPorVivienda * (v1Pct / 100);
  const brutoV2 = isSingle ? 0 : (montoPorVivienda * (v2Pct / 100));
  let bruto = brutoV1 + brutoV2;

  let fReparo = bruto * ((stage.fondoReparoPct ?? 5) / 100);
  let liquido = bruto - fReparo;

  if (bruto === 0 && isHistoricalControlOnlyCert(proj, cNum, stage.stageKey)) {
    const hist = stage.controlAcumulado[cNum];
    liquido = Number(hist.liquido) || 0;
    fReparo = Number(hist.fReparo) || 0;
    bruto = Number(hist.bruto) || (liquido + fReparo);
    return { bruto, fReparo, liquido, v1Pct, v2Pct, isHistoricalOnly: true };
  }

  return { bruto, fReparo, liquido, v1Pct, v2Pct, isHistoricalOnly: false };
}

// MAIN CALCULATIONS ENGINE
function updateCalculations() {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  if (stage.selectedCertNum === 'final' && !isProjectEligibleForCF(proj, stage.stageKey)) {
    stage.selectedCertNum = getProjectTotalCerts(proj, stage.stageKey);
    if (stage.controlAcumulado && stage.controlAcumulado['final']) {
      delete stage.controlAcumulado['final'];
    }
    syncActiveStageMirror(proj);
    renderProjectSelect();
    loadCurrentDataToForm();
  }

  const activeCert = stage.selectedCertNum || 1;
  const isSingle = !!proj.esUnaSolaVivienda;
  const stageLabel = stage.etapa || getStageLabel(stage.stageKey);

  // Dynamic TOTAL ETAPA labels in Actas
  setText('v1TotalEtapaLabel', stageLabel);
  setText('v1PrintTotalEtapaLabel', stageLabel);
  setText('v2TotalEtapaLabel', stageLabel);
  setText('v2PrintTotalEtapaLabel', stageLabel);

  // Toggle Single vs Double Vivienda UI elements
  const viv2TabBtn = document.getElementById('tab-vivienda2');
  const btnExportPdfViv2 = document.getElementById('btnExportPdfViv2');
  const editorV2Row = document.getElementById('editorV2Row');
  const viewV2Row = document.getElementById('viewV2Row');
  const v2SettingsBox = document.getElementById('v2SettingsBox');

  if (isSingle) {
    if (viv2TabBtn) viv2TabBtn.classList.add('hidden');
    if (btnExportPdfViv2) btnExportPdfViv2.classList.add('hidden');
    if (editorV2Row) editorV2Row.classList.add('hidden');
    if (viewV2Row) viewV2Row.classList.add('hidden');
    if (v2SettingsBox) v2SettingsBox.classList.add('hidden');

    const secV2 = document.getElementById('section-vivienda2');
    if (secV2) secV2.classList.add('hidden');
    const v2Tbody = document.getElementById('v2TableBody');
    if (v2Tbody) v2Tbody.innerHTML = '';
    const v2PrintTbody = document.getElementById('v2PrintTbody');
    if (v2PrintTbody) v2PrintTbody.innerHTML = '';

    const activeTab = document.querySelector('.tab-btn.active');
    if (activeTab && activeTab.id === 'tab-vivienda2') {
      switchTab('vivienda1');
    }
  } else {
    if (viv2TabBtn) viv2TabBtn.classList.remove('hidden');
    if (btnExportPdfViv2) btnExportPdfViv2.classList.remove('hidden');
    if (editorV2Row) editorV2Row.classList.remove('hidden');
    if (viewV2Row) viewV2Row.classList.remove('hidden');
    if (v2SettingsBox) v2SettingsBox.classList.remove('hidden');
  }

  // Render Croquis Map & Institutional Logos
  renderCroquisMap(stage.vivienda1 ? stage.vivienda1.nombre : '', stage.vivienda2 ? stage.vivienda2.nombre : '');
  renderInstitutionalLogos();

  // Budget Calculations (respect pending budget)
  const isBudgetPending = !!stage.presupuestoPendiente;
  const montoPorVivienda = getEffectiveMontoPorVivienda(stage);
  const montoTotalEtapa = getEffectiveMontoTotalEtapa(stage, isSingle);
  const frPct = stage.fondoReparoPct ?? 5;

  setText('calcMontoTotalEtapa', isBudgetPending ? 'Pendiente' : formatCurrency(montoTotalEtapa));
  setText('calcMontoPorVivienda', isBudgetPending ? 'Pendiente' : formatCurrency(montoPorVivienda));
  setText('calcFondoReparoDemo', `Configurado al ${frPct}%`);

  const totalCerts = getProjectTotalCerts(proj, stage.stageKey);
  updateTableHeadersAndFooters(totalCerts);

  // Render Matrices & Get Totals
  const v1Results = stage.vivienda1 ? renderMatrixTable('v1TableBody', stage.vivienda1.items, activeCert, 'v1') : { totalIncidencia: 0, totalAvanceActual: 0, totalAcumAnterior: 0, totalAvanceTotal: 0 };
  const v2Results = (!isSingle && stage.vivienda2) ? renderMatrixTable('v2TableBody', stage.vivienda2.items, activeCert, 'v2') : { totalIncidencia: 0, totalAvanceActual: 0, totalAcumAnterior: 0, totalAvanceTotal: 0 };

  setText('v1TotalIncidencia', v1Results.totalIncidencia.toFixed(2) + '%');
  setText('v1TotalAvanceActual', v1Results.totalAvanceActual.toFixed(2) + '%');
  setText('v1TotalAcumAnterior', v1Results.totalAcumAnterior.toFixed(2) + '%');
  setText('v1TotalAvanceTotal', v1Results.totalAvanceTotal.toFixed(2) + '%');
  setText('v1TotalFaltante', Math.max(0, 100 - v1Results.totalAvanceTotal).toFixed(2) + '%');

  if (!isSingle) {
    setText('v2TotalIncidencia', v2Results.totalIncidencia.toFixed(2) + '%');
    setText('v2TotalAvanceActual', v2Results.totalAvanceActual.toFixed(2) + '%');
    setText('v2TotalAcumAnterior', v2Results.totalAcumAnterior.toFixed(2) + '%');
    setText('v2TotalAvanceTotal', v2Results.totalAvanceTotal.toFixed(2) + '%');
    setText('v2TotalFaltante', Math.max(0, 100 - v2Results.totalAvanceTotal).toFixed(2) + '%');
  }

  if (stage.vivienda1) renderPrintActaTable('v1PrintTbody', stage.vivienda1.items, activeCert);
  if (!isSingle && stage.vivienda2) renderPrintActaTable('v2PrintTbody', stage.vivienda2.items, activeCert);

  const certDate = getCertDate(proj, activeCert, stage.stageKey);
  const isCF = (activeCert === 'final');

  // Update Header Info on Print Actas
  setText('v1-print-obra', proj.nombreObra || DEFAULT_ONCATIVO_CONFIG.nombreObra);
  setText('v1-print-contratista', stage.contratista || '-');
  setText('v1-print-vivienda', stage.vivienda1 ? stage.vivienda1.nombre : '');
  setText('v1-print-etapa', stageLabel);
  setText('v1-print-fecha', formatDate(certDate));
  setText('v1-print-acta', isCF ? 'FINAL' : activeCert);
  setText('v1PrintIncidenciaTotal', v1Results.totalIncidencia.toFixed(0) + '%');
  setText('v1PrintAvanceActual', v1Results.totalAvanceActual.toFixed(2) + '%');
  setText('v1PrintAcumAnterior', v1Results.totalAcumAnterior.toFixed(2) + '%');
  setText('v1PrintAvanceTotal', v1Results.totalAvanceTotal.toFixed(2) + '%');
  setText('v1PrintFaltante', Math.max(0, 100 - v1Results.totalAvanceTotal).toFixed(2) + '%');

  const v1AnioWrap = document.getElementById('v1-print-anioWrap');
  if (v1AnioWrap) {
    if (proj.anioTanda) {
      v1AnioWrap.classList.remove('hidden');
      setText('v1-print-anio', String(proj.anioTanda));
    } else {
      v1AnioWrap.classList.add('hidden');
    }
  }

  if (!isSingle && stage.vivienda2) {
    setText('v2-print-obra', proj.nombreObra || DEFAULT_ONCATIVO_CONFIG.nombreObra);
    setText('v2-print-contratista', stage.contratista || '-');
    setText('v2-print-vivienda', stage.vivienda2.nombre);
    setText('v2-print-etapa', stageLabel);
    setText('v2-print-fecha', formatDate(certDate));
    setText('v2-print-acta', isCF ? 'FINAL' : activeCert);
    setText('v2PrintIncidenciaTotal', v2Results.totalIncidencia.toFixed(0) + '%');
    setText('v2PrintAvanceActual', v2Results.totalAvanceActual.toFixed(2) + '%');
    setText('v2PrintAcumAnterior', v2Results.totalAcumAnterior.toFixed(2) + '%');
    setText('v2PrintAvanceTotal', v2Results.totalAvanceTotal.toFixed(2) + '%');
    setText('v2PrintFaltante', Math.max(0, 100 - v2Results.totalAvanceTotal).toFixed(2) + '%');

    const v2AnioWrap = document.getElementById('v2-print-anioWrap');
    if (v2AnioWrap) {
      if (proj.anioTanda) {
        v2AnioWrap.classList.remove('hidden');
        setText('v2-print-anio', String(proj.anioTanda));
      } else {
        v2AnioWrap.classList.add('hidden');
      }
    }
  }

  // Financial Liquidation for current activeCert within active stage
  let montoActualV1 = 0;
  let montoActualV2 = 0;
  let totalMontoActual = 0;
  let fondoReparoMonto = 0;
  let fondoReparoDevuelto = 0;
  const otrosDesc = stage.otrosDescuentos || 0;
  let liquidoAbonar = 0;
  let totalAcumAnteriorNeto = 0;
  let fReparoAnteriorTotal = 0;
  let totalAcumAnteriorBruto = 0;
  let saldoNoCertificado = 0;

  if (isCF) {
    for (let c = 1; c <= totalCerts; c++) {
      const certFinancials = getCertTotals(proj, c, stage.stageKey);
      totalAcumAnteriorNeto += certFinancials.liquido;
      fReparoAnteriorTotal += certFinancials.fReparo;
      totalAcumAnteriorBruto += certFinancials.bruto;
    }

    fondoReparoDevuelto = fReparoAnteriorTotal;
    liquidoAbonar = Math.max(0, fondoReparoDevuelto - otrosDesc);
    saldoNoCertificado = 0;

    if (!stage.controlAcumulado) stage.controlAcumulado = {};
    stage.controlAcumulado['final'] = {
      bruto: 0,
      liquido: liquidoAbonar,
      fReparo: 0,
      fReparoDevuelto: fondoReparoDevuelto
    };
  } else {
    const isHistOnly = isHistoricalControlOnlyCert(proj, activeCert, stage.stageKey);

    if (isHistOnly) {
      const hist = stage.controlAcumulado[activeCert];
      totalMontoActual = Number(hist.bruto) || ((Number(hist.liquido) || 0) + (Number(hist.fReparo) || 0));
      fondoReparoMonto = Number(hist.fReparo) || 0;
      liquidoAbonar = Number(hist.liquido) || Math.max(0, totalMontoActual - fondoReparoMonto - otrosDesc);
    } else {
      montoActualV1 = montoPorVivienda * (v1Results.totalAvanceActual / 100);
      montoActualV2 = isSingle ? 0 : (montoPorVivienda * (v2Results.totalAvanceActual / 100));
      totalMontoActual = montoActualV1 + montoActualV2;

      fondoReparoMonto = totalMontoActual * (frPct / 100);
      liquidoAbonar = totalMontoActual - fondoReparoMonto - otrosDesc;

      if (!stage.controlAcumulado) stage.controlAcumulado = {};
      if (hasMatrixAvancesForCert(proj, activeCert, stage.stageKey) || totalMontoActual > 0 || (stage.controlAcumulado[activeCert] && stage.controlAcumulado[activeCert].fromMatrix)) {
        stage.controlAcumulado[activeCert] = {
          bruto: totalMontoActual,
          liquido: liquidoAbonar,
          fReparo: fondoReparoMonto,
          fromMatrix: true
        };
      }
    }

    for (let c = 1; c < activeCert; c++) {
      const certFinancials = getCertTotals(proj, c, stage.stageKey);
      totalAcumAnteriorNeto += certFinancials.liquido;
      fReparoAnteriorTotal += certFinancials.fReparo;
      totalAcumAnteriorBruto += certFinancials.bruto;
    }

    saldoNoCertificado = isBudgetPending ? 0 : Math.max(0, montoTotalEtapa - (totalAcumAnteriorBruto + totalMontoActual));
  }

  syncActiveStageMirror(proj);

  // Editor View
  const certDisplayNum = isCF ? 'FINAL' : activeCert;
  setText('editorCertNum', `${certDisplayNum} (${stageLabel})`);
  setText('editorCertNumSub', `${certDisplayNum} · ${stageLabel}`);
  setText('editorV1Label', (isSingle ? extractShortName(stage.vivienda1.nombre) : stage.vivienda1.nombre) + ':');
  setText('editorV1Pct', v1Results.totalAvanceActual.toFixed(2) + '%');
  if (!isSingle && stage.vivienda2) {
    setText('editorV2Label', stage.vivienda2.nombre + ':');
    setText('editorV2Pct', v2Results.totalAvanceActual.toFixed(2) + '%');
  }
  setText('editorTotalBruto', formatCurrency(isCF ? fondoReparoDevuelto : totalMontoActual));

  if (isCF) {
    setText('editorLiqBrutoLabel', 'Devolución Fondo de Reparo Acum.:');
    setText('editorLiqBruto', formatCurrency(fondoReparoDevuelto));
    setText('editorLiqFondoReparoLabel', 'Retención nuevo F. Reparo:');
    setText('editorLiqFondoReparo', '$ 0,00');
  } else {
    setText('editorLiqBrutoLabel', 'Importe presente certificado:');
    setText('editorLiqBruto', formatCurrency(totalMontoActual));
    setText('editorLiqFondoReparoLabel', `(-) Fondo de reparo (${frPct}%):`);
    setText('editorLiqFondoReparo', '-' + formatCurrency(fondoReparoMonto));
  }

  setText('editorLiqOtrosDesc', otrosDesc > 0 ? ('-' + formatCurrency(otrosDesc)) : '$ 0,00');
  setText('editorLiqNeto', formatCurrency(liquidoAbonar));
  setText('editorTextLetras', numeroALetras(liquidoAbonar));

  // Official Print Document View
  setText('view-municipalidad', proj.municipalidad || DEFAULT_ONCATIVO_CONFIG.municipalidad);
  setText('view-secretaria', proj.secretaria || DEFAULT_ONCATIVO_CONFIG.secretaria);
  setText('view-fecha', formatDate(certDate));
  setText('view-certNum', certDisplayNum);
  setText('view-etapaHeader', stageLabel);
  const viewAnioWrap = document.getElementById('view-anioTandaWrap');
  if (viewAnioWrap) {
    if (proj.anioTanda) {
      viewAnioWrap.classList.remove('hidden');
      setText('view-anioTandaHeader', String(proj.anioTanda));
    } else {
      viewAnioWrap.classList.add('hidden');
    }
  }
  setText('view-obra', proj.nombreObra || DEFAULT_ONCATIVO_CONFIG.nombreObra);
  setText('view-contratista', stage.contratista || '-');
  setText('view-montoM2', formatCurrency(stage.montoPorM2));
  setText('view-unidadesM2', (stage.unidadesTotalesM2 || (isSingle ? 49 : 96)).toFixed(2));
  setText('view-etapaLabel1', stageLabel);
  setText('view-etapaLabel2', stageLabel);
  setText('view-montoTotalEtapa', isBudgetPending ? 'PENDIENTE' : formatCurrency(montoTotalEtapa));
  setText('view-montoPorVivienda', isBudgetPending ? 'PENDIENTE' : formatCurrency(montoPorVivienda));

  setText('view-certBadgeTitle', isCF ? `CERTIFICADO FINAL (${stageLabel}) - DEVOLUCIÓN DE FONDO DE REPARO` : `CERTIFICADO DE OBRA — ${stageLabel}`);

  if (isSingle) {
    setText('view-v1ItemName', 'Avance de obra ' + extractShortName(stage.vivienda1.nombre));
  } else {
    setText('view-v1ItemName', 'Avance obra ' + extractShortName(stage.vivienda1.nombre));
    if (stage.vivienda2) setText('view-v2ItemName', 'Avance obra ' + extractShortName(stage.vivienda2.nombre));
  }

  setText('view-v1AcumAnt', v1Results.totalAcumAnterior.toFixed(2) + '%');
  setText('view-v1AvanceAct', v1Results.totalAvanceActual.toFixed(2) + '%');
  setText('view-v1AcumTotal', v1Results.totalAvanceTotal.toFixed(2) + '%');
  setText('view-v1MontoAct', formatCurrency(montoActualV1));

  if (!isSingle) {
    setText('view-v2AcumAnt', v2Results.totalAcumAnterior.toFixed(2) + '%');
    setText('view-v2AvanceAct', v2Results.totalAvanceActual.toFixed(2) + '%');
    setText('view-v2AcumTotal', v2Results.totalAvanceTotal.toFixed(2) + '%');
    setText('view-v2MontoAct', formatCurrency(montoActualV2));
  }

  setText('view-totalMontoActual', formatCurrency(totalMontoActual));

  if (isCF) {
    setText('view-liqConcepto1', 'Importe presente certificado (Etapa al 100%)');
    setText('view-liqSubtotal', '$ 0,00');
    setText('view-liqConcepto2', `Devolución Fondo de Reparo acumulado (Certificados 1 a ${totalCerts})`);
    setText('view-liqFondoReparo', '+ ' + formatCurrency(fondoReparoDevuelto));
    const liqFondoEl = document.getElementById('view-liqFondoReparo');
    if (liqFondoEl) {
      liqFondoEl.classList.remove('text-amber-700');
      liqFondoEl.classList.add('text-emerald-700');
    }
    setText('view-liqConcepto4', 'LÍQUIDO TOTAL A ABONAR (DEVOLUCIÓN DE GARANTÍA)');
  } else {
    setText('view-liqConcepto1', 'Importe presente certificado');
    setText('view-liqSubtotal', formatCurrency(totalMontoActual));
    setText('view-liqConcepto2', `Fondo de reparo (${frPct}% de 1 en etapa 2 y 3)`);
    setText('view-liqFondoReparo', '-' + formatCurrency(fondoReparoMonto));
    const liqFondoEl = document.getElementById('view-liqFondoReparo');
    if (liqFondoEl) {
      liqFondoEl.classList.add('text-amber-700');
      liqFondoEl.classList.remove('text-emerald-700');
    }
    setText('view-liqConcepto4', 'Líquido a abonar al contratista (1-2-3)');
  }

  setText('view-liqOtrosDesc', otrosDesc > 0 ? '-' + formatCurrency(otrosDesc) : '$ -');
  setText('view-liqTotalNeto', formatCurrency(liquidoAbonar));
  setText('view-montoEnLetras', 'TOTAL A ABONAR: ' + numeroALetras(liquidoAbonar));

  if (isCF) {
    setText('view-acumAnteriorLabel', `TOTAL ACUM. ANTERIOR (1 A ${totalCerts}):`);
    setText('view-acumAnterior', formatCurrency(totalAcumAnteriorNeto));
    setText('view-acumActualLabel', 'TOTAL DEVOLUCIÓN ACTUAL:');
    setText('view-acumActual', formatCurrency(liquidoAbonar));
    setText('view-fReparoAntLabel', `F. DE REPARO ACUMULADO (1 A ${totalCerts}):`);
    setText('view-fReparoAnterior', '-' + formatCurrency(fReparoAnteriorTotal));
    setText('view-fReparoActLabel', 'F. DE REPARO DEVUELTO:');
    setText('view-fReparoActual', '+' + formatCurrency(fondoReparoDevuelto));
    const fRepActEl = document.getElementById('view-fReparoActual');
    if (fRepActEl) {
      fRepActEl.classList.remove('text-amber-700');
      fRepActEl.classList.add('text-emerald-700');
    }
    setText('view-saldoNoCertificado', '$ 0,00');
  } else {
    setText('view-acumAnteriorLabel', 'TOTAL ACUM. ANTERIOR:');
    setText('view-acumAnterior', formatCurrency(totalAcumAnteriorNeto));
    setText('view-acumActualLabel', 'TOTAL ACTUAL:');
    setText('view-acumActual', formatCurrency(liquidoAbonar));
    setText('view-fReparoAntLabel', 'F. DE REPARO ANTERIOR:');
    setText('view-fReparoAnterior', '-' + formatCurrency(fReparoAnteriorTotal));
    setText('view-fReparoActLabel', 'F. DE REPARO ACTUAL:');
    setText('view-fReparoActual', '-' + formatCurrency(fondoReparoMonto));
    const fRepActEl = document.getElementById('view-fReparoActual');
    if (fRepActEl) {
      fRepActEl.classList.add('text-amber-700');
      fRepActEl.classList.remove('text-emerald-700');
    }
    setText('view-saldoNoCertificado', isBudgetPending ? 'PENDIENTE' : formatCurrency(saldoNoCertificado));
  }
  renderAvanceExcessWarnings(proj);
  renderStageSelect();
  renderCertSelect();
  renderResumenCasasTable();
  renderHistorialTable();
}

// RENDER MATRIX TABLE FOR VIVIENDA (EDITOR)
function renderMatrixTable(tbodyId, items, activeCert, vivKey) {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return { totalIncidencia: 0, totalAvanceActual: 0, totalAcumAnterior: 0, totalAvanceTotal: 0 };

  const proj = getCurrentProject();
  const totalCerts = getProjectTotalCerts(proj);

  tbody.innerHTML = '';

  let sumIncidencia = 0;
  let sumAvanceActualWeighted = 0;
  let sumAcumAnteriorWeighted = 0;
  let sumAvanceTotalWeighted = 0;

  const isCF = (activeCert === 'final');
  items.forEach((item, idx) => {
    const incidencia = item.incidencia || 0;
    sumIncidencia += incidencia;

    let avanceActual = 0;
    let acumAnterior = 0;

    if (isCF) {
      avanceActual = 0;
      if (item.avances) {
        for (let c = 1; c <= totalCerts; c++) {
          acumAnterior += Number(item.avances[c]) || 0;
        }
      }
    } else {
      avanceActual = item.avances && item.avances[activeCert] ? Number(item.avances[activeCert]) || 0 : 0;
      if (item.avances) {
        for (let c = 1; c < activeCert; c++) {
          acumAnterior += Number(item.avances[c]) || 0;
        }
      }
    }

    const avanceTotal = acumAnterior + avanceActual;
    const faltante = Math.max(0, 100 - avanceTotal);

    sumAvanceActualWeighted += (incidencia * (avanceActual / 100));
    sumAcumAnteriorWeighted += (incidencia * (acumAnterior / 100));
    sumAvanceTotalWeighted += (incidencia * (avanceTotal / 100));

    const tr = document.createElement('tr');
    tr.className = "hover:bg-slate-50 border-b border-slate-200";

    let certColsHtml = '';
    for (let c = 1; c <= totalCerts; c++) {
      const isCurrent = c === activeCert;
      const certVal = item.avances && item.avances[c] !== undefined ? item.avances[c] : '';
      certColsHtml += `
        <td class="p-1 border-r text-center min-w-[44px] ${isCurrent ? 'bg-amber-100/60' : ''}">
          <input type="number" step="any" min="0" max="100" value="${certVal}" data-committed="${certVal}"
            onfocus="this.dataset.committed = this.value"
            oninput="recordItemAvanceInput('${vivKey}', ${idx}, ${c}, this.value, this)"
            onchange="updateItemAvance('${vivKey}', ${idx}, ${c}, this.value, this)"
            class="w-10 text-center p-1 border ${isCurrent ? 'border-amber-400 bg-amber-50 font-extrabold' : 'border-slate-300 font-bold'} rounded text-xs font-sans">
        </td>
      `;
    }

    tr.innerHTML = `
      <td class="p-2 text-center font-bold border-r text-slate-600">${item.num}</td>
      <td class="p-2 border-r font-medium text-slate-800">${escapeHtml(item.detalle)}</td>
      <td class="p-2 border-r text-center bg-amber-50 font-bold min-w-[75px]">
        <div class="inline-flex items-center justify-center gap-1">
          <input type="number" step="0.01" min="0" max="100" value="${incidencia}" 
            oninput="recordItemIncidenciaInput('${vivKey}', ${idx}, this.value)"
            onchange="updateItemIncidencia('${vivKey}', ${idx}, parseFloat(this.value))"
            class="w-11 text-center p-1 border border-amber-300 rounded font-bold text-xs bg-white font-sans">
          <span class="font-bold text-slate-700 text-xs">%</span>
        </div>
      </td>
      ${certColsHtml}
      <td class="p-2 text-center border-r font-extrabold bg-sky-50 text-sky-900">${avanceActual.toFixed(2)}%</td>
      <td class="p-2 text-center border-r font-bold text-slate-700">${acumAnterior.toFixed(2)}%</td>
      <td class="p-2 text-center border-r font-extrabold ${avanceTotal > 100 ? 'text-rose-600' : 'text-slate-900'}">${avanceTotal.toFixed(2)}%</td>
      <td class="p-2 text-center font-semibold text-slate-400">${faltante.toFixed(2)}%</td>
    `;

    tbody.appendChild(tr);
  });

  return {
    totalIncidencia: sumIncidencia,
    totalAvanceActual: sumAvanceActualWeighted,
    totalAcumAnterior: sumAcumAnteriorWeighted,
    totalAvanceTotal: sumAvanceTotalWeighted
  };
}

// RENDER PRINTABLE ACTA TABLE (EXACT EXCEL REPLICA)
function renderPrintActaTable(tbodyId, items, activeCert) {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;

  const proj = getCurrentProject();
  const totalCerts = getProjectTotalCerts(proj);

  tbody.innerHTML = '';
  const isCF = (activeCert === 'final');
  items.forEach(item => {
    const incidencia = item.incidencia || 0;
    let avanceActual = 0;
    let acumAnterior = 0;

    if (isCF) {
      avanceActual = 0;
      if (item.avances) {
        for (let c = 1; c <= totalCerts; c++) {
          acumAnterior += Number(item.avances[c]) || 0;
        }
      }
    } else {
      avanceActual = item.avances && item.avances[activeCert] ? Number(item.avances[activeCert]) || 0 : 0;
      if (item.avances) {
        for (let c = 1; c < activeCert; c++) {
          acumAnterior += Number(item.avances[c]) || 0;
        }
      }
    }

    const avanceTotal = acumAnterior + avanceActual;
    const faltante = Math.max(0, 100 - avanceTotal);

    let certColsHtml = '';
    for (let c = 1; c <= totalCerts; c++) {
      const isCurrent = c === activeCert;
      const certVal = item.avances && item.avances[c] !== undefined ? item.avances[c] : '';
      certColsHtml += `
        <td class="p-1 border-r border-slate-300 text-center font-bold ${isCurrent ? 'bg-amber-100 font-extrabold' : ''}">${certVal !== '' ? certVal : ''}</td>
      `;
    }

    const tr = document.createElement('tr');
    tr.className = "border-b border-slate-300";
    tr.innerHTML = `
      <td class="p-1.5 border-r border-slate-300 text-center font-bold text-slate-600">${item.num}</td>
      <td class="p-1.5 border-r border-slate-300 font-medium">${escapeHtml(item.detalle)}</td>
      <td class="p-1.5 border-r border-slate-300 text-center font-bold bg-amber-50">${incidencia.toFixed(2)}%</td>
      ${certColsHtml}
      <td class="p-1.5 border-r border-slate-300 text-center font-extrabold bg-sky-100">${avanceActual.toFixed(2)}%</td>
      <td class="p-1.5 border-r border-slate-300 text-center font-bold">${acumAnterior.toFixed(2)}%</td>
      <td class="p-1.5 border-r border-slate-300 text-center font-extrabold">${avanceTotal.toFixed(2)}%</td>
      <td class="p-1.5 text-center font-semibold text-slate-500">${faltante.toFixed(2)}%</td>
    `;
    tbody.appendChild(tr);
  });
}

function restoreCommittedAvance(item, certNum, committedStr) {
  if (!item.avances || typeof item.avances !== 'object') item.avances = {};
  if (committedStr === '' || committedStr === null || committedStr === undefined) {
    delete item.avances[certNum];
  } else {
    const parsedCommitted = Number(committedStr);
    if (!isNaN(parsedCommitted)) {
      item.avances[certNum] = parsedCommitted;
    } else {
      delete item.avances[certNum];
    }
  }
}

function buildAvanceValidationMessage(item, validation) {
  const label = item && item.detalle ? `"${item.detalle}"` : `el rubro`;
  if (validation.reason === 'negative') {
    return `No se permiten avances negativos (${validation.value}%) en ${label}. Ingresá un valor entre 0% y ${validation.maxAllowed}%. Se conservó el último valor válido.`;
  }
  if (validation.reason === 'exceeds_100') {
    return `El avance ingresado (${validation.value}%) en ${label} supera el 100% acumulado del rubro. Quedan ${validation.maxAllowed}% disponibles (máximo permitido: ${validation.maxAllowed}%). Se conservó el último valor válido.`;
  }
  return `Valor de avance inválido en ${label}. Se conservó el último valor válido.`;
}

function recordItemAvanceInput(vivKey, itemIdx, certNum, valStr, inputEl) {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  const viv = vivKey === 'v1' ? stage.vivienda1 : stage.vivienda2;
  if (!viv || !viv.items || !viv.items[itemIdx]) return;

  const item = viv.items[itemIdx];
  if (!item.avances || typeof item.avances !== 'object') item.avances = {};

  const committedStr = (inputEl && inputEl.dataset && inputEl.dataset.committed !== undefined)
    ? inputEl.dataset.committed
    : (item.avances[certNum] !== undefined ? String(item.avances[certNum]) : '');

  const validation = validateItemAvance(item, certNum, valStr);

  if (!validation.valid) {
    if (debounceSaveTimer) {
      clearTimeout(debounceSaveTimer);
      debounceSaveTimer = null;
    }
    restoreCommittedAvance(item, certNum, committedStr);
    if (inputEl) {
      inputEl.classList.add('border-rose-500', 'bg-rose-50');
    }
    showAvanceValidationNotice(vivKey, buildAvanceValidationMessage(item, validation));
    syncActiveStageMirror(proj);
    renderCertSelect();
    saveToStorage();
    return;
  }

  if (inputEl) {
    inputEl.classList.remove('border-rose-500', 'bg-rose-50');
  }
  showAvanceValidationNotice(vivKey, null);

  const hadCommitted = committedStr !== '' && committedStr !== null && committedStr !== undefined;
  if (validation.isEmpty && !hadCommitted) {
    delete item.avances[certNum];
  } else {
    item.avances[certNum] = validation.value;
    syncControlAcumuladoForCert(proj, certNum, true, stage.stageKey);
  }

  syncActiveStageMirror(proj);
  renderCertSelect();
  triggerDebouncedSave();
}

function recordItemIncidenciaInput(vivKey, itemIdx, valStr) {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  const val = parseFloat(valStr);
  const safeVal = isNaN(val) || val < 0 ? 0 : val;
  if (stage.vivienda1 && stage.vivienda1.items && stage.vivienda1.items[itemIdx]) {
    stage.vivienda1.items[itemIdx].incidencia = safeVal;
  }
  if (stage.vivienda2 && stage.vivienda2.items && stage.vivienda2.items[itemIdx]) {
    stage.vivienda2.items[itemIdx].incidencia = safeVal;
  }

  syncActiveStageMirror(proj);
  triggerDebouncedSave();
}

function updateItemAvance(vivKey, itemIdx, certNum, rawVal, inputEl) {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return false;

  const viv = vivKey === 'v1' ? stage.vivienda1 : stage.vivienda2;
  if (!viv || !viv.items || !viv.items[itemIdx]) return false;

  const item = viv.items[itemIdx];
  if (!item.avances || typeof item.avances !== 'object') item.avances = {};

  const committedStr = (inputEl && inputEl.dataset && inputEl.dataset.committed !== undefined)
    ? inputEl.dataset.committed
    : (item.avances[certNum] !== undefined ? String(item.avances[certNum]) : '');

  const validation = validateItemAvance(item, certNum, rawVal);

  if (!validation.valid) {
    if (debounceSaveTimer) {
      clearTimeout(debounceSaveTimer);
      debounceSaveTimer = null;
    }
    restoreCommittedAvance(item, certNum, committedStr);
    if (inputEl) {
      inputEl.value = committedStr;
      inputEl.classList.remove('border-rose-500', 'bg-rose-50');
    }
    const msg = buildAvanceValidationMessage(item, validation);
    showAvanceValidationNotice(vivKey, msg);
    syncActiveStageMirror(proj);
    updateCalculations();
    saveToStorage();
    alert(msg);
    return false;
  }

  showAvanceValidationNotice(vivKey, null);
  const hadCommitted = committedStr !== '' && committedStr !== null && committedStr !== undefined;
  if (validation.isEmpty && !hadCommitted) {
    delete item.avances[certNum];
  } else {
    item.avances[certNum] = validation.value;
    syncControlAcumuladoForCert(proj, certNum, true, stage.stageKey);
  }

  if (inputEl && inputEl.dataset) {
    inputEl.dataset.committed = item.avances[certNum] !== undefined ? String(item.avances[certNum]) : '';
    inputEl.classList.remove('border-rose-500', 'bg-rose-50');
  }

  syncActiveStageMirror(proj);
  updateCalculations();
  saveToStorage();
  return true;
}

function updateItemIncidencia(vivKey, itemIdx, val) {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  if (isNaN(val) || val < 0) val = 0;

  if (stage.vivienda1 && stage.vivienda1.items && stage.vivienda1.items[itemIdx]) {
    stage.vivienda1.items[itemIdx].incidencia = val;
  }
  if (stage.vivienda2 && stage.vivienda2.items && stage.vivienda2.items[itemIdx]) {
    stage.vivienda2.items[itemIdx].incidencia = val;
  }

  syncActiveStageMirror(proj);
  updateCalculations();
  saveToStorage();
}

function resetItemsIncidencias(vivKey) {
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  const tpl = STAGE_TEMPLATES[stage.stageKey] || STAGE_TEMPLATES.etapa3;
  const standardIncidencias = tpl.items.map(it => it.incidencia);
  if (stage.vivienda1 && Array.isArray(stage.vivienda1.items)) {
    stage.vivienda1.items.forEach((item, idx) => {
      if (standardIncidencias[idx] !== undefined) item.incidencia = standardIncidencias[idx];
    });
  }
  if (stage.vivienda2 && Array.isArray(stage.vivienda2.items)) {
    stage.vivienda2.items.forEach((item, idx) => {
      if (standardIncidencias[idx] !== undefined) item.incidencia = standardIncidencias[idx];
    });
  }

  syncActiveStageMirror(proj);
  updateCalculations();
  saveToStorage();
}

// PRIMARY & SUB-TAB NAVIGATION
function applyNavigationVisibility() {
  const section = uiNavState.mainSection || 'inicio';
  const navMap = {
    inicio: document.getElementById('nav-inicio'),
    certificacion: document.getElementById('nav-certificacion'),
    historial: document.getElementById('nav-historial')
  };

  Object.keys(navMap).forEach(key => {
    const btn = navMap[key];
    if (!btn) return;
    if (key === section) {
      btn.className = 'main-nav-btn text-xs font-bold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap bg-amber-600 text-white shadow';
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.className = 'main-nav-btn text-xs font-bold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap text-slate-300 hover:text-white hover:bg-slate-700/80';
      btn.removeAttribute('aria-current');
    }
  });

  const certBar = document.getElementById('certSelectionBar');
  const emptyBanner = document.getElementById('certEmptyStateBanner');
  const e2Banner = document.getElementById('etapa2CompleteBanner');
  const editorTabs = document.getElementById('editorTabs');

  document.querySelectorAll('.editor-section').forEach(sec => sec.classList.add('hidden'));
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

  if (section === 'inicio') {
    if (certBar) certBar.classList.add('hidden');
    if (emptyBanner) emptyBanner.classList.add('hidden');
    if (e2Banner) e2Banner.classList.add('hidden');
    if (editorTabs) editorTabs.classList.add('hidden');
    const secInicio = document.getElementById('section-resumenCasas');
    if (secInicio) secInicio.classList.remove('hidden');
    return;
  }

  if (section === 'historial') {
    if (certBar) certBar.classList.add('hidden');
    if (emptyBanner) emptyBanner.classList.add('hidden');
    if (e2Banner) e2Banner.classList.add('hidden');
    if (editorTabs) editorTabs.classList.add('hidden');
    const secHist = document.getElementById('section-historial');
    if (secHist) secHist.classList.remove('hidden');
    return;
  }

  // Certificación
  if (certBar) certBar.classList.remove('hidden');

  if (!uiNavState.hasActiveWork) {
    if (emptyBanner) emptyBanner.classList.remove('hidden');
    if (e2Banner) e2Banner.classList.add('hidden');
    if (editorTabs) editorTabs.classList.add('hidden');
    return;
  }

  if (emptyBanner) emptyBanner.classList.add('hidden');
  if (editorTabs) editorTabs.classList.remove('hidden');
  updateEtapa2To3TransitionBanner();

  const proj = getCurrentProject();
  const isSingle = proj ? !!proj.esUnaSolaVivienda : false;
  let subTab = uiNavState.certSubTab || 'vivienda1';
  if (isSingle && subTab === 'vivienda2') {
    subTab = 'vivienda1';
    uiNavState.certSubTab = subTab;
  }
  if (!['vivienda1', 'vivienda2', 'certificado', 'datos'].includes(subTab)) {
    subTab = 'vivienda1';
    uiNavState.certSubTab = subTab;
  }

  const activeTabBtn = document.getElementById(`tab-${subTab}`);
  const activeSec = document.getElementById(`section-${subTab}`);
  if (activeTabBtn) activeTabBtn.classList.add('active');
  if (activeSec) activeSec.classList.remove('hidden');
}

function switchMainSection(section, subTabOpt) {
  if (section === 'resumenCasas') section = 'inicio';
  if (!['inicio', 'certificacion', 'historial'].includes(section)) section = 'inicio';

  uiNavState.mainSection = section;
  if (subTabOpt && ['vivienda1', 'vivienda2', 'certificado', 'datos'].includes(subTabOpt)) {
    uiNavState.certSubTab = subTabOpt;
  }

  if (section === 'inicio') {
    applyNavigationVisibility();
    renderResumenCasasTable();
  } else if (section === 'historial') {
    applyNavigationVisibility();
    renderHistorialTable();
  } else {
    renderCertificationCascade();
    if (uiNavState.hasActiveWork) {
      loadCurrentDataToForm();
      updateCalculations();
    }
  }
}

function switchTab(tabId) {
  if (tabId === 'resumenCasas' || tabId === 'inicio') {
    switchMainSection('inicio');
    return;
  }
  if (tabId === 'historial') {
    switchMainSection('historial');
    return;
  }

  uiNavState.mainSection = 'certificacion';
  const proj = getCurrentProject();
  const isSingle = proj ? !!proj.esUnaSolaVivienda : false;
  if (isSingle && tabId === 'vivienda2') {
    tabId = 'vivienda1';
  }
  uiNavState.certSubTab = tabId;
  applyNavigationVisibility();

  if (uiNavState.hasActiveWork && tabId === 'datos') {
    loadCurrentDataToForm();
  }
}

// HELPER FOR EXACT PDF FILENAMES
function formatEtapaCode(etapaStr) {
  if (!etapaStr) return 'E3';
  const match = String(etapaStr).match(/\d+/);
  return match ? `E${match[0]}` : 'E3';
}

function formatContratistaName(name) {
  if (!name) return 'CONTRATISTA';
  return name.trim().toUpperCase().replace(/[/\\?%*:|"<>]/g, '');
}

function extractHouseNum(viviendaObj, fallbackNum) {
  if (!viviendaObj || !viviendaObj.nombre) return String(fallbackNum);
  const str = viviendaObj.nombre;
  if (/CASA\s*RIFA/i.test(str)) return 'RIFA';
  const match = str.match(/VIVIENDA:\s*(\d+)/i) || str.match(/Vivienda\s*(\d+)/i) || str.match(/(\d+)/);
  if (match && match[1]) {
    return match[1];
  }
  return String(fallbackNum);
}

function getPDFFilename(type, proj, stageOpt) {
  const stage = stageOpt || getActiveStage(proj) || proj;
  const isSingle = !!proj.esUnaSolaVivienda;
  const h1 = extractHouseNum(stage.vivienda1, 1);
  const h2 = extractHouseNum(stage.vivienda2, 2);
  const prefix = isSingle ? h1 : `${h1}_${h2}`;

  const contratista = formatContratistaName(stage.contratista || 'CONTRATISTA');
  const etapa = formatEtapaCode(stage.etapa || stage.stageKey || 'ETAPA 3');
  const anioPart = proj.anioTanda ? `${proj.anioTanda} ` : '';
  const certNum = stage.selectedCertNum || 1;
  const isCF = (certNum === 'final');

  if (type === 'cert') {
    return isCF ? `${prefix} ${contratista} ${anioPart}${etapa} CF.pdf` : `${prefix} ${contratista} ${anioPart}${etapa} C${certNum}.pdf`;
  } else if (type === 'v1') {
    return isCF ? `${prefix} ${contratista} ${anioPart}${etapa} AM_FINAL-C${h1}.pdf` : `${prefix} ${contratista} ${anioPart}${etapa} AM${certNum}-C${h1}.pdf`;
  } else if (type === 'v2') {
    return isCF ? `${prefix} ${contratista} ${anioPart}${etapa} AM_FINAL-C${h2}.pdf` : `${prefix} ${contratista} ${anioPart}${etapa} AM${certNum}-C${h2}.pdf`;
  }

  return isCF ? `${prefix} ${contratista} ${anioPart}${etapa} CF.pdf` : `${prefix} ${contratista} ${anioPart}${etapa} C${certNum}.pdf`;
}

// PDF EXPORT FUNCTIONS (100% RELIABLE & BULLETPROOF)
function exportSingleTabPDF(type) {
  if (!uiNavState.hasActiveWork) {
    alert("No hay una obra activa seleccionada para este año y etapa.");
    return;
  }
  flushPendingInputs();
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  if (stage.selectedCertNum === 'final' && !isProjectEligibleForCF(proj, stage.stageKey)) {
    alert("No se puede emitir el PDF del Certificado Final porque esta etapa no tiene todos los rubros al 100% de avance acumulado.");
    stage.selectedCertNum = getProjectTotalCerts(proj, stage.stageKey);
    if (stage.controlAcumulado && stage.controlAcumulado['final']) {
      delete stage.controlAcumulado['final'];
    }
    syncActiveStageMirror(proj);
    renderProjectSelect();
    loadCurrentDataToForm();
    updateCalculations();
    saveToStorage();
    return;
  }

  if (type === 'v2' && proj.esUnaSolaVivienda) {
    alert("Esta obra cuenta con una sola vivienda.");
    return;
  }

  updateCalculations();
  saveToStorage();

  let elementId = 'printCertificadoArea';
  let orientation = 'portrait';
  let targetWidth = 780;

  if (type === 'v1') {
    elementId = 'printActaViv1Area';
    orientation = 'landscape';
    targetWidth = 1060;
  } else if (type === 'v2') {
    elementId = 'printActaViv2Area';
    orientation = 'landscape';
    targetWidth = 1060;
  }

  const filename = getPDFFilename(type, proj, stage);

  const element = document.getElementById(elementId);
  if (!element) {
    alert("No se encontró el elemento para generar el PDF.");
    return;
  }

  window.scrollTo(0, 0);

  const opt = {
    margin: orientation === 'landscape' ? [4, 4, 4, 4] : [5, 5, 5, 5],
    filename: filename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      logging: false,
      scrollX: 0,
      scrollY: 0,
      onclone: (clonedDoc) => {
        const target = clonedDoc.getElementById(elementId);
        if (target) {
          let parent = target.parentElement;
          while (parent && parent !== clonedDoc.body) {
            if (parent.classList && parent.classList.contains('hidden')) {
              parent.classList.remove('hidden');
              parent.style.display = 'block';
            }
            parent = parent.parentElement;
          }
          target.style.margin = '0';
          target.style.pageBreakBefore = 'avoid';
          target.style.breakBefore = 'avoid';
          target.style.padding = orientation === 'landscape' ? '16px' : '20px';
          target.style.width = targetWidth + 'px';
          target.style.maxWidth = 'none';
          target.style.boxSizing = 'border-box';
          target.style.boxShadow = 'none';
          target.style.border = 'none';

          const gradientBar = target.querySelector('.brand-gradient-bar');
          if (gradientBar) {
            const pad = orientation === 'landscape' ? '16px' : '20px';
            gradientBar.style.marginLeft = '-' + pad;
            gradientBar.style.marginRight = '-' + pad;
            gradientBar.style.marginTop = '-' + pad;
          }

          const overflows = target.querySelectorAll('.overflow-x-auto');
          overflows.forEach(o => {
            o.style.overflow = 'visible';
            o.style.width = '100%';
          });
        }
      }
    },
    jsPDF: { unit: 'mm', format: 'a4', orientation: orientation },
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
  };

  const originalTitle = document.title;
  document.title = filename.replace('.pdf', '');

  if (typeof html2pdf !== 'undefined') {
    html2pdf().set(opt).from(element).save().then(() => {
      document.title = originalTitle;
    }).catch(err => {
      console.error("Error al exportar PDF:", err);
      document.title = originalTitle;
      alert("Se abrirá la ventana de impresión para guardar como PDF.");
      window.print();
    });
  } else {
    document.title = originalTitle;
    window.print();
  }
}

// ==========================================
// AGREGAR AÑO DE TANDA (+ Agregar año)
// ==========================================
function openAddYearModal() {
  const modal = document.getElementById('addYearModal');
  if (!modal) return;
  const errEl = document.getElementById('ay-errorMsg');
  if (errEl) {
    errEl.innerText = '';
    errEl.classList.add('hidden');
  }
  const existingNumeric = getAvailableCertYears()
    .map(y => parseInt(y, 10))
    .filter(y => !isNaN(y));
  const suggested = existingNumeric.length > 0 ? Math.max(2027, Math.max(...existingNumeric) + 1) : 2027;
  setValue('ay-anio', suggested);
  modal.classList.remove('hidden');
  setTimeout(() => {
    const inp = document.getElementById('ay-anio');
    if (inp) {
      inp.focus();
      inp.select();
    }
  }, 40);
}

function closeAddYearModal() {
  const modal = document.getElementById('addYearModal');
  if (modal) modal.classList.add('hidden');
}

function submitAddYearModal(event) {
  if (event) event.preventDefault();
  const input = document.getElementById('ay-anio');
  const errEl = document.getElementById('ay-errorMsg');
  const raw = input ? String(input.value || '').trim() : '';
  const yr = parseInt(raw, 10);

  const showErr = (msg) => {
    if (errEl) {
      errEl.innerText = msg;
      errEl.classList.remove('hidden');
    } else {
      alert(msg);
    }
  };

  if (!/^\d{4}$/.test(raw) || isNaN(yr) || yr < 2020 || yr > 2050) {
    showErr('Ingresá un año válido de 4 dígitos (entre 2020 y 2050).');
    return;
  }

  const existingYears = getAvailableCertYears().filter(y => y !== 'UNASSIGNED');
  if (existingYears.includes(String(yr))) {
    showErr(`El año ${yr} ya está registrado. Elegí otro año.`);
    return;
  }

  if (!Array.isArray(appState.tandasAnios)) appState.tandasAnios = [];
  appState.tandasAnios.push(yr);
  appState.tandasAnios = normalizeTandasAnios(appState.tandasAnios);

  if (!appState.montosPorAnioEtapa) appState.montosPorAnioEtapa = cloneDefaultMontosPorAnioEtapa();
  if (!appState.montosPorAnioEtapa[yr]) {
    appState.montosPorAnioEtapa[yr] = {
      etapa2: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 },
      etapa3: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 }
    };
  }

  // Select the newly registered year automatically in Certificación
  uiNavState.certYear = String(yr);
  if (!uiNavState.certStage || (uiNavState.certStage !== 'etapa2' && uiNavState.certStage !== 'etapa3')) {
    uiNavState.certStage = 'etapa2';
  }

  saveToStorage();
  closeAddYearModal();
  renderCertificationCascade();
  renderMontosAnioEtapaConfig();
  populateInicioFilterOptions();
}

// ==========================================
// ALTA DE NUEVA OBRA (POR AÑO, ETAPA Y TIPO)
// ==========================================
function createNewProject() {
  openNewWorkModal();
}

function openNewWorkModal() {
  const modal = document.getElementById('newWorkModal');
  if (!modal) return;
  newWorkDraftCroquisImg = null;
  const form = document.getElementById('newWorkForm');
  if (form) form.reset();

  let defaultAnio = 2027;
  let defaultEtapa = 'etapa2';
  if (uiNavState.mainSection === 'certificacion') {
    if (uiNavState.certYear && uiNavState.certYear !== 'UNASSIGNED' && !isNaN(parseInt(uiNavState.certYear, 10))) {
      defaultAnio = parseInt(uiNavState.certYear, 10);
    }
    if (uiNavState.certStage === 'etapa2' || uiNavState.certStage === 'etapa3') {
      defaultEtapa = uiNavState.certStage;
    }
  }

  setValue('nw-anio', defaultAnio);
  setValue('nw-etapa', defaultEtapa);
  setValue('nw-tipo', 'dupla');
  const prev = document.getElementById('nw-croquisPreview');
  if (prev) prev.innerHTML = `<span class="text-[10px] text-slate-400 italic text-center px-2">Vista previa croquis</span>`;
  updateNewWorkPreview();
  modal.classList.remove('hidden');
}

function closeNewWorkModal() {
  const modal = document.getElementById('newWorkModal');
  if (modal) modal.classList.add('hidden');
  newWorkDraftCroquisImg = null;
}

function handleNewWorkCroquisPreview(event) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    compressImage(e.target.result, 1200, 0.75, (compressed) => {
      newWorkDraftCroquisImg = compressed;
      const prev = document.getElementById('nw-croquisPreview');
      if (prev) {
        prev.innerHTML = `<img src="${compressed}" class="w-full h-full object-contain p-1" />`;
      }
    });
  };
  reader.readAsDataURL(file);
}

function updateNewWorkPreview() {
  const anio = parseInt((document.getElementById('nw-anio') || {}).value, 10);
  const etapaKey = normalizeStageKey((document.getElementById('nw-etapa') || {}).value || 'etapa2');
  const tipo = (document.getElementById('nw-tipo') || {}).value || 'dupla';
  const isRifa = tipo === 'rifa';

  const v2Box = document.getElementById('nw-v2Box');
  const v1Title = document.getElementById('nw-v1Title');
  if (v2Box) {
    if (isRifa) v2Box.classList.add('hidden');
    else v2Box.classList.remove('hidden');
  }
  if (v1Title) {
    v1Title.innerText = isRifa ? 'Vivienda Individual (Rifa)' : 'Vivienda 1';
  }

  const tpl = STAGE_TEMPLATES[etapaKey] || STAGE_TEMPLATES.etapa2;
  const previewTitle = document.getElementById('nw-previewTitle');
  if (previewTitle) {
    previewTitle.innerHTML = `<i class="fa-solid fa-list-check text-emerald-600"></i> Plantilla ${tpl.label} (${tpl.items.length} rubros · 100%)`;
  }

  const listEl = document.getElementById('nw-templatePreviewList');
  if (listEl) {
    listEl.innerHTML = tpl.items.map(it => `
      <div class="flex justify-between items-center border-b border-slate-200/70 py-0.5">
        <span><strong>${it.num}.</strong> ${escapeHtml(it.detalle)}</span>
        <span class="font-bold text-slate-800 ml-2">${it.incidencia.toFixed(0)}%</span>
      </div>
    `).join('');
  }

  const badge = document.getElementById('nw-budgetPreviewBadge');
  if (badge) {
    const cfg = !isNaN(anio) ? getConfiguredBudget(anio, etapaKey) : null;
    if (cfg) {
      const total = isRifa ? cfg.montoPorVivienda : cfg.montoPorVivienda * 2;
      badge.className = 'text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300';
      badge.innerText = `Monto ${anio}: ${formatCurrency(cfg.montoPorVivienda)}/viv (Total ${formatCurrency(total)})`;
    } else {
      badge.className = 'text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300';
      badge.innerText = `Monto ${!isNaN(anio) ? anio : ''} pendiente de definir (se guarda como pendiente)`;
    }
  }

  // Show quick option to add selected stage to existing fichas of the same year
  const existingNotice = document.getElementById('nw-existingStageNotice');
  const existingTitle = document.getElementById('nw-existingStageNoticeTitle');
  const existingList = document.getElementById('nw-existingStageList');
  if (existingNotice && existingList) {
    const eligible = !isNaN(anio) ? getProjectsMissingStageInYear(String(anio), etapaKey) : [];
    if (eligible.length > 0) {
      existingNotice.classList.remove('hidden');
      const stageLbl = etapaKey === 'etapa2' ? 'Etapa 2' : 'Etapa 3';
      if (existingTitle) {
        existingTitle.innerText = `Ya existen ${eligible.length} ficha(s) en ${anio} sin ${stageLbl}:`;
      }
      existingList.innerHTML = eligible.map(p => {
        const isSingle = !!p.esUnaSolaVivienda;
        const v1 = p.viviendasMeta && p.viviendasMeta.v1 ? p.viviendasMeta.v1.numero : '1';
        const v2 = (!isSingle && p.viviendasMeta && p.viviendasMeta.v2) ? p.viviendasMeta.v2.numero : '';
        const lbl = isSingle ? v1 : `Viv. ${v1} y ${v2}`;
        return `
          <button type="button" onclick="closeNewWorkModal(); openAddStageModalForProject('${p.id}', '${etapaKey}');" class="btn-sm bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg transition shadow-sm inline-flex items-center gap-1">
            <i class="fa-solid fa-plus"></i> Agregar ${stageLbl} a ${escapeHtml(lbl)}
          </button>
        `;
      }).join('');
    } else {
      existingNotice.classList.add('hidden');
      existingList.innerHTML = '';
    }
  }
}

function submitNewWorkModal(event) {
  if (event) event.preventDefault();

  const anioRaw = (document.getElementById('nw-anio') || {}).value;
  const anio = parseInt(anioRaw, 10);
  const stageKey = normalizeStageKey((document.getElementById('nw-etapa') || {}).value || 'etapa2');
  const tipo = (document.getElementById('nw-tipo') || {}).value || 'dupla';
  const isSingle = tipo === 'rifa';

  if (isNaN(anio) || anio < 2020 || anio > 2050) {
    alert("Ingresá un Año de tanda válido (por ejemplo: 2027).");
    return;
  }

  const contratista = ((document.getElementById('nw-contratista') || {}).value || '').trim().toUpperCase();
  const v1Num = ((document.getElementById('nw-v1Numero') || {}).value || '').trim() || (isSingle ? `CASA RIFA ${anio}` : '1');
  const v1Mz = ((document.getElementById('nw-v1Manzana') || {}).value || '').trim();
  const v1Lote = ((document.getElementById('nw-v1Lote') || {}).value || '').trim();
  const v1Meta = { numero: v1Num, manzana: v1Mz, lote: v1Lote, nombre: '' };
  v1Meta.nombre = formatViviendaNombreFromMeta(v1Meta, isSingle ? 'VIVIENDA: CASA RIFA' : 'VIVIENDA: 1');

  let v2Meta = null;
  if (!isSingle) {
    const v2Num = ((document.getElementById('nw-v2Numero') || {}).value || '').trim() || '2';
    const v2Mz = ((document.getElementById('nw-v2Manzana') || {}).value || '').trim() || v1Mz;
    const v2Lote = ((document.getElementById('nw-v2Lote') || {}).value || '').trim();
    v2Meta = { numero: v2Num, manzana: v2Mz, lote: v2Lote, nombre: '' };
    v2Meta.nombre = formatViviendaNombreFromMeta(v2Meta, 'VIVIENDA: 2');
  }

  const customNombreObra = ((document.getElementById('nw-nombreObra') || {}).value || '').trim();
  const defaultNombreObra = isSingle
    ? `CASA RIFA ${anio}`
    : `PLAN MUVI ${anio} - VIVIENDAS ${v1Meta.numero} - ${v2Meta.numero}`;

  const newId = 'proj_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  const stageObj = buildStageFromTemplate(stageKey, {
    anioTanda: anio,
    esUnaSolaVivienda: isSingle,
    contratista: contratista,
    v1Nombre: v1Meta.nombre,
    v2Nombre: v2Meta ? v2Meta.nombre : 'VIVIENDA 2 (N/A)'
  });

  const newProj = {
    id: newId,
    anioTanda: anio,
    tipoObra: isSingle ? 'rifa' : 'dupla',
    esUnaSolaVivienda: isSingle,
    municipalidad: DEFAULT_ONCATIVO_CONFIG.municipalidad,
    secretaria: DEFAULT_ONCATIVO_CONFIG.secretaria,
    nombreObra: customNombreObra || defaultNombreObra,
    viviendasMeta: { v1: v1Meta, v2: v2Meta },
    croquisGeneralImg: newWorkDraftCroquisImg || null,
    activeStageKey: stageKey,
    etapas: {
      [stageKey]: stageObj
    }
  };

  if (newWorkDraftCroquisImg) {
    saveCroquisToPermanentCache(`${newId}::general`, '', null, newWorkDraftCroquisImg);
  }

  sanitizeProjectData(newProj);
  appState.projects.push(newProj);
  appState.activeProjectId = newId;
  if (!Array.isArray(appState.tandasAnios)) appState.tandasAnios = [];
  if (!appState.tandasAnios.includes(anio)) {
    appState.tandasAnios.push(anio);
    appState.tandasAnios = normalizeTandasAnios(appState.tandasAnios);
  }

  saveToStorage();
  closeNewWorkModal();
  syncCertSelectorsFromActiveProject();
  switchMainSection('certificacion', 'vivienda1');
}

// ==========================================
// AGREGAR LA OTRA ETAPA A UNA FICHA EXISTENTE
// ==========================================
function openAddStageModalForProject(projId, stageKeyOpt) {
  openAddStageModal(projId, stageKeyOpt);
}

function openAddStageModal(projIdOpt, stageKeyOpt) {
  let proj = null;
  if (projIdOpt) {
    proj = (appState.projects || []).find(p => p.id === projIdOpt) || null;
    if (proj) sanitizeProjectData(proj);
  } else {
    if (!uiNavState.hasActiveWork) return;
    proj = getCurrentProject();
  }
  if (!proj) return;

  const missingKey = stageKeyOpt ? normalizeStageKey(stageKeyOpt) : getMissingStageKey(proj);
  if (!missingKey || (proj.etapas && proj.etapas[missingKey])) {
    if (stageKeyOpt && proj.etapas && proj.etapas[normalizeStageKey(stageKeyOpt)]) {
      openExistingStageForProject(proj.id, normalizeStageKey(stageKeyOpt));
      return;
    }
    alert("Esta ficha ya tiene configuradas tanto Etapa 2 como Etapa 3.");
    return;
  }

  const sourceStageKey = missingKey === 'etapa3' ? 'etapa2' : 'etapa3';
  const refStage = (proj.etapas && proj.etapas[sourceStageKey]) ? proj.etapas[sourceStageKey] : getActiveStage(proj);
  const tpl = STAGE_TEMPLATES[missingKey];
  const isSingle = !!proj.esUnaSolaVivienda;
  const stageDisplay = missingKey === 'etapa3' ? 'Etapa 3' : 'Etapa 2';
  const sourceDisplay = sourceStageKey === 'etapa2' ? 'Etapa 2' : 'Etapa 3';

  setValue('as-targetProjectId', proj.id);
  setValue('as-targetStageKey', missingKey);
  setText('as-modalTitle', missingKey === 'etapa3' ? 'Preparar Etapa 3 en esta Ficha' : `Agregar ${stageDisplay} a la Ficha`);

  const m1 = (proj.viviendasMeta && proj.viviendasMeta.v1) ? proj.viviendasMeta.v1 : parseLocationMeta(refStage && refStage.vivienda1 ? refStage.vivienda1.nombre : '');
  const m2 = (!isSingle && proj.viviendasMeta && proj.viviendasMeta.v2) ? proj.viviendasMeta.v2 : (!isSingle && refStage && refStage.vivienda2 ? parseLocationMeta(refStage.vivienda2.nombre) : null);

  const vivSummary = isSingle
    ? (m1.nombre || (refStage && refStage.vivienda1 ? refStage.vivienda1.nombre : 'Vivienda 1'))
    : `${m1.nombre || (refStage && refStage.vivienda1 ? refStage.vivienda1.nombre : 'Vivienda 1')} y ${(m2 && m2.nombre) || (refStage && refStage.vivienda2 ? refStage.vivienda2.nombre : 'Vivienda 2')}`;

  const anioDisplay = proj.anioTanda ? `Tanda ${proj.anioTanda}` : 'Sin año asignado';
  const tipoDisplay = isSingle ? 'Vivienda individual (Rifa)' : 'Dupla de viviendas (2)';

  let mzDisplay = 'Sin especificar';
  if (isSingle) {
    if (m1.manzana) mzDisplay = `Manzana ${m1.manzana}`;
  } else {
    const mz1 = (m1.manzana || '').trim();
    const mz2 = (m2 && m2.manzana ? m2.manzana : '').trim();
    if (mz1 && mz2 && mz1 !== mz2) mzDisplay = `Mz ${mz1} / Mz ${mz2}`;
    else if (mz1 || mz2) mzDisplay = `Manzana ${mz1 || mz2}`;
  }

  let lotesDisplay = 'Sin especificar';
  if (isSingle) {
    if (m1.lote) lotesDisplay = `Lote ${m1.lote}`;
  } else {
    const l1 = (m1.lote || '').trim();
    const l2 = (m2 && m2.lote ? m2.lote : '').trim();
    if (l1 && l2) lotesDisplay = `Lotes ${l1} y ${l2}`;
    else if (l1 || l2) lotesDisplay = `Lote ${l1 || l2}`;
  }

  setText('as-fichaSummary', `${proj.nombreObra || vivSummary} · Se agrega ${stageDisplay} dentro de la misma ficha sin duplicar viviendas.`);
  setText('as-infoAnio', anioDisplay);
  setText('as-infoTipo', tipoDisplay);
  setText('as-infoViviendas', vivSummary);
  setText('as-infoManzana', mzDisplay);
  setText('as-infoLotes', lotesDisplay);

  // Reused general croquis preview
  let genCroquis = (proj.croquisGeneralImg && typeof proj.croquisGeneralImg === 'string' && proj.croquisGeneralImg.length > 50)
    ? proj.croquisGeneralImg
    : null;
  if (!genCroquis) {
    try {
      const vaultRaw = localStorage.getItem(CROQUIS_VAULT_KEY);
      if (vaultRaw) {
        const vault = JSON.parse(vaultRaw);
        const cachedGen = vault && vault[`${proj.id}::general`];
        if (cachedGen && cachedGen.defaultImg && cachedGen.defaultImg.length > 50) {
          genCroquis = cachedGen.defaultImg;
          proj.croquisGeneralImg = genCroquis;
        }
      }
    } catch (_) {}
  }
  const cImgEl = document.getElementById('as-croquisPreviewImg');
  const cEmptyEl = document.getElementById('as-croquisEmptyText');
  const cNoteEl = document.getElementById('as-croquisStatusNote');
  if (cImgEl && cEmptyEl && cNoteEl) {
    if (genCroquis) {
      cImgEl.src = genCroquis;
      cImgEl.classList.remove('hidden');
      cEmptyEl.classList.add('hidden');
      cNoteEl.classList.remove('hidden');
    } else {
      cImgEl.src = '';
      cImgEl.classList.add('hidden');
      cEmptyEl.classList.remove('hidden');
      cNoteEl.classList.add('hidden');
    }
  }

  setValue('as-contratista', refStage ? (refStage.contratista || '') : '');
  setText('as-contratistaHelp', `Precargado desde ${sourceDisplay}. Podés mantenerlo o cambiarlo para ${stageDisplay} antes de confirmar.`);

  const budgetBox = document.getElementById('as-budgetStatusBox');
  const cfg = proj.anioTanda ? getConfiguredBudget(proj.anioTanda, missingKey) : null;
  if (budgetBox) {
    if (cfg) {
      const total = isSingle ? cfg.montoPorVivienda : cfg.montoPorVivienda * 2;
      const totalLbl = isSingle ? 'Total vivienda individual (1)' : 'Total dupla (2 viviendas)';
      budgetBox.className = 'p-2.5 rounded-lg border text-xs font-bold bg-emerald-50 border-emerald-300 text-emerald-900 space-y-0.5';
      budgetBox.innerHTML = `
        <div>Por vivienda: <span class="tabular-nums">${formatCurrency(cfg.montoPorVivienda)}</span></div>
        <div class="text-emerald-700">${totalLbl}: <span class="tabular-nums">${formatCurrency(total)}</span></div>
      `;
    } else {
      budgetBox.className = 'p-2.5 rounded-lg border text-xs font-bold bg-amber-50 border-amber-300 text-amber-900 space-y-0.5';
      budgetBox.innerHTML = `
        <div>Presupuesto pendiente (${proj.anioTanda || 'sin año'} — ${stageDisplay})</div>
        <div class="text-[11px] font-medium text-amber-800">Se guardará con presupuesto pendiente hasta que cargues el monto en Montos por Año o en Ajustes.</div>
      `;
    }
  }

  setText('as-templateTitle', `Plantilla ${tpl.label} (${tpl.items.length} rubros · 100%)`);
  const listEl = document.getElementById('as-templateList');
  if (listEl) {
    listEl.innerHTML = tpl.items.map(it => `
      <div class="flex justify-between items-center border-b border-slate-200/70 py-0.5">
        <span><strong>${it.num}.</strong> ${escapeHtml(it.detalle)}</span>
        <span class="font-bold text-slate-800 ml-2">${it.incidencia.toFixed(0)}%</span>
      </div>
    `).join('');
  }

  const cleanNoteEl = document.getElementById('as-cleanStartNote');
  if (cleanNoteEl) {
    cleanNoteEl.innerHTML = `${stageDisplay} iniciará con avances en <strong>0%</strong> desde el <strong>Acta N.º 1</strong>, sin arrastrar fechas, avances, importes certificados ni retenciones de ${sourceDisplay}. ${sourceDisplay} se conservará completa.`;
  }
  setText('as-submitBtnLabel', missingKey === 'etapa3' ? 'Confirmar y Abrir Etapa 3' : `Agregar y Abrir ${stageDisplay}`);

  document.getElementById('addStageModal').classList.remove('hidden');
}

function closeAddStageModal() {
  const modal = document.getElementById('addStageModal');
  if (modal) modal.classList.add('hidden');
}

function submitAddStageModal(event) {
  if (event) event.preventDefault();
  const targetProjId = (document.getElementById('as-targetProjectId') || {}).value;
  const proj = targetProjId
    ? ((appState.projects || []).find(p => p.id === targetProjId) || getCurrentProject())
    : getCurrentProject();
  if (!proj) return;
  sanitizeProjectData(proj);

  const targetKey = normalizeStageKey((document.getElementById('as-targetStageKey') || {}).value || getMissingStageKey(proj));
  if (!targetKey) return;
  if (proj.etapas && proj.etapas[targetKey]) {
    closeAddStageModal();
    openExistingStageForProject(proj.id, targetKey);
    return;
  }

  const contratista = ((document.getElementById('as-contratista') || {}).value || '').trim().toUpperCase();
  const isSingle = !!proj.esUnaSolaVivienda;
  const v1Name = (proj.viviendasMeta && proj.viviendasMeta.v1 && proj.viviendasMeta.v1.nombre) || 'VIVIENDA: 1';
  const v2Name = isSingle ? 'VIVIENDA 2 (N/A)' : ((proj.viviendasMeta && proj.viviendasMeta.v2 && proj.viviendasMeta.v2.nombre) || 'VIVIENDA: 2');

  const newStage = buildStageFromTemplate(targetKey, {
    anioTanda: proj.anioTanda,
    esUnaSolaVivienda: isSingle,
    contratista: contratista,
    v1Nombre: v1Name,
    v2Nombre: v2Name,
    selectedCertNum: 1,
    totalCerts: 8,
    fechasCertificados: {},
    controlAcumulado: {},
    otrosDescuentos: 0,
    croquisImg: null,
    croquisImgs: {}
  });

  appState.activeProjectId = proj.id;
  proj.etapas[targetKey] = newStage;
  proj.activeStageKey = targetKey;
  sanitizeProjectData(proj);

  saveToStorage();
  closeAddStageModal();
  uiNavState.selectionCleared = false;
  syncCertSelectorsFromActiveProject();
  renderHistorialTable();
  renderResumenCasasTable();
  switchMainSection('certificacion', 'vivienda1');
}

// ==========================================
// CONFIGURACIÓN DE MONTOS POR AÑO Y ETAPA
// ==========================================
function openMontosConfigFromInicio() {
  syncCertSelectorsFromActiveProject();
  switchMainSection('certificacion', 'datos');
  setTimeout(() => {
    const panel = document.getElementById('panelMontosAnioEtapa');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 60);
}

function renderMontosAnioEtapaConfig() {
  const tbody = document.getElementById('montosAnioEtapaTableBody');
  if (!tbody) return;
  if (!appState.tandasAnios) {
    appState.tandasAnios = [];
  } else {
    appState.tandasAnios = normalizeTandasAnios(appState.tandasAnios);
  }
  if (!appState.montosPorAnioEtapa) {
    appState.montosPorAnioEtapa = cloneDefaultMontosPorAnioEtapa();
  }

  const years = Object.keys(appState.montosPorAnioEtapa)
    .map(y => parseInt(y, 10))
    .filter(y => !isNaN(y))
    .sort((a, b) => b - a);

  tbody.innerHTML = '';
  years.forEach(yr => {
    const cfg = appState.montosPorAnioEtapa[yr];
    const e2Val = cfg && cfg.etapa2 && cfg.etapa2.montoPorVivienda ? cfg.etapa2.montoPorVivienda : '';
    const e3Val = cfg && cfg.etapa3 && cfg.etapa3.montoPorVivienda ? cfg.etapa3.montoPorVivienda : '';
    const duplaE2 = e2Val ? formatCurrency(e2Val * 2) : 'Pendiente';
    const duplaE3 = e3Val ? formatCurrency(e3Val * 2) : 'Pendiente';

    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-50';
    tr.innerHTML = `
      <td class="p-2.5 text-center font-black text-slate-900 bg-slate-100">${yr}</td>
      <td class="p-2.5">
        <div class="flex items-center gap-2">
          <input type="number" step="any" id="montoCfg-${yr}-etapa2" value="${e2Val}" placeholder="Pendiente" class="input-field text-xs font-bold w-36 bg-white">
          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${e2Val ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${e2Val ? 'Definido' : 'Pendiente'}</span>
        </div>
      </td>
      <td class="p-2.5">
        <div class="flex items-center gap-2">
          <input type="number" step="any" id="montoCfg-${yr}-etapa3" value="${e3Val}" placeholder="Pendiente" class="input-field text-xs font-bold w-36 bg-white">
          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${e3Val ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${e3Val ? 'Definido' : 'Pendiente'}</span>
        </div>
      </td>
      <td class="p-2.5 text-center text-[11px] text-slate-600">
        <div>E2: <strong>${duplaE2}</strong></div>
        <div>E3: <strong>${duplaE3}</strong></div>
      </td>
      <td class="p-2.5 text-center">
        <button type="button" onclick="saveMontoAnioEtapa(${yr})" class="btn-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition shadow-sm">
          <i class="fa-solid fa-floppy-disk mr-1"></i> Guardar ${yr}
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function saveMontoAnioEtapa(anio) {
  const yr = parseInt(anio, 10);
  if (isNaN(yr)) return;
  if (!appState.montosPorAnioEtapa) appState.montosPorAnioEtapa = cloneDefaultMontosPorAnioEtapa();
  if (!appState.montosPorAnioEtapa[yr]) {
    appState.montosPorAnioEtapa[yr] = {
      etapa2: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 },
      etapa3: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 }
    };
  }

  const rawE2 = (document.getElementById(`montoCfg-${yr}-etapa2`) || {}).value;
  const rawE3 = (document.getElementById(`montoCfg-${yr}-etapa3`) || {}).value;
  const parsedE2 = (rawE2 !== '' && !isNaN(parseFloat(rawE2)) && parseFloat(rawE2) > 0) ? parseFloat(rawE2) : null;
  const parsedE3 = (rawE3 !== '' && !isNaN(parseFloat(rawE3)) && parseFloat(rawE3) > 0) ? parseFloat(rawE3) : null;

  appState.montosPorAnioEtapa[yr].etapa2.montoPorVivienda = parsedE2;
  appState.montosPorAnioEtapa[yr].etapa3.montoPorVivienda = parsedE3;

  // Apply ONLY to stages of the exact same year that currently have presupuestoPendiente === true
  // NEVER alter other years (e.g., 2026) or stages with existing budgets / exceptions.
  let updatedPendingCount = 0;
  appState.projects.forEach(p => {
    if (p.anioTanda !== yr || !p.etapas) return;
    const isSingle = !!p.esUnaSolaVivienda;
    ['etapa2', 'etapa3'].forEach(sk => {
      const st = p.etapas[sk];
      const newVal = sk === 'etapa2' ? parsedE2 : parsedE3;
      if (st && st.presupuestoPendiente === true && newVal !== null) {
        st.presupuestoPendiente = false;
        st.esExcepcionMonto = false;
        st.montoPorVivienda = newVal;
        st.montoTotalEtapa = isSingle ? newVal : (newVal * 2);
        updatedPendingCount++;
      }
    });
    syncActiveStageMirror(p);
  });

  saveToStorage();
  renderMontosAnioEtapaConfig();
  loadCurrentDataToForm();
  updateCalculations();

  const extra = updatedPendingCount > 0 ? ` Se completaron ${updatedPendingCount} etapa(s) de ${yr} que tenían presupuesto pendiente.` : '';
  alert(`¡Montos del año ${yr} guardados correctamente!${extra} Los importes y certificaciones de otros años no fueron modificados.`);
}

function addAnioToMontosConfig() {
  const input = document.getElementById('inputNuevoAnioMontos');
  const yr = parseInt(input ? input.value : '', 10);
  if (isNaN(yr) || yr < 2020 || yr > 2050) {
    alert("Ingresá un año válido (por ejemplo: 2028).");
    return;
  }
  if (!appState.montosPorAnioEtapa) appState.montosPorAnioEtapa = cloneDefaultMontosPorAnioEtapa();
  if (!appState.montosPorAnioEtapa[yr]) {
    appState.montosPorAnioEtapa[yr] = {
      etapa2: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 },
      etapa3: { montoPorVivienda: null, montoPorM2: null, fondoReparoPct: 5.0 }
    };
    saveToStorage();
  }
  if (input) input.value = '';
  renderMontosAnioEtapaConfig();
}

// PROJECT MANAGER MODAL
function openProjectManagerModal() {
  const modal = document.getElementById('projectModal');
  const container = document.getElementById('projectListContainer');
  if (!modal || !container) return;

  container.innerHTML = '';
  appState.projects.forEach(p => {
    sanitizeProjectData(p);
    const isCurrent = p.id === appState.activeProjectId;
    const isSingle = !!p.esUnaSolaVivienda;
    const stages = getConfiguredStageKeys(p);
    const stageBadges = stages.map(sk => {
      const st = p.etapas[sk];
      const lbl = sk === 'etapa2' ? 'Etapa 2' : 'Etapa 3';
      return `<span class="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded text-[10px]">${lbl}: ${escapeHtml(st.contratista || 'Sin contratista')}</span>`;
    }).join(' ');
    const yearBadge = p.anioTanda
      ? `<span class="bg-sky-100 text-sky-900 font-extrabold px-2 py-0.5 rounded text-[10px]">${p.anioTanda}</span>`
      : `<span class="bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded text-[10px]">Sin año</span>`;
    const tipoBadge = isSingle
      ? `<span class="bg-purple-100 text-purple-800 font-bold px-2 py-0.5 rounded text-[10px]">Rifa (1)</span>`
      : `<span class="bg-slate-200 text-slate-700 font-bold px-2 py-0.5 rounded text-[10px]">Dupla (2)</span>`;
    const vivText = isSingle
      ? (p.viviendasMeta && p.viviendasMeta.v1 ? p.viviendasMeta.v1.nombre : '')
      : `${p.viviendasMeta && p.viviendasMeta.v1 ? p.viviendasMeta.v1.nombre : ''} & ${p.viviendasMeta && p.viviendasMeta.v2 ? p.viviendasMeta.v2.nombre : ''}`;

    const div = document.createElement('div');
    div.className = `p-3.5 rounded-xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 transition ${isCurrent ? 'border-amber-500 bg-amber-50/80 shadow-sm' : 'border-slate-200 bg-white hover:bg-slate-50'}`;

    div.innerHTML = `
      <div class="space-y-1">
        <div class="flex items-center gap-1.5 flex-wrap">
          ${yearBadge}
          ${tipoBadge}
          <strong class="text-sm font-bold text-slate-900">${escapeHtml(p.nombreObra || p.contratista)}</strong>
        </div>
        <div class="text-xs text-slate-600 font-medium">${escapeHtml(vivText)}</div>
        <div class="flex gap-1.5 flex-wrap">${stageBadges}</div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button type="button" onclick="selectProjectFromModal('${p.id}')" class="btn-sm text-xs font-semibold px-3 py-1.5 rounded-lg transition ${isCurrent ? 'bg-amber-600 text-white shadow' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}">
          ${isCurrent ? 'Seleccionada' : 'Abrir'}
        </button>
      </div>
    `;
    container.appendChild(div);
  });

  modal.classList.remove('hidden');
}

function closeProjectManagerModal() {
  document.getElementById('projectModal').classList.add('hidden');
}

function selectProjectFromModal(projId) {
  selectProject(projId);
  closeProjectManagerModal();
  switchMainSection('certificacion', uiNavState.certSubTab || 'vivienda1');
}

let pendingDeleteProjectId = null;

function clearActiveCertDomView() {
  showAvanceValidationNotice('v1', null);
  showAvanceValidationNotice('v2', null);
  ['v1TableBody', 'v2TableBody', 'v1PrintTbody', 'v2PrintTbody', 'certTableBody', 'certPrintTbody'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '';
  });
  ['certSummaryBruto', 'certSummaryFondo', 'certSummaryNeto', 'certSummarySaldo', 'certHeaderObra', 'certHeaderContratista'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerText = '—';
  });
}

function cleanupCroquisVaultForProject(projId) {
  if (!projId) return;
  try {
    const raw = localStorage.getItem(CROQUIS_VAULT_KEY);
    if (!raw) return;
    const vault = JSON.parse(raw);
    if (!vault || typeof vault !== 'object') return;
    let changed = false;
    [projId, `${projId}::general`, `${projId}::etapa2`, `${projId}::etapa3`].forEach(k => {
      if (Object.prototype.hasOwnProperty.call(vault, k)) {
        delete vault[k];
        changed = true;
      }
    });
    if (changed) {
      localStorage.setItem(CROQUIS_VAULT_KEY, JSON.stringify(vault));
    }
  } catch (_) {}
}

function openDeleteCurrentProjectModal() {
  if (!uiNavState.hasActiveWork) return;
  const proj = getCurrentProject();
  if (!proj) return;
  openDeleteProjectModal(proj.id);
}

function openDeleteProjectModal(projId) {
  const proj = appState.projects.find(p => p.id === projId);
  if (!proj) return;
  sanitizeProjectData(proj);

  pendingDeleteProjectId = projId;

  const yearLabel = (proj.anioTanda !== null && proj.anioTanda !== undefined && !isNaN(parseInt(proj.anioTanda, 10)))
    ? `Tanda ${parseInt(proj.anioTanda, 10)}`
    : 'Sin año asignado';

  const isSingle = !!proj.esUnaSolaVivienda;
  const v1Name = proj.viviendasMeta && proj.viviendasMeta.v1 ? proj.viviendasMeta.v1.nombre : (proj.vivienda1 ? proj.vivienda1.nombre : 'Vivienda 1');
  const v2Name = (!isSingle && proj.viviendasMeta && proj.viviendasMeta.v2) ? proj.viviendasMeta.v2.nombre : (!isSingle && proj.vivienda2 ? proj.vivienda2.nombre : '');
  const vivLabel = isSingle ? v1Name : `${v1Name} y ${v2Name}`;

  const stages = getConfiguredStageKeys(proj);
  const etapasLabel = stages.map(sk => {
    const st = proj.etapas[sk];
    const lbl = sk === 'etapa2' ? 'Etapa 2' : 'Etapa 3';
    const cont = st && st.contratista ? st.contratista : 'Sin albañil asignado';
    return `${lbl} (${cont})`;
  }).join(' · ');

  setText('delProjAnio', yearLabel);
  setText('delProjViviendas', vivLabel);
  setText('delProjNombre', proj.nombreObra || vivLabel);
  setText('delProjEtapas', etapasLabel || 'Sin etapas');

  const modal = document.getElementById('deleteProjectModal');
  if (modal) modal.classList.remove('hidden');
  const cancelBtn = document.getElementById('btnCancelDeleteProject');
  if (cancelBtn) setTimeout(() => cancelBtn.focus(), 20);
}

function closeDeleteProjectModal() {
  pendingDeleteProjectId = null;
  const modal = document.getElementById('deleteProjectModal');
  if (modal) modal.classList.add('hidden');
}

function confirmDeleteProject() {
  const projId = pendingDeleteProjectId;
  if (!projId) {
    closeDeleteProjectModal();
    return;
  }

  const deletedProj = appState.projects.find(p => p.id === projId);
  if (!deletedProj) {
    closeDeleteProjectModal();
    return;
  }

  const wasActive = appState.activeProjectId === projId;

  // Preserve the deleted work's year in tandasAnios so the year remains available even with 0 works
  if (deletedProj.anioTanda !== null && deletedProj.anioTanda !== undefined && !isNaN(parseInt(deletedProj.anioTanda, 10))) {
    const yr = parseInt(deletedProj.anioTanda, 10);
    if (!Array.isArray(appState.tandasAnios)) appState.tandasAnios = [];
    if (!appState.tandasAnios.includes(yr)) {
      appState.tandasAnios.push(yr);
      appState.tandasAnios = normalizeTandasAnios(appState.tandasAnios);
    }
  }

  appState.projects = appState.projects.filter(p => p.id !== projId);
  cleanupCroquisVaultForProject(projId);

  if (wasActive) {
    appState.activeProjectId = null;
    uiNavState.hasActiveWork = false;
    uiNavState.selectionCleared = true;
    clearActiveCertDomView();
  }

  closeDeleteProjectModal();
  saveToStorage();
  updateProjectCountBadge();
  renderCertificationCascade();
  if (!wasActive && uiNavState.hasActiveWork) {
    loadCurrentDataToForm();
    updateCalculations();
  }
  renderHistorialTable();
  renderResumenCasasTable();

  const projectModal = document.getElementById('projectModal');
  if (projectModal && !projectModal.classList.contains('hidden')) {
    openProjectManagerModal();
  }
}

function deleteProject(projId) {
  openDeleteProjectModal(projId);
}

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    const delModal = document.getElementById('deleteProjectModal');
    if (delModal && !delModal.classList.contains('hidden')) {
      closeDeleteProjectModal();
      return;
    }
    const addStageModal = document.getElementById('addStageModal');
    if (addStageModal && !addStageModal.classList.contains('hidden')) {
      closeAddStageModal();
    }
  }
});

// BACKUP IMPORT / EXPORT JSON
function exportBackupJSON() {
  flushPendingInputs();
  saveToStorage();
  const jsonText = JSON.stringify(appState, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', url);
  downloadAnchor.setAttribute('download', `CertifObra_Oncativo_${new Date().toISOString().split('T')[0]}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  setTimeout(() => {
    try { URL.revokeObjectURL(url); } catch (_) {}
  }, 5000);
}

function triggerImportBackupJSON() {
  if (window.certifObraCloud && window.certifObraCloud.isAuthenticated()) {
    if (window.certifObraCloud.isAdmin()) {
      window.certifObraCloud.openImportModal();
    } else {
      alert('Solo un usuario administrador puede inicializar o reemplazar la base en la nube desde un respaldo JSON.');
    }
    return;
  }
  document.getElementById('importJsonInput').click();
}

function importBackupJSON(event) {
  const inputEl = event && event.target ? event.target : null;
  const file = inputEl && inputEl.files ? inputEl.files[0] : null;
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const imported = JSON.parse(e.target.result);
      const result = validateAndNormalizeBackupState(imported);
      if (!result.ok) {
        alert(`No se pudo importar el respaldo: ${result.error}\n\nSe conservó el estado anterior sin cambios.`);
        if (inputEl) inputEl.value = '';
        return;
      }

      // Preserve imported croquis (general + per-stage/per-cert) in persistent vault
      result.state.projects.forEach(p => {
        if (p.croquisGeneralImg && typeof p.croquisGeneralImg === 'string' && p.croquisGeneralImg.length > 50) {
          saveCroquisToPermanentCache(`${p.id}::general`, '', null, p.croquisGeneralImg);
        }
        getConfiguredStageKeys(p).forEach(sk => {
          const st = p.etapas[sk];
          if (st.croquisImg && typeof st.croquisImg === 'string' && st.croquisImg.length > 50) {
            saveCroquisToPermanentCache(`${p.id}::${sk}`, st.contratista, st.selectedCertNum || 1, st.croquisImg);
          }
          if (st.croquisImgs && typeof st.croquisImgs === 'object') {
            Object.keys(st.croquisImgs).forEach(cK => {
              if (typeof st.croquisImgs[cK] === 'string' && st.croquisImgs[cK].length > 50) {
                saveCroquisToPermanentCache(`${p.id}::${sk}`, st.contratista, cK, st.croquisImgs[cK]);
              }
            });
          }
        });
      });

      appState = result.state;
      saveToStorage({ skipCloud: true });
      syncCertSelectorsFromActiveProject();
      renderCertificationCascade();
      loadCurrentDataToForm();
      updateCalculations();
      renderMontosAnioEtapaConfig();
      renderHistorialTable();
      renderResumenCasasTable();

      if (window.certifObraCloud && window.certifObraCloud.isAuthenticated()) {
        window.certifObraCloud.flushCloudSaveNow(true);
      }

      const excessMsgs = [];
      appState.projects.forEach(p => {
        getConfiguredStageKeys(p).forEach(sk => {
          const ex = detectProjectAvanceExcesses(p, sk);
          if (ex.length > 0) {
            const st = p.etapas[sk];
            excessMsgs.push(`- ${st.contratista || p.nombreObra || p.id} (${getStageLabel(sk)}): ${ex.map(item => `Ítem ${item.itemNum} (${item.total.toFixed(2)}%)`).join(', ')}`);
          }
        });
      });

      if (excessMsgs.length > 0) {
        alert(`¡Copia de respaldo cargada con éxito (${appState.projects.length} obra/s)!\n\nAtención: se detectaron rubros con exceso >100% o valores negativos en los datos importados (no fueron modificados automáticamente):\n${excessMsgs.join('\n')}`);
      } else {
        alert(`¡Copia de respaldo cargada con éxito (${appState.projects.length} obra/s)!`);
      }
    } catch (err) {
      alert("El archivo JSON es inválido o está dañado: " + err.message + "\n\nSe conservó el estado anterior sin cambios.");
    } finally {
      if (inputEl) inputEl.value = '';
    }
  };
  reader.onerror = () => {
    alert("Error al leer el archivo de respaldo. Se conservó el estado anterior sin cambios.");
    if (inputEl) inputEl.value = '';
  };
  reader.readAsText(file);
}

// EXPORT TO EXCEL (.XLSX)
function exportToExcel() {
  if (!uiNavState.hasActiveWork) {
    alert("No hay una obra activa seleccionada para este año y etapa.");
    return;
  }
  flushPendingInputs();
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;

  if (stage.selectedCertNum === 'final' && !isProjectEligibleForCF(proj, stage.stageKey)) {
    alert("No se puede exportar el Certificado Final porque esta etapa no tiene todos los rubros al 100% de avance acumulado.");
    stage.selectedCertNum = getProjectTotalCerts(proj, stage.stageKey);
    syncActiveStageMirror(proj);
    renderProjectSelect();
    loadCurrentDataToForm();
    updateCalculations();
    saveToStorage();
    return;
  }

  updateCalculations();
  saveToStorage();

  const activeCert = stage.selectedCertNum || 1;
  const isCF = (activeCert === 'final');
  const certLabel = isCF ? 'FINAL' : activeCert;
  const stageLabel = stage.etapa || getStageLabel(stage.stageKey);

  const rows = [
    ["MUNICIPALIDAD DE ONCATIVO"],
    ["SECRETARIA DE INFRAESTRUCTURA Y AMBIENTE"],
    ["OBRA:", proj.nombreObra],
    ["TANDA AÑO:", proj.anioTanda || 'Sin asignar'],
    ["ETAPA:", stageLabel],
    ["CONTRATISTA:", stage.contratista],
    ["ACTA N° / CERTIFICADO:", certLabel],
    ["FECHA:", getCertDate(proj, activeCert, stage.stageKey)],
    [],
    [isCF ? `CERTIFICADO FINAL (${stageLabel}) - DEVOLUCIÓN DE FONDO DE REPARO` : `CERTIFICADO UNIFICADO DE OBRA (${stageLabel})`],
    ["Vivienda", "% Acum. Anterior", "% Avance Actual", "% Acum. Total", "Monto Total Actual ($)"]
  ];

  const isSingle = !!proj.esUnaSolaVivienda;
  const montoPorVivienda = getEffectiveMontoPorVivienda(stage);
  const totalCerts = getProjectTotalCerts(proj, stage.stageKey);

  const calcWeighted = (items) => {
    let act = 0, ant = 0;
    if (!items) return { act: 0, ant: 0, total: 0 };
    items.forEach(item => {
      const inc = item.incidencia || 0;
      let avanceAct = 0;
      let avanceAnt = 0;
      if (isCF) {
        avanceAct = 0;
        if (item.avances) {
          for (let c = 1; c <= totalCerts; c++) avanceAnt += (Number(item.avances[c]) || 0);
        }
      } else {
        avanceAct = item.avances && item.avances[activeCert] ? Number(item.avances[activeCert]) || 0 : 0;
        if (item.avances) {
          for (let c = 1; c < activeCert; c++) avanceAnt += (Number(item.avances[c]) || 0);
        }
      }
      act += inc * (avanceAct / 100);
      ant += inc * (avanceAnt / 100);
    });
    return { act, ant, total: act + ant };
  };

  const v1 = stage.vivienda1 ? calcWeighted(stage.vivienda1.items) : { act: 0, ant: 0, total: 0 };
  const v2 = (!isSingle && stage.vivienda2) ? calcWeighted(stage.vivienda2.items) : { act: 0, ant: 0, total: 0 };

  if (isCF) {
    const fReparoTotal = getTotalFondoReparoAcumulado(proj, stage.stageKey);
    const otrosDesc = stage.otrosDescuentos || 0;
    const neto = Math.max(0, fReparoTotal - otrosDesc);

    if (stage.vivienda1) rows.push([stage.vivienda1.nombre, v1.ant / 100, 0, v1.total / 100, 0]);
    if (!isSingle && stage.vivienda2) rows.push([stage.vivienda2.nombre, v2.ant / 100, 0, v2.total / 100, 0]);
    rows.push(["TOTAL MONTO ACTUAL", "", "", "", 0]);
    rows.push([]);
    rows.push(["LIQUIDACIÓN FINAL - DEVOLUCIÓN FONDO DE REPARO"]);
    rows.push(["Importe presente certificado (Etapa al 100%)", 0]);
    rows.push([`Devolución Fondo de Reparo acumulado (Certificados 1 a ${totalCerts})`, fReparoTotal]);
    if (otrosDesc > 0) rows.push(["Otros descuentos", -otrosDesc]);
    rows.push(["Líquido a abonar al contratista (Devolución de Garantía)", neto]);
  } else {
    const m1 = montoPorVivienda * (v1.act / 100);
    const m2 = isSingle ? 0 : (montoPorVivienda * (v2.act / 100));
    const totalMontoActual = m1 + m2;
    const fReparo = totalMontoActual * ((stage.fondoReparoPct ?? 5) / 100);
    const otrosDesc = stage.otrosDescuentos || 0;
    const neto = totalMontoActual - fReparo - otrosDesc;

    if (stage.vivienda1) rows.push([stage.vivienda1.nombre, v1.ant / 100, v1.act / 100, v1.total / 100, m1]);
    if (!isSingle && stage.vivienda2) rows.push([stage.vivienda2.nombre, v2.ant / 100, v2.act / 100, v2.total / 100, m2]);
    rows.push(["TOTAL MONTO ACTUAL", "", "", "", totalMontoActual]);
    rows.push([]);
    rows.push(["LIQUIDACIÓN"]);
    rows.push(["Importe presente certificado", totalMontoActual]);
    rows.push([`Fondo de reparo (${stage.fondoReparoPct ?? 5}%)`, -fReparo]);
    if (otrosDesc > 0) rows.push(["Otros descuentos", -otrosDesc]);
    rows.push(["Líquido a abonar al contratista", neto]);
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  const sheetName = isCF ? "Certificado Final" : `Certificado N° ${activeCert}`;
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const fileCertTag = isCF ? "FINAL" : `N${activeCert}`;
  const eCode = formatEtapaCode(stageLabel);
  XLSX.writeFile(wb, `Certificado_${eCode}_${fileCertTag}_${(stage.contratista || 'obra').replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`);
}

// UTILITY FUNCTIONS
function formatCurrency(val) {
  if (isNaN(val)) return '$ 0,00';
  return '$ ' + val.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  if (dateStr.includes('-')) {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const day = parseInt(parts[2], 10);
      const month = parseInt(parts[1], 10);
      const year = parts[0];
      return `${day}/${month}/${year}`;
    }
  }
  if (dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const y = parts[2];
      return `${d}/${m}/${y}`;
    }
  }
  return dateStr;
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// SPANISH NUMBER TO WORDS CONVERTER
function numeroALetras(num) {
  if (isNaN(num) || num === 0) return "CERO PESOS CON 00/100 M.N.";

  const enteros = Math.floor(Math.abs(num));
  const centavos = Math.round((Math.abs(num) - enteros) * 100);
  const centavosTxt = centavos < 10 ? '0' + centavos : centavos;

  if (enteros === 0) {
    return `CERO PESOS CON ${centavosTxt}/100.`;
  }

  function convertirGrupo(n) {
    const unidades = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
    const decenas10 = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
    const decenas = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
    const centenas = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

    let output = '';
    const c = Math.floor(n / 100);
    const d = Math.floor((n % 100) / 10);
    const u = n % 10;

    if (n === 100) return 'CIEN';

    if (c > 0) {
      output += centenas[c] + ' ';
    }

    if (d === 1) {
      output += decenas10[u] + ' ';
    } else if (d === 2) {
      if (u === 0) output += 'VEINTE ';
      else output += 'VEINTI' + unidades[u] + ' ';
    } else if (d > 2) {
      output += decenas[d] + ' ';
      if (u > 0) output += 'Y ' + unidades[u] + ' ';
    } else if (u > 0) {
      output += unidades[u] + ' ';
    }

    return output.trim();
  }

  function numeroTexto(n) {
    if (n === 0) return 'CERO';

    const millones = Math.floor(n / 1000000);
    const miles = Math.floor((n % 1000000) / 1000);
    const unidades = n % 1000;

    let res = '';

    if (millones > 0) {
      if (millones === 1) res += 'UN MILLÓN ';
      else res += convertirGrupo(millones) + ' MILLONES ';
    }

    if (miles > 0) {
      if (miles === 1) res += 'MIL ';
      else res += convertirGrupo(miles) + ' MIL ';
    }

    if (unidades > 0) {
      res += convertirGrupo(unidades) + ' ';
    }

    return res.trim();
  }

  const textoEnteros = numeroTexto(enteros);
  return `SON PESOS ${textoEnteros} CON ${centavosTxt}/100.`.toUpperCase();
}

// HISTORIAL GENERAL DE CERTIFICADOS Y ACTAS (POR OBRA, ETAPA Y NÚMERO)
function renderHistorialTable() {
  const tbody = document.getElementById('historialTbody');
  if (!tbody) return;

  tbody.innerHTML = '';

  const historialList = [];

  if (appState && Array.isArray(appState.projects)) {
    appState.projects.forEach(proj => {
      if (!proj) return;
      sanitizeProjectData(proj);

      getConfiguredStageKeys(proj).forEach(stageKey => {
        const stage = proj.etapas[stageKey];
        if (!stage) return;

        const certNums = new Set();
        const addCertKey = (rawKey) => {
          if (rawKey === 'final' || String(rawKey).trim().toLowerCase() === 'final') {
            certNums.add('final');
            return;
          }
          const parsed = parseInt(rawKey, 10);
          if (!isNaN(parsed) && parsed >= 1) {
            certNums.add(parsed);
          }
        };

        addCertKey(stage.selectedCertNum || 1);
        Object.keys(stage.fechasCertificados || {}).forEach(addCertKey);
        Object.keys(stage.controlAcumulado || {}).forEach(addCertKey);

        const checkVivForCerts = (viv) => {
          if (viv && Array.isArray(viv.items)) {
            viv.items.forEach(it => {
              if (it && it.avances && typeof it.avances === 'object') {
                Object.keys(it.avances).forEach(addCertKey);
              }
            });
          }
        };
        checkVivForCerts(stage.vivienda1);
        if (!proj.esUnaSolaVivienda) checkVivForCerts(stage.vivienda2);

        const eligibleCF = isProjectEligibleForCF(proj, stageKey);
        const stageLabel = stage.etapa || getStageLabel(stageKey);

        certNums.forEach(certN => {
          const isFinal = certN === 'final';
          if (isFinal && !eligibleCF) return;
          const cDate = getCertDate(proj, certN, stageKey);
          const totals = getCertTotals(proj, certN, stageKey);
          historialList.push({
            projectId: proj.id,
            stageKey: stageKey,
            stageLabel: stageLabel,
            anioTanda: proj.anioTanda,
            contratista: stage.contratista || 'Sin Contratista',
            nombreObra: proj.nombreObra,
            v1Nombre: stage.vivienda1 ? stage.vivienda1.nombre : '',
            v2Nombre: stage.vivienda2 ? stage.vivienda2.nombre : '',
            isSingle: !!proj.esUnaSolaVivienda,
            certNum: certN,
            fecha: cDate,
            bruto: totals.bruto,
            liquido: totals.liquido,
            v1Pct: totals.v1Pct,
            v2Pct: totals.v2Pct
          });
        });
      });
    });
  }

  historialList.sort((a, b) => {
    const tA = new Date(a.fecha).getTime() || 0;
    const tB = new Date(b.fecha).getTime() || 0;
    if (tB !== tA) return tB - tA;
    if (a.projectId !== b.projectId) return String(a.contratista || '').localeCompare(String(b.contratista || ''));
    if (a.stageKey !== b.stageKey) return a.stageKey.localeCompare(b.stageKey);
    if (a.certNum === 'final' && b.certNum !== 'final') return -1;
    if (b.certNum === 'final' && a.certNum !== 'final') return 1;
    return (Number(b.certNum) || 0) - (Number(a.certNum) || 0);
  });

  if (historialList.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="p-4 text-center text-slate-400 italic">No hay certificados registrados aún.</td></tr>`;
    return;
  }

  historialList.forEach(item => {
    const tr = document.createElement('tr');
    tr.className = "hover:bg-slate-50 border-b border-slate-200 font-semibold";

    const vivDisplay = item.isSingle
      ? escapeHtml(extractShortName(item.v1Nombre))
      : `${escapeHtml(extractShortName(item.v1Nombre))} & ${escapeHtml(extractShortName(item.v2Nombre))}`;

    const certTitle = item.certNum === 'final' ? '🏁 Certificado FINAL' : `Certificado N° ${item.certNum}`;
    const stagePillClass = item.stageKey === 'etapa2'
      ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
      : 'bg-emerald-100 text-emerald-800 border-emerald-200';
    const yearLabel = item.anioTanda ? String(item.anioTanda) : 'Sin año';

    tr.innerHTML = `
      <td class="p-3 text-center font-extrabold text-amber-900 bg-amber-50">${certTitle}</td>
      <td class="p-3 text-center">
        <div class="inline-flex flex-col items-center gap-0.5">
          <span class="text-[10px] font-extrabold text-slate-600">${yearLabel}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-black border ${stagePillClass}">${escapeHtml(item.stageLabel)}</span>
        </div>
      </td>
      <td class="p-3 font-bold text-slate-800">${formatDate(item.fecha)}</td>
      <td class="p-3">
        <div class="font-bold text-slate-900">${escapeHtml(item.contratista)}</div>
        <div class="text-[11px] text-slate-500 font-normal">${escapeHtml(item.nombreObra)} - ${vivDisplay}</div>
      </td>
      <td class="p-3 text-center font-bold text-sky-700">${item.v1Pct.toFixed(2)}%</td>
      <td class="p-3 text-center font-bold text-sky-700">${item.isSingle ? '-' : item.v2Pct.toFixed(2) + '%'}</td>
      <td class="p-3 text-right font-bold text-slate-700">${formatCurrency(item.bruto)}</td>
      <td class="p-3 text-right font-extrabold text-emerald-700 bg-emerald-50">${formatCurrency(item.liquido)}</td>
      <td class="p-3 text-center">
        <button onclick="cargarCertificadoDesdeHistorial('${item.projectId}', '${item.stageKey}', '${item.certNum}')" class="btn-sm bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-2.5 py-1 rounded transition shadow-sm" title="Ver o modificar este certificado">
          <i class="fa-solid fa-folder-open mr-1"></i> Ver / Editar
        </button>
      </td>
    `;

    tbody.appendChild(tr);
  });
}

function cargarCertificadoDesdeHistorial(projId, stageKeyOrCert, maybeCertNum) {
  let stageKey = null;
  let certNum = stageKeyOrCert;
  if (maybeCertNum !== undefined) {
    stageKey = stageKeyOrCert;
    certNum = maybeCertNum;
  }
  appState.activeProjectId = projId;
  const proj = getCurrentProject();
  if (proj) {
    if (stageKey && proj.etapas && proj.etapas[stageKey]) {
      proj.activeStageKey = stageKey;
      syncActiveStageMirror(proj);
    }
    syncCertSelectorsFromActiveProject();
    uiNavState.hasActiveWork = true;
  }
  renderCertificationCascade();
  selectCert(certNum);
  switchMainSection('certificacion', 'certificado');
}

function guardarCertificadoEnHistorial() {
  if (!uiNavState.hasActiveWork) {
    alert("No hay una obra activa seleccionada para registrar en el historial.");
    return;
  }
  const proj = getCurrentProject();
  const stage = getActiveStage(proj);
  if (!proj || !stage) return;
  const activeCert = stage.selectedCertNum || 1;
  const inputFechaVal = document.getElementById('input-fecha').value;
  if (!stage.fechasCertificados) stage.fechasCertificados = {};
  stage.fechasCertificados[activeCert] = inputFechaVal;
  stage.fecha = inputFechaVal;
  syncActiveStageMirror(proj);
  saveToStorage();
  renderHistorialTable();
  const certDisplayMsg = activeCert === 'final' ? 'FINAL' : `N° ${activeCert}`;
  alert(`¡Certificado ${certDisplayMsg} (${stage.etapa || getStageLabel(stage.stageKey)}) registrado en el historial para la fecha ${formatDate(inputFechaVal)}!`);
}

// ==========================================
// INICIO — RESUMEN GENERAL DE OBRAS Y CASAS
// ==========================================

function extractHouseNumber(nombre) {
  if (!nombre) return 999;
  const match = nombre.match(/(?:VIVIENDA\s*:?\s*|CASA\s*)(\d+)/i);
  if (match) return parseInt(match[1], 10);
  return 999;
}

function calculateViviendaProgress(vivObj) {
  if (!vivObj || !vivObj.items) return { pctTotal: 0, maxCert: 1 };
  let sumWeighted = 0;
  let maxCert = 1;

  vivObj.items.forEach(item => {
    const inc = Number(item.incidencia) || 0;
    let itemTotal = 0;
    if (item.avances) {
      Object.keys(item.avances).forEach(cStr => {
        const cNum = parseInt(cStr, 10);
        const val = Number(item.avances[cStr]);
        if (!isNaN(val) && val > 0) {
          itemTotal += val;
          if (cNum > maxCert) maxCert = cNum;
        }
      });
    }
    itemTotal = Math.min(100, itemTotal);
    sumWeighted += (inc * (itemTotal / 100));
  });

  return {
    pctTotal: sumWeighted,
    maxCert: maxCert
  };
}

function calculateViviendaFinancialsInStage(proj, stage, vivKey) {
  const isSingle = !!proj.esUnaSolaVivienda;
  const isBudgetPending = !!stage.presupuestoPendiente;
  const montoPorVivienda = getEffectiveMontoPorVivienda(stage);
  const vivObj = vivKey === 'v1' ? stage.vivienda1 : stage.vivienda2;
  const prog = calculateViviendaProgress(vivObj);
  const totalCerts = getProjectTotalCerts(proj, stage.stageKey);
  const frPct = stage.fondoReparoPct ?? 5;

  // Sum matrix-derived bruto + any historical-only controlAcumulado amounts
  let brutoMatrix = 0;
  let brutoHistOnly = 0;
  let fReparoHistOnly = 0;
  let maxCert = prog.maxCert;

  for (let c = 1; c <= totalCerts; c++) {
    if (isHistoricalControlOnlyCert(proj, c, stage.stageKey)) {
      const hist = stage.controlAcumulado[c];
      const hBruto = Number(hist.bruto) || ((Number(hist.liquido) || 0) + (Number(hist.fReparo) || 0));
      const hFRep = Number(hist.fReparo) || (hBruto * (frPct / 100));
      const share = isSingle ? 1 : 0.5;
      brutoHistOnly += hBruto * share;
      fReparoHistOnly += hFRep * share;
      if (c > maxCert) maxCert = c;
    } else if (!isBudgetPending && vivObj && Array.isArray(vivObj.items)) {
      let cPct = 0;
      vivObj.items.forEach(item => {
        const inc = Number(item.incidencia) || 0;
        const av = item.avances && item.avances[c] !== undefined ? (Number(item.avances[c]) || 0) : 0;
        cPct += inc * (av / 100);
      });
      brutoMatrix += montoPorVivienda * (cPct / 100);
    }
  }

  const facturado = brutoMatrix + brutoHistOnly;
  const fondoReparo = (brutoMatrix * (frPct / 100)) + fReparoHistOnly;
  const presupuesto = isBudgetPending ? 0 : montoPorVivienda;
  const faltante = isBudgetPending ? 0 : Math.max(0, presupuesto - facturado);

  let pctAvance = prog.pctTotal;
  if (pctAvance === 0 && brutoHistOnly > 0 && presupuesto > 0) {
    pctAvance = Math.min(100, (facturado / presupuesto) * 100);
  }

  const activeCertNum = typeof stage.selectedCertNum === 'number' ? stage.selectedCertNum : 1;
  const ultimaActa = (stage.selectedCertNum === 'final' && pctAvance >= 99.99) ? 'FINAL' : Math.max(activeCertNum, maxCert);
  const estado = pctAvance >= 99.99 ? 'Terminada' : ((pctAvance > 0 || facturado > 0) ? 'En Ejecución' : 'Sin Iniciar');

  return {
    presupuesto,
    isBudgetPending,
    pctAvance,
    facturado,
    faltante,
    fondoReparo,
    ultimaActa,
    estado
  };
}

function populateInicioFilterOptions() {
  const yearSel = document.getElementById('filtroAnioInicio');
  const stageSel = document.getElementById('filtroEtapaInicio');
  if (!appState.inicioFilters) appState.inicioFilters = { anio: 'ALL', etapa: 'ALL', query: '' };

  if (yearSel) {
    const yearsSet = new Set();
    let hasUnassigned = false;
    (appState.tandasAnios || []).forEach(y => {
      const yr = parseInt(y, 10);
      if (!isNaN(yr) && yr >= 2020 && yr <= 2050) yearsSet.add(yr);
    });
    (appState.projects || []).forEach(p => {
      if (p.anioTanda !== null && p.anioTanda !== undefined && !isNaN(parseInt(p.anioTanda, 10))) {
        yearsSet.add(parseInt(p.anioTanda, 10));
      } else {
        hasUnassigned = true;
      }
    });
    const sortedYears = Array.from(yearsSet).sort((a, b) => b - a);
    const currentAnioVal = appState.inicioFilters.anio || 'ALL';

    yearSel.innerHTML = `<option value="ALL">Todos los años</option>`;
    sortedYears.forEach(yr => {
      const opt = document.createElement('option');
      opt.value = String(yr);
      opt.innerText = `Tanda ${yr}`;
      yearSel.appendChild(opt);
    });
    if (hasUnassigned || currentAnioVal === 'UNASSIGNED') {
      const optU = document.createElement('option');
      optU.value = 'UNASSIGNED';
      optU.innerText = 'Sin año asignado';
      yearSel.appendChild(optU);
    }

    const existsOpt = Array.from(yearSel.options).some(o => o.value === currentAnioVal);
    yearSel.value = existsOpt ? currentAnioVal : 'ALL';
    appState.inicioFilters.anio = yearSel.value;
  }

  if (stageSel) {
    stageSel.value = appState.inicioFilters.etapa || 'ALL';
  }
}

function onInicioFilterChange() {
  if (!appState.inicioFilters) appState.inicioFilters = { anio: 'ALL', etapa: 'ALL', query: '' };
  const yearSel = document.getElementById('filtroAnioInicio');
  const stageSel = document.getElementById('filtroEtapaInicio');
  const searchIn = document.getElementById('inputFiltroCasas');
  if (yearSel) appState.inicioFilters.anio = yearSel.value || 'ALL';
  if (stageSel) appState.inicioFilters.etapa = stageSel.value || 'ALL';
  if (searchIn) appState.inicioFilters.query = searchIn.value || '';
  renderResumenCasasTable();
}

function matchesInicioAnioFilter(proj, anioFilter) {
  if (!anioFilter || anioFilter === 'ALL') return true;
  if (anioFilter === 'UNASSIGNED') return proj.anioTanda === null || proj.anioTanda === undefined;
  return String(proj.anioTanda) === String(anioFilter);
}

function getFilteredInicioDataset() {
  populateInicioFilterOptions();
  const filters = appState.inicioFilters || { anio: 'ALL', etapa: 'ALL', query: '' };
  const anioFilter = filters.anio || 'ALL';
  const etapaFilter = filters.etapa || 'ALL';
  const query = (filters.query || '').toLowerCase().trim();

  const rows = [];
  const physicalDwellingsMap = new Map(); // key: `${proj.id}::${vivKey}`
  let etapasPendientesConfigurar = 0;
  let montosPendientes = 0;

  (appState.projects || []).forEach(proj => {
    sanitizeProjectData(proj);
    if (!matchesInicioAnioFilter(proj, anioFilter)) return;

    const isSingle = !!proj.esUnaSolaVivienda;
    const configuredKeys = getConfiguredStageKeys(proj);
    const targetStageKeys = etapaFilter === 'ALL' ? ['etapa2', 'etapa3'] : [etapaFilter];

    // Check if ficha matches query (used for pending stage counts)
    let fichaMatchedAnyRow = false;

    const vivList = [{ key: 'v1', meta: proj.viviendasMeta.v1 }];
    if (!isSingle && proj.viviendasMeta.v2) {
      vivList.push({ key: 'v2', meta: proj.viviendasMeta.v2 });
    }

    targetStageKeys.forEach(sk => {
      const stage = proj.etapas[sk];
      if (!stage) return;

      let stageHasMatchingRow = false;
      const stageLabel = stage.etapa || getStageLabel(sk);

      vivList.forEach(({ key: vivKey, meta }) => {
        const vivObj = vivKey === 'v1' ? stage.vivienda1 : stage.vivienda2;
        if (!vivObj) return;
        const fin = calculateViviendaFinancialsInStage(proj, stage, vivKey);
        const fullName = vivObj.nombre || (meta ? meta.nombre : '');
        const shortName = extractShortName(fullName);
        const mz = (meta && meta.manzana) ? meta.manzana : (parseLocationMeta(fullName).manzana || '-');
        const lote = (meta && meta.lote) ? meta.lote : (parseLocationMeta(fullName).lote || '-');
        const yearText = proj.anioTanda ? String(proj.anioTanda) : 'Sin año';

        const searchable = `${yearText} ${stageLabel} ${shortName} ${fullName} mz ${mz} lote ${lote} ${stage.contratista || ''} ${proj.nombreObra || ''}`.toLowerCase();
        if (query && !searchable.includes(query)) return;

        fichaMatchedAnyRow = true;
        stageHasMatchingRow = true;

        const rowObj = {
          projectId: proj.id,
          stageKey: sk,
          vivKey: vivKey,
          anioTanda: proj.anioTanda,
          anioDisplay: proj.anioTanda ? String(proj.anioTanda) : 'Sin asignar',
          houseNum: extractHouseNumber(fullName),
          fullName: fullName,
          shortName: shortName,
          manzana: mz || '-',
          lote: lote || '-',
          contratista: stage.contratista || 'Sin Contratista',
          etapa: stageLabel,
          ultimaActa: fin.ultimaActa,
          presupuesto: fin.presupuesto,
          isBudgetPending: fin.isBudgetPending,
          pctAvance: fin.pctAvance,
          facturado: fin.facturado,
          faltante: fin.faltante,
          fondoReparo: fin.fondoReparo,
          estado: fin.estado
        };
        rows.push(rowObj);

        const physKey = `${proj.id}::${vivKey}`;
        if (!physicalDwellingsMap.has(physKey)) {
          physicalDwellingsMap.set(physKey, {
            proj,
            vivKey,
            stagesInFilter: {}
          });
        }
        physicalDwellingsMap.get(physKey).stagesInFilter[sk] = fin;
      });

      if (stageHasMatchingRow && stage.presupuestoPendiente) {
        montosPendientes++;
      }
    });

    // Count missing/pending stages to configure for matching fichas
    if (!query || fichaMatchedAnyRow) {
      targetStageKeys.forEach(sk => {
        if (!configuredKeys.includes(sk)) {
          etapasPendientesConfigurar++;
        }
      });
    }
  });

  // Sort rows: year descending (unassigned last), houseNum asc, stageKey asc (etapa2 before etapa3)
  rows.sort((a, b) => {
    const yA = a.anioTanda !== null && a.anioTanda !== undefined ? a.anioTanda : -1;
    const yB = b.anioTanda !== null && b.anioTanda !== undefined ? b.anioTanda : -1;
    if (yB !== yA) return yB - yA;
    if (a.houseNum !== b.houseNum) return a.houseNum - b.houseNum;
    const nameCmp = a.shortName.localeCompare(b.shortName);
    if (nameCmp !== 0) return nameCmp;
    return a.stageKey.localeCompare(b.stageKey);
  });

  // Physical dwelling statuses (counted ONCE per physical house)
  let viviendasSinIniciar = 0;
  let viviendasEnEjecucion = 0;
  let viviendasTerminadas = 0;

  physicalDwellingsMap.forEach(({ proj, vivKey, stagesInFilter }) => {
    if (etapaFilter !== 'ALL') {
      const fin = stagesInFilter[etapaFilter];
      if (!fin) return;
      if (fin.estado === 'Terminada') viviendasTerminadas++;
      else if (fin.estado === 'En Ejecución') viviendasEnEjecucion++;
      else viviendasSinIniciar++;
    } else {
      // General view (both stages): Terminada ONLY when BOTH Etapa 2 and Etapa 3 are configured & >= 99.99%
      const hasE2 = !!(proj.etapas && proj.etapas.etapa2);
      const hasE3 = !!(proj.etapas && proj.etapas.etapa3);
      const finE2 = hasE2 ? (stagesInFilter.etapa2 || calculateViviendaFinancialsInStage(proj, proj.etapas.etapa2, vivKey)) : null;
      const finE3 = hasE3 ? (stagesInFilter.etapa3 || calculateViviendaFinancialsInStage(proj, proj.etapas.etapa3, vivKey)) : null;

      const e2Done = !!(finE2 && finE2.pctAvance >= 99.99);
      const e3Done = !!(finE3 && finE3.pctAvance >= 99.99);
      const anyStarted = !!((finE2 && (finE2.pctAvance > 0 || finE2.facturado > 0)) || (finE3 && (finE3.pctAvance > 0 || finE3.facturado > 0)));

      if (hasE2 && hasE3 && e2Done && e3Done) {
        viviendasTerminadas++;
      } else if (!anyStarted) {
        viviendasSinIniciar++;
      } else {
        viviendasEnEjecucion++;
      }
    }
  });

  const totalPresupuesto = rows.reduce((sum, r) => sum + r.presupuesto, 0);
  const totalFacturado = rows.reduce((sum, r) => sum + r.facturado, 0);
  const totalFaltante = rows.reduce((sum, r) => sum + r.faltante, 0);
  const totalFondoReparo = rows.reduce((sum, r) => sum + r.fondoReparo, 0);
  const avanceGlobalPct = totalPresupuesto > 0 ? Math.min(100, (totalFacturado / totalPresupuesto) * 100) : 0;
  const faltanteGlobalPct = totalPresupuesto > 0 ? Math.max(0, 100 - avanceGlobalPct) : 0;

  return {
    rows,
    filters: { anio: anioFilter, etapa: etapaFilter, query },
    kpis: {
      totalViviendasFisicas: physicalDwellingsMap.size,
      viviendasSinIniciar,
      viviendasEnEjecucion,
      viviendasTerminadas,
      totalFilas: rows.length,
      totalPresupuesto,
      totalFacturado,
      totalFaltante,
      totalFondoReparo,
      avanceGlobalPct,
      faltanteGlobalPct,
      etapasPendientesConfigurar,
      montosPendientes
    }
  };
}

function getAllCasasData() {
  return getFilteredInicioDataset().rows;
}

function getInicioFilterSummaryLabel(filters) {
  const anioLbl = filters.anio === 'ALL'
    ? 'TODOS LOS AÑOS'
    : (filters.anio === 'UNASSIGNED' ? 'SIN AÑO ASIGNADO' : `TANDA ${filters.anio}`);
  const etapaLbl = filters.etapa === 'ALL'
    ? 'TODAS LAS ETAPAS (E2 + E3)'
    : (filters.etapa === 'etapa2' ? 'ETAPA 2' : 'ETAPA 3');
  return `${anioLbl} — ${etapaLbl}`;
}

function renderResumenCasasTable() {
  const tbody = document.getElementById('resumenCasasTbody');
  const tfoot = document.getElementById('resumenCasasTfoot');
  if (!tbody) return;

  const { rows, filters, kpis } = getFilteredInicioDataset();

  // Actualizar Tarjetas KPI
  setText('kpiViviendasTotal', String(kpis.totalViviendasFisicas));
  setText('kpiTotalCasasBadge', `${kpis.totalViviendasFisicas} vivienda(s) · ${kpis.totalFilas} registro(s)`);
  setText('kpiViviendasSinIniciar', String(kpis.viviendasSinIniciar));
  setText('kpiViviendasEnEjecucion', String(kpis.viviendasEnEjecucion));
  setText('kpiViviendasTerminadas', String(kpis.viviendasTerminadas));

  setText('kpiTotalPresupuesto', formatCurrency(kpis.totalPresupuesto));
  setText('kpiAvanceGlobalPct', kpis.avanceGlobalPct.toFixed(2) + '%');

  const progressBar = document.getElementById('kpiAvanceGlobalBar');
  if (progressBar) {
    progressBar.style.width = Math.min(100, Math.max(0, kpis.avanceGlobalPct)) + '%';
  }

  setText('kpiTotalFacturado', formatCurrency(kpis.totalFacturado));
  setText('kpiTotalFacturadoPct', kpis.avanceGlobalPct.toFixed(2) + '% ejecutado');
  setText('kpiTotalFaltante', formatCurrency(kpis.totalFaltante));
  setText('kpiTotalFaltantePct', kpis.faltanteGlobalPct.toFixed(2) + '% pendiente');
  setText('kpiTotalFondoReparo', formatCurrency(kpis.totalFondoReparo));
  setText('kpiPendientesMini', `${kpis.etapasPendientesConfigurar} etapa(s) sin configurar | ${kpis.montosPendientes} monto(s) pend.`);

  // Franja de alertas pendientes
  const alertasEl = document.getElementById('inicioAlertasPendientes');
  if (alertasEl) {
    setText('kpiEtapasPendientesCount', String(kpis.etapasPendientesConfigurar));
    setText('kpiMontosPendientesCount', String(kpis.montosPendientes));
    setText('kpiEstadoReglaNota', filters.etapa === 'ALL'
      ? 'Vista general: cada vivienda física se cuenta una sola vez y figura terminada al completar Etapa 2 y Etapa 3.'
      : `Vista filtrada por ${filters.etapa === 'etapa2' ? 'Etapa 2' : 'Etapa 3'}: los estados reflejan únicamente esa etapa.`);
    if (kpis.etapasPendientesConfigurar > 0 || kpis.montosPendientes > 0 || filters.etapa === 'ALL') {
      alertasEl.classList.remove('hidden');
    } else {
      alertasEl.classList.add('hidden');
    }
  }

  // Actualizar Encabezado y KPIs del Reporte Impreso
  setText('printResumenFiltroLabel', getInicioFilterSummaryLabel(filters));
  setText('printResumenFecha', formatDate(new Date().toISOString().split('T')[0]));
  setText('printResumenViviendasCount', `${kpis.totalViviendasFisicas} (${kpis.viviendasTerminadas} term.)`);
  setText('printResumenTotalPresupuesto', formatCurrency(kpis.totalPresupuesto));
  setText('printResumenAvanceGlobalPct', kpis.avanceGlobalPct.toFixed(2) + '%');
  setText('printResumenTotalFacturado', formatCurrency(kpis.totalFacturado));
  setText('printResumenTotalFaltante', formatCurrency(kpis.totalFaltante));

  // Renderizar Tabla Interactiva
  tbody.innerHTML = '';
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="14" class="p-6 text-center text-slate-400 italic">No hay viviendas ni etapas que coincidan con el filtro seleccionado.</td></tr>`;
  } else {
    rows.forEach((casa, idx) => {
      const tr = document.createElement('tr');
      tr.className = "hover:bg-slate-50 border-b border-slate-200 transition";

      let estadoBadge = '';
      if (casa.estado === 'Terminada') {
        estadoBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300"><i class="fa-solid fa-circle-check text-[9px]"></i> Terminada</span>`;
      } else if (casa.estado === 'En Ejecución') {
        estadoBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-100 text-sky-800 border border-sky-300"><i class="fa-solid fa-person-digging text-[9px]"></i> En Ejec.</span>`;
      } else {
        estadoBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 border border-slate-300"><i class="fa-solid fa-hourglass-start text-[9px]"></i> Sin Iniciar</span>`;
      }

      const stageBadge = casa.stageKey === 'etapa2'
        ? `<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800 border border-indigo-200">Etapa 2</span>`
        : `<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">Etapa 3</span>`;

      const yearBadge = casa.anioTanda
        ? `<span class="font-extrabold text-slate-800">${casa.anioTanda}</span>`
        : `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Sin año</span>`;

      const presupuestoCell = casa.isBudgetPending
        ? `<span class="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">Pendiente</span>`
        : formatCurrency(casa.presupuesto);

      const saldoCell = casa.isBudgetPending
        ? `<span class="text-slate-400 text-[10px] italic">Pendiente</span>`
        : formatCurrency(casa.faltante);

      tr.innerHTML = `
        <td class="p-2.5 text-center font-bold text-slate-500">${idx + 1}</td>
        <td class="p-2.5 text-center">${yearBadge}</td>
        <td class="p-2.5 text-center">${stageBadge}</td>
        <td class="p-2.5 font-extrabold text-slate-900">
          <div class="font-bold text-slate-900 text-xs">${escapeHtml(casa.shortName)}</div>
          <div class="text-[10px] text-slate-400 font-normal leading-tight">${escapeHtml(casa.fullName)}</div>
        </td>
        <td class="p-2.5 text-center font-bold text-slate-700">${escapeHtml(casa.manzana)}</td>
        <td class="p-2.5 text-center font-bold text-slate-700">${escapeHtml(casa.lote)}</td>
        <td class="p-2.5 font-bold text-slate-800">${escapeHtml(casa.contratista)}</td>
        <td class="p-2.5 text-center">
          <span class="inline-block bg-amber-50 text-amber-900 border border-amber-300 rounded px-1.5 py-0.5 text-[11px] font-black">
            ${casa.ultimaActa === 'FINAL' ? 'FINAL' : 'N° ' + casa.ultimaActa}
          </span>
        </td>
        <td class="p-2.5 text-right font-bold text-slate-700 tabular-nums">${presupuestoCell}</td>
        <td class="p-2.5 text-center">
          <div class="flex items-center gap-1.5 justify-center">
            <span class="font-black text-sky-800 w-12 text-right">${casa.pctAvance.toFixed(2)}%</span>
            <div class="w-12 bg-slate-200 rounded-full h-1.5 overflow-hidden">
              <div class="h-1.5 rounded-full ${casa.pctAvance >= 99.99 ? 'bg-emerald-500' : 'bg-sky-600'}" style="width: ${Math.min(100, Math.max(0, casa.pctAvance))}%"></div>
            </div>
          </div>
        </td>
        <td class="p-2.5 text-right font-black text-emerald-700 bg-emerald-50/40 tabular-nums">${formatCurrency(casa.facturado)}</td>
        <td class="p-2.5 text-right font-black text-rose-700 tabular-nums">${saldoCell}</td>
        <td class="p-2.5 text-center">${estadoBadge}</td>
        <td class="p-2.5 text-center">
          <button onclick="goToHouseStage('${casa.projectId}', '${casa.stageKey}', '${casa.vivKey}')" class="btn-sm bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-md transition shadow-sm inline-flex items-center gap-1" title="Abrir vivienda en ${escapeHtml(casa.etapa)}">
            <i class="fa-solid fa-folder-open"></i> Abrir
          </button>
        </td>
      `;

      tbody.appendChild(tr);
    });
  }

  // Footer interactivo
  if (tfoot) {
    tfoot.innerHTML = `
      <tr class="bg-slate-900 text-white font-extrabold text-xs border-t-2 border-slate-950">
        <td colspan="8" class="p-3 text-right tracking-wider uppercase">TOTALES SELECCIÓN (${kpis.totalViviendasFisicas} VIVIENDAS FÍSICAS · ${kpis.totalFilas} FILAS):</td>
        <td class="p-3 text-right tabular-nums text-slate-100">${formatCurrency(kpis.totalPresupuesto)}</td>
        <td class="p-3 text-center tabular-nums text-sky-300 font-black">${kpis.avanceGlobalPct.toFixed(2)}%</td>
        <td class="p-3 text-right tabular-nums text-emerald-300 font-black">${formatCurrency(kpis.totalFacturado)}</td>
        <td class="p-3 text-right tabular-nums text-amber-300 font-black">${formatCurrency(kpis.totalFaltante)}</td>
        <td colspan="2" class="p-3 text-center text-[10px] text-amber-200 font-bold">F. Rep: ${formatCurrency(kpis.totalFondoReparo)}</td>
      </tr>
    `;
  }

  // Renderizar Tabla Impresa
  const printTbody = document.getElementById('printResumenCasasTbody');
  const printTfoot = document.getElementById('printResumenCasasTfoot');
  if (printTbody) {
    printTbody.innerHTML = '';
    rows.forEach((casa, idx) => {
      const tr = document.createElement('tr');
      tr.className = `border-b border-slate-300 ${idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}`;
      tr.innerHTML = `
        <td class="p-1.5 text-center font-bold text-slate-500 border-r border-slate-300">${idx + 1}</td>
        <td class="p-1.5 text-center font-bold border-r border-slate-300">${casa.anioTanda || 'S/A'}</td>
        <td class="p-1.5 text-center font-bold border-r border-slate-300">${escapeHtml(casa.etapa)}</td>
        <td class="p-1.5 font-bold text-slate-900 border-r border-slate-300">
          <strong class="font-extrabold text-[10.5px] block">${escapeHtml(casa.shortName)}</strong>
          <span class="text-[9px] text-slate-500 font-normal block leading-tight">Mz ${escapeHtml(casa.manzana)} · Lote ${escapeHtml(casa.lote)}</span>
        </td>
        <td class="p-1.5 font-bold text-slate-800 border-r border-slate-300">${escapeHtml(casa.contratista)}</td>
        <td class="p-1.5 text-center font-extrabold text-amber-900 border-r border-slate-300">${casa.ultimaActa === 'FINAL' ? 'FINAL' : 'N° ' + casa.ultimaActa}</td>
        <td class="p-1.5 text-right font-semibold border-r border-slate-300">${casa.isBudgetPending ? 'Pendiente' : formatCurrency(casa.presupuesto)}</td>
        <td class="p-1.5 text-center font-black text-sky-900 bg-sky-50/80 border-r border-slate-300">${casa.pctAvance.toFixed(2)}%</td>
        <td class="p-1.5 text-right font-extrabold text-emerald-900 border-r border-slate-300">${formatCurrency(casa.facturado)}</td>
        <td class="p-1.5 text-right font-bold text-slate-800 border-r border-slate-300">${casa.isBudgetPending ? 'Pendiente' : formatCurrency(casa.faltante)}</td>
        <td class="p-1.5 text-right font-bold text-amber-900">${formatCurrency(casa.fondoReparo)}</td>
      `;
      printTbody.appendChild(tr);
    });
  }

  if (printTfoot) {
    printTfoot.innerHTML = `
      <tr class="bg-slate-100 font-black text-[10.5px] border-t-2 border-slate-900 text-slate-900">
        <td colspan="6" class="p-1.5 text-right uppercase tracking-wider border-r border-slate-400">TOTALES (${kpis.totalViviendasFisicas} VIVIENDAS FÍSICAS):</td>
        <td class="p-1.5 text-right font-black border-r border-slate-400">${formatCurrency(kpis.totalPresupuesto)}</td>
        <td class="p-1.5 text-center font-black bg-sky-100 text-sky-950 border-r border-slate-400">${kpis.avanceGlobalPct.toFixed(2)}%</td>
        <td class="p-1.5 text-right font-black text-emerald-950 border-r border-slate-400">${formatCurrency(kpis.totalFacturado)}</td>
        <td class="p-1.5 text-right font-black text-amber-950 border-r border-slate-400">${formatCurrency(kpis.totalFaltante)}</td>
        <td class="p-1.5 text-right font-black text-amber-950">${formatCurrency(kpis.totalFondoReparo)}</td>
      </tr>
    `;
  }
}

function filtrarTablaResumenCasas(query) {
  if (!appState.inicioFilters) appState.inicioFilters = { anio: 'ALL', etapa: 'ALL', query: '' };
  appState.inicioFilters.query = query || '';
  renderResumenCasasTable();
}

function goToHouseStage(projId, stageKey, vivKey) {
  appState.activeProjectId = projId;
  const proj = getCurrentProject();
  if (proj && stageKey && proj.etapas && proj.etapas[stageKey]) {
    proj.activeStageKey = stageKey;
    syncActiveStageMirror(proj);
  }
  syncCertSelectorsFromActiveProject();
  uiNavState.hasActiveWork = true;
  const targetViv = (proj && proj.esUnaSolaVivienda) ? 'vivienda1' : (vivKey === 'v2' ? 'vivienda2' : 'vivienda1');
  saveToStorage();
  switchMainSection('certificacion', targetViv);
}

function goToHouseProject(projId, vivKey) {
  const proj = appState.projects.find(p => p.id === projId);
  const sk = proj ? (proj.activeStageKey || 'etapa3') : 'etapa3';
  goToHouseStage(projId, sk, vivKey);
}

function exportResumenCasasPDF() {
  flushPendingInputs();
  updateCalculations();
  saveToStorage();
  renderResumenCasasTable();
  const elementId = 'printResumenCasasArea';
  const element = document.getElementById(elementId);
  if (!element) {
    alert("No se encontró el reporte para generar el PDF.");
    return;
  }

  const filters = appState.inicioFilters || { anio: 'ALL', etapa: 'ALL' };
  const tagAnio = filters.anio === 'ALL' ? 'TODOS' : filters.anio;
  const tagEtapa = filters.etapa === 'ALL' ? 'E2_E3' : filters.etapa.toUpperCase();
  const filename = `INFORME_EJECUTIVO_PLAN_MUVI_${tagAnio}_${tagEtapa}.pdf`;

  window.scrollTo(0, 0);

  const opt = {
    margin: [4, 4, 4, 4],
    filename: filename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      logging: false,
      scrollX: 0,
      scrollY: 0,
      onclone: (clonedDoc) => {
        const target = clonedDoc.getElementById(elementId);
        if (target) {
          let parent = target.parentElement;
          while (parent && parent !== clonedDoc.body) {
            if (parent.classList && parent.classList.contains('hidden')) {
              parent.classList.remove('hidden');
              parent.style.display = 'block';
            }
            parent = parent.parentElement;
          }
          target.style.margin = '0';
          target.style.pageBreakBefore = 'avoid';
          target.style.breakBefore = 'avoid';
          target.style.padding = '14px';
          target.style.width = '1060px';
          target.style.maxWidth = 'none';
          target.style.boxSizing = 'border-box';
          target.style.boxShadow = 'none';
          target.style.border = 'none';

          const gradientBar = target.querySelector('.brand-gradient-bar');
          if (gradientBar) {
            gradientBar.style.marginLeft = '-14px';
            gradientBar.style.marginRight = '-14px';
            gradientBar.style.marginTop = '-14px';
          }

          const overflows = target.querySelectorAll('.overflow-x-auto');
          overflows.forEach(o => {
            o.style.overflow = 'visible';
            o.style.width = '100%';
          });
        }
      }
    },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
  };

  const originalTitle = document.title;
  document.title = filename.replace('.pdf', '');

  if (typeof html2pdf !== 'undefined') {
    html2pdf().set(opt).from(element).save().then(() => {
      document.title = originalTitle;
    }).catch(err => {
      console.error("Error al exportar PDF:", err);
      document.title = originalTitle;
      alert("Se abrirá la ventana de impresión para guardar como PDF.");
      window.print();
    });
  } else {
    document.title = originalTitle;
    window.print();
  }
}

function exportResumenCasasExcel() {
  flushPendingInputs();
  saveToStorage();
  if (typeof XLSX === 'undefined') {
    alert("La librería de exportación a Excel no está disponible.");
    return;
  }

  const { rows, filters, kpis } = getFilteredInicioDataset();
  if (rows.length === 0) {
    alert("No hay viviendas en la selección actual para exportar.");
    return;
  }

  const aoa = [
    ["MUNICIPALIDAD DE ONCATIVO - SECRETARÍA DE INFRAESTRUCTURA Y AMBIENTE"],
    [`INFORME EJECUTIVO DE AVANCE DE OBRAS - PLAN MUVI (${getInicioFilterSummaryLabel(filters)})`],
    [`Fecha de emisión: ${formatDate(new Date().toISOString().split('T')[0])} | Viviendas físicas: ${kpis.totalViviendasFisicas} (Sin iniciar: ${kpis.viviendasSinIniciar}, En ejecución: ${kpis.viviendasEnEjecucion}, Terminadas: ${kpis.viviendasTerminadas})`],
    [],
    [
      "N°",
      "Año Tanda",
      "Etapa",
      "Vivienda",
      "Manzana",
      "Lote",
      "Contratista",
      "Última Acta",
      "Presupuesto ($)",
      "% Avance Físico",
      "Bruto Certificado ($)",
      "Saldo por Certificar ($)",
      "Fondo Reparo ($)",
      "Estado"
    ]
  ];

  rows.forEach((c, idx) => {
    aoa.push([
      idx + 1,
      c.anioTanda || 'Sin asignar',
      c.etapa,
      c.shortName,
      c.manzana,
      c.lote,
      c.contratista,
      c.ultimaActa === 'FINAL' ? 'FINAL' : `Acta N° ${c.ultimaActa}`,
      c.isBudgetPending ? 'Pendiente' : c.presupuesto,
      `${c.pctAvance.toFixed(2)}%`,
      c.facturado,
      c.isBudgetPending ? 'Pendiente' : c.faltante,
      c.fondoReparo,
      c.estado
    ]);
  });

  aoa.push([]);
  aoa.push([
    `TOTALES (${kpis.totalViviendasFisicas} VIV. FÍSICAS)`,
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    kpis.totalPresupuesto,
    `${kpis.avanceGlobalPct.toFixed(2)}%`,
    kpis.totalFacturado,
    kpis.totalFaltante,
    kpis.totalFondoReparo,
    `${kpis.etapasPendientesConfigurar} etapas pend. / ${kpis.montosPendientes} montos pend.`
  ]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 6 }, { wch: 12 }, { wch: 12 }, { wch: 18 }, { wch: 10 }, { wch: 10 },
    { wch: 24 }, { wch: 12 }, { wch: 20 }, { wch: 16 }, { wch: 20 }, { wch: 20 },
    { wch: 18 }, { wch: 16 }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Resumen Plan MUVI");

  const filename = `RESUMEN_PLAN_MUVI_${filters.anio}_${filters.etapa}_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(wb, filename);
}

