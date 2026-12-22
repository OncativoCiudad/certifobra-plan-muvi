/**
 * CertifObra - Plan MUVI (Municipalidad de Oncativo)
 * Integración en la nube con Supabase (Auth + Postgres RLS + Storage privado para croquis)
 * + Importación guiada de respaldo JSON con vista previa, progreso y verificación en la nube
 */
(function () {
  const SUPABASE_URL = 'https://hpparxakgsovusdzhufs.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_XESyDLCn6wegBRjRS_tjSg_R2N1DMjt';
  const DEFAULT_WORKSPACE_ID = 'plan_muvi_oncativo';
  const CROQUIS_BUCKET = 'croquis';
  const STORAGE_REF_PREFIX = 'storage://croquis/';

  const WORKSPACE_ID = (() => {
    try {
      const p = new URLSearchParams(window.location.search).get('workspace');
      if (p && /^[a-z0-9_-]{3,40}$/i.test(p.trim())) return p.trim().toLowerCase();
    } catch (_) {}
    return DEFAULT_WORKSPACE_ID;
  })();

  let sbClient = null;
  let currentSession = null;
  let currentAccess = null; // { authorized, email, role, full_name }
  let cloudRevision = 0; // 0 = espacio todavía vacío en la nube
  let syncReady = false;
  let isSyncing = false;
  let pendingCloudSave = false;
  let cloudSaveTimer = null;

  // Estado del asistente de importación JSON a la nube
  let importDraft = null; // { fileName, normalizedState, summary, uniqueCroquisDataUrls }
  let importExistingCloudMeta = null; // { exists, revision, projectCount, updated_at, updated_by_email }
  let importInProgress = false;

  // Caché en memoria: ref ("storage://croquis/<hash>.png") <-> dataURL
  const refToDataUrl = new Map();
  const dataUrlToRef = new Map();
  const uploadedPaths = new Set();

  function getClient() {
    if (sbClient) return sbClient;
    if (typeof window.supabase !== 'undefined' && typeof window.supabase.createClient === 'function') {
      sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
      return sbClient;
    }
    return null;
  }

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showAuthOverlay(mode = 'login', message = '', isError = false) {
    const overlay = document.getElementById('cloudAuthOverlay');
    const loadingBox = document.getElementById('cloudAuthLoading');
    const formBox = document.getElementById('cloudAuthFormContainer');
    const msgEl = document.getElementById('cloudAuthMessage');
    if (!overlay) return;

    overlay.classList.remove('hidden');
    if (mode === 'loading') {
      if (loadingBox) loadingBox.classList.remove('hidden');
      if (formBox) formBox.classList.add('hidden');
    } else {
      if (loadingBox) loadingBox.classList.add('hidden');
      if (formBox) formBox.classList.remove('hidden');
      switchCloudAuthTab(mode === 'signup' ? 'signup' : 'login');
    }

    if (msgEl) {
      if (message) {
        msgEl.textContent = message;
        msgEl.className = isError
          ? 'text-xs font-semibold rounded-lg p-3 bg-rose-50 border border-rose-200 text-rose-800'
          : 'text-xs font-semibold rounded-lg p-3 bg-emerald-50 border border-emerald-200 text-emerald-800';
        msgEl.classList.remove('hidden');
      } else {
        msgEl.classList.add('hidden');
        msgEl.textContent = '';
      }
    }
  }

  function hideAuthOverlay() {
    const overlay = document.getElementById('cloudAuthOverlay');
    if (overlay) overlay.classList.add('hidden');
  }

  function switchCloudAuthTab(tab) {
    const isSignup = tab === 'signup';
    const tabLogin = document.getElementById('cloudTabLogin');
    const tabSignup = document.getElementById('cloudTabSignup');
    const confirmWrap = document.getElementById('cloudAuthConfirmWrap');
    const confirmInput = document.getElementById('cloudAuthPasswordConfirm');
    const submitBtnLabel = document.getElementById('cloudAuthSubmitLabel');
    const forgotBtn = document.getElementById('cloudAuthForgotBtn');
    const modeInput = document.getElementById('cloudAuthMode');
    const helperEl = document.getElementById('cloudAuthHelperText');

    if (modeInput) modeInput.value = isSignup ? 'signup' : 'login';
    if (tabLogin) {
      tabLogin.className = !isSignup
        ? 'flex-1 py-2 text-xs font-bold rounded-lg bg-slate-900 text-white shadow transition'
        : 'flex-1 py-2 text-xs font-bold rounded-lg text-slate-600 hover:bg-slate-200/70 transition';
    }
    if (tabSignup) {
      tabSignup.className = isSignup
        ? 'flex-1 py-2 text-xs font-bold rounded-lg bg-amber-600 text-white shadow transition'
        : 'flex-1 py-2 text-xs font-bold rounded-lg text-slate-600 hover:bg-slate-200/70 transition';
    }
    if (confirmWrap) confirmWrap.classList.toggle('hidden', !isSignup);
    if (confirmInput) confirmInput.required = isSignup;
    if (forgotBtn) forgotBtn.classList.toggle('hidden', isSignup);
    if (submitBtnLabel) {
      submitBtnLabel.textContent = isSignup ? 'Crear mi contraseña y activar cuenta' : 'Ingresar a CertifObra';
    }
    if (helperEl) {
      helperEl.textContent = isSignup
        ? 'Solo pueden acceder los correos autorizados por el administrador. Te llegará un correo de confirmación para activar tu contraseña.'
        : 'Ingresá con tu correo autorizado y contraseña para sincronizar tus obras en cualquier computadora.';
    }
  }

  function updateCloudHeaderUI(statusState = 'idle', detailText = '') {
    const btn = document.getElementById('btnCloudAccountMenu');
    const emailLabel = document.getElementById('cloudMenuUserEmail');
    const roleLabel = document.getElementById('cloudMenuUserRole');
    const statusLabel = document.getElementById('cloudMenuSyncStatus');
    const teamBtn = document.getElementById('btnOpenCloudTeamModal');
    const importMenuBtn = document.getElementById('btnOpenCloudImportMenu');
    const saveBadge = document.getElementById('saveStatusIndicator');
    const wsBadge = document.getElementById('cloudWorkspaceBadge');

    const isAdmin = !!(currentAccess && currentAccess.authorized && currentAccess.role === 'admin');

    if (btn) {
      if (currentAccess && currentAccess.authorized) {
        btn.classList.remove('hidden');
        btn.title = `Conectado en la nube: ${currentAccess.email}${cloudRevision ? ' (Rev. ' + cloudRevision + ')' : ''}`;
      } else {
        btn.classList.add('hidden');
      }
    }

    if (wsBadge) {
      if (WORKSPACE_ID !== DEFAULT_WORKSPACE_ID) {
        wsBadge.textContent = `Espacio aislado: ${WORKSPACE_ID}`;
        wsBadge.classList.remove('hidden');
      } else {
        wsBadge.classList.add('hidden');
      }
    }

    if (emailLabel && currentAccess) emailLabel.textContent = currentAccess.email || '—';
    if (roleLabel && currentAccess) {
      roleLabel.textContent = isAdmin ? 'Administrador' : 'Editor autorizado';
    }
    if (teamBtn) teamBtn.classList.toggle('hidden', !isAdmin);
    if (importMenuBtn) importMenuBtn.classList.toggle('hidden', !isAdmin);

    if (statusLabel) {
      if (statusState === 'syncing') statusLabel.textContent = 'Sincronizando con la nube…';
      else if (statusState === 'synced') statusLabel.textContent = `Sincronizado · Rev. ${cloudRevision}${detailText ? ' (' + detailText + ')' : ''}`;
      else if (statusState === 'empty_cloud') statusLabel.textContent = 'Base en la nube vacía (lista para inicializar)';
      else if (statusState === 'conflict') statusLabel.textContent = 'Conflicto de versión detectado';
      else if (statusState === 'error') statusLabel.textContent = detailText || 'Error de sincronización';
      else statusLabel.textContent = cloudRevision ? `Nube activa · Rev. ${cloudRevision}` : 'Conectado';
    }

    if (saveBadge && currentAccess && currentAccess.authorized) {
      if (statusState === 'syncing') {
        saveBadge.className = 'hidden sm:flex items-center gap-1 bg-sky-950/80 border border-sky-500/50 text-sky-200 text-[11px] px-2 py-1.5 rounded-lg font-medium shadow-inner whitespace-nowrap';
        saveBadge.innerHTML = `<i class="fa-solid fa-cloud-arrow-up animate-pulse text-sky-400"></i><span id="saveStatusText">Sincronizando…</span>`;
      } else if (statusState === 'synced') {
        const now = new Date();
        const t = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        saveBadge.className = 'hidden sm:flex items-center gap-1 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[11px] px-2 py-1.5 rounded-lg font-medium shadow-inner whitespace-nowrap';
        saveBadge.innerHTML = `<i class="fa-solid fa-cloud text-emerald-400"></i><span id="saveStatusText">Nube ${t}</span>`;
      } else if (statusState === 'empty_cloud') {
        saveBadge.className = 'hidden sm:flex items-center gap-1 bg-sky-950/80 border border-sky-500/50 text-sky-200 text-[11px] px-2 py-1.5 rounded-lg font-medium shadow-inner whitespace-nowrap';
        saveBadge.innerHTML = `<i class="fa-solid fa-cloud text-sky-400"></i><span id="saveStatusText">Nube lista</span>`;
      } else if (statusState === 'conflict') {
        saveBadge.className = 'hidden sm:flex items-center gap-1 bg-amber-950/90 border border-amber-500/60 text-amber-200 text-[11px] px-2 py-1.5 rounded-lg font-medium shadow-inner whitespace-nowrap';
        saveBadge.innerHTML = `<i class="fa-solid fa-triangle-exclamation text-amber-400"></i><span id="saveStatusText">Conflicto</span>`;
      } else if (statusState === 'error') {
        saveBadge.className = 'hidden sm:flex items-center gap-1 bg-rose-950/80 border border-rose-500/50 text-rose-200 text-[11px] px-2 py-1.5 rounded-lg font-medium shadow-inner whitespace-nowrap';
        saveBadge.innerHTML = `<i class="fa-solid fa-cloud-slash text-rose-400"></i><span id="saveStatusText">Error nube</span>`;
      }
    }
  }

  function toggleFirstSyncBanner(show) {
    const banner = document.getElementById('cloudFirstSyncBanner');
    if (!banner) return;
    const isAdmin = !!(currentAccess && currentAccess.authorized && currentAccess.role === 'admin');
    banner.classList.toggle('hidden', !(show && isAdmin));
  }

  // ==========================================
  // CROQUIS STORAGE (DEDUPLICADO POR SHA-256)
  // ==========================================
  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(str);
      const hashBuf = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
    }
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0') + str.length.toString(16));
  }

  function dataUrlToBlob(dataUrl) {
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
    if (!match) return null;
    const mime = match[1];
    const b64 = match[2];
    const binStr = atob(b64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : (mime.includes('webp') ? 'webp' : 'png');
    return { blob: new Blob([bytes], { type: mime }), mime, ext };
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function uploadCroquisDataUrl(dataUrl, strictMode = false) {
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      return dataUrl;
    }
    if (dataUrlToRef.has(dataUrl)) {
      return dataUrlToRef.get(dataUrl);
    }
    const parsed = dataUrlToBlob(dataUrl);
    if (!parsed) {
      if (strictMode) throw new Error('Uno de los croquis del respaldo tiene un formato de imagen inválido.');
      return dataUrl;
    }

    const hash = await sha256Hex(dataUrl);
    const wsPrefix = WORKSPACE_ID === DEFAULT_WORKSPACE_ID ? '' : `${WORKSPACE_ID}/`;
    const filePath = `${wsPrefix}${hash}.${parsed.ext}`;
    const ref = `${STORAGE_REF_PREFIX}${filePath}`;

    if (!uploadedPaths.has(filePath)) {
      const client = getClient();
      const { error } = await client.storage.from(CROQUIS_BUCKET).upload(filePath, parsed.blob, {
        contentType: parsed.mime,
        upsert: true
      });
      if (error) {
        if (strictMode) {
          throw new Error(`Error al subir croquis (${filePath}) a Supabase Storage: ${error.message}`);
        }
        console.warn('No se pudo subir croquis a Storage:', error.message);
        return dataUrl;
      }
      uploadedPaths.add(filePath);
    }

    dataUrlToRef.set(dataUrl, ref);
    refToDataUrl.set(ref, dataUrl);
    return ref;
  }

  async function downloadCroquisRef(ref) {
    if (!ref || typeof ref !== 'string' || !ref.startsWith(STORAGE_REF_PREFIX)) {
      return ref;
    }
    if (refToDataUrl.has(ref)) {
      return refToDataUrl.get(ref);
    }
    const filePath = ref.slice(STORAGE_REF_PREFIX.length);
    const client = getClient();
    const { data, error } = await client.storage.from(CROQUIS_BUCKET).download(filePath);
    if (error || !data) {
      console.warn('No se pudo descargar croquis desde Storage:', filePath, error);
      return null;
    }
    const dataUrl = await blobToDataUrl(data);
    refToDataUrl.set(ref, dataUrl);
    dataUrlToRef.set(dataUrl, ref);
    uploadedPaths.add(filePath);
    return dataUrl;
  }

  async function dehydrateStateForCloud(rawState, onProgress = null, strictMode = false) {
    const clone = JSON.parse(JSON.stringify(rawState));
    if (!clone || !Array.isArray(clone.projects)) return clone;

    // 1. Recolectar todas las imágenes data:image/* únicas
    const uniqueImages = [];
    const seen = new Set();
    const registerImg = (val) => {
      if (typeof val === 'string' && val.startsWith('data:image/') && val.length > 50 && !seen.has(val)) {
        seen.add(val);
        uniqueImages.push(val);
      }
    };

    for (const p of clone.projects) {
      registerImg(p.croquisGeneralImg);
      registerImg(p.croquisImg);
      if (p.croquisImgs && typeof p.croquisImgs === 'object') Object.values(p.croquisImgs).forEach(registerImg);
      if (p.etapas && typeof p.etapas === 'object') {
        Object.values(p.etapas).forEach(st => {
          if (!st) return;
          registerImg(st.croquisImg);
          if (st.croquisImgs && typeof st.croquisImgs === 'object') Object.values(st.croquisImgs).forEach(registerImg);
        });
      }
    }

    // 2. Subir imágenes únicas con progreso reportado
    const totalImgs = uniqueImages.length;
    for (let i = 0; i < totalImgs; i++) {
      if (typeof onProgress === 'function') {
        onProgress(i + 1, totalImgs);
      }
      await uploadCroquisDataUrl(uniqueImages[i], strictMode);
    }

    // 3. Reemplazar dataURLs por referencias storage://croquis/...
    const swap = (val) => (typeof val === 'string' && dataUrlToRef.has(val)) ? dataUrlToRef.get(val) : val;

    for (const p of clone.projects) {
      if (p.croquisGeneralImg) p.croquisGeneralImg = swap(p.croquisGeneralImg);
      if (p.croquisImg) p.croquisImg = swap(p.croquisImg);
      if (p.croquisImgs && typeof p.croquisImgs === 'object') {
        for (const k of Object.keys(p.croquisImgs)) {
          p.croquisImgs[k] = swap(p.croquisImgs[k]);
        }
      }
      if (p.etapas && typeof p.etapas === 'object') {
        for (const sk of Object.keys(p.etapas)) {
          const st = p.etapas[sk];
          if (!st) continue;
          if (st.croquisImg) st.croquisImg = swap(st.croquisImg);
          if (st.croquisImgs && typeof st.croquisImgs === 'object') {
            for (const k of Object.keys(st.croquisImgs)) {
              st.croquisImgs[k] = swap(st.croquisImgs[k]);
            }
          }
        }
      }
    }
    return clone;
  }

  async function hydrateStateFromCloud(cloudState) {
    const clone = JSON.parse(JSON.stringify(cloudState));
    if (!clone || !Array.isArray(clone.projects)) return clone;

    const uniqueRefs = new Set();
    const collect = (val) => {
      if (typeof val === 'string' && val.startsWith(STORAGE_REF_PREFIX)) uniqueRefs.add(val);
    };

    for (const p of clone.projects) {
      collect(p.croquisGeneralImg);
      collect(p.croquisImg);
      if (p.croquisImgs) Object.values(p.croquisImgs).forEach(collect);
      if (p.etapas) {
        Object.values(p.etapas).forEach(st => {
          if (!st) return;
          collect(st.croquisImg);
          if (st.croquisImgs) Object.values(st.croquisImgs).forEach(collect);
        });
      }
    }

    await Promise.all(Array.from(uniqueRefs).map(ref => downloadCroquisRef(ref)));

    const replace = (val) => (typeof val === 'string' && val.startsWith(STORAGE_REF_PREFIX)) ? (refToDataUrl.get(val) || null) : val;

    for (const p of clone.projects) {
      if (p.croquisGeneralImg) p.croquisGeneralImg = replace(p.croquisGeneralImg);
      if (p.croquisImg) p.croquisImg = replace(p.croquisImg);
      if (p.croquisImgs) {
        for (const k of Object.keys(p.croquisImgs)) {
          p.croquisImgs[k] = replace(p.croquisImgs[k]);
        }
      }
      if (p.etapas) {
        for (const sk of Object.keys(p.etapas)) {
          const st = p.etapas[sk];
          if (!st) continue;
          if (st.croquisImg) st.croquisImg = replace(st.croquisImg);
          if (st.croquisImgs) {
            for (const k of Object.keys(st.croquisImgs)) {
              st.croquisImgs[k] = replace(st.croquisImgs[k]);
            }
          }
        }
      }
    }
    return clone;
  }

  // ==========================================
  // SINCRONIZACIÓN CON POSTGRES
  // ==========================================
  async function fetchCloudWorkspaceMeta() {
    const client = getClient();
    if (!client || !currentAccess || !currentAccess.authorized) return { exists: false, revision: 0, projectCount: 0 };
    const { data, error } = await client
      .from('certifobra_workspace')
      .select('workspace_id, state_json, revision, updated_at, updated_by_email')
      .eq('workspace_id', WORKSPACE_ID)
      .maybeSingle();

    if (error) throw error;
    if (!data || !data.state_json) {
      return { exists: false, revision: 0, projectCount: 0, updated_at: null, updated_by_email: null };
    }
    const projectsArr = Array.isArray(data.state_json.projects) ? data.state_json.projects : [];
    return {
      exists: true,
      revision: Number(data.revision) || 1,
      projectCount: projectsArr.length,
      updated_at: data.updated_at,
      updated_by_email: data.updated_by_email
    };
  }

  async function pullWorkspaceFromCloud(showAlertOnSuccess = false) {
    const client = getClient();
    if (!client || !currentAccess || !currentAccess.authorized) return { ok: false };

    updateCloudHeaderUI('syncing');
    const { data, error } = await client
      .from('certifobra_workspace')
      .select('workspace_id, state_json, revision, updated_at, updated_by_email')
      .eq('workspace_id', WORKSPACE_ID)
      .maybeSingle();

    if (error) {
      console.error('Error al leer workspace de la nube:', error);
      updateCloudHeaderUI('error', 'No se pudo leer la nube');
      return { ok: false, error };
    }

    if (!data || !data.state_json || !Array.isArray(data.state_json.projects) || data.state_json.projects.length === 0) {
      cloudRevision = (data && Number(data.revision)) ? Number(data.revision) : 0;
      syncReady = true; // Permite crear obras nuevas o inicializar desde respaldo JSON
      toggleFirstSyncBanner(true);
      updateCloudHeaderUI('empty_cloud');
      return { ok: true, empty: true };
    }

    toggleFirstSyncBanner(false);
    const hydrated = await hydrateStateFromCloud(data.state_json);
    const validated = (typeof validateAndNormalizeBackupState === 'function')
      ? validateAndNormalizeBackupState(hydrated)
      : { ok: true, state: hydrated };

    if (!validated.ok) {
      console.error('Estado en la nube inválido:', validated.error);
      updateCloudHeaderUI('error', 'Datos en nube inválidos');
      return { ok: false, error: validated.error };
    }

    cloudRevision = Number(data.revision) || 1;
    syncReady = true;

    if (typeof window.applyCloudStateToApp === 'function') {
      window.applyCloudStateToApp(validated.state);
    }
    updateCloudHeaderUI('synced');
    if (showAlertOnSuccess) {
      alert(`¡Datos actualizados desde la nube (Revisión ${cloudRevision})!`);
    }
    return { ok: true, empty: false, revision: cloudRevision };
  }

  async function pushWorkspaceToCloud(force = false) {
    const client = getClient();
    if (!client || !currentAccess || !currentAccess.authorized) return { ok: false };
    if (isSyncing) {
      pendingCloudSave = true;
      return { ok: false, queued: true };
    }

    isSyncing = true;
    pendingCloudSave = false;
    updateCloudHeaderUI('syncing');

    try {
      const snapshot = (typeof appState !== 'undefined') ? appState : null;
      if (!snapshot || !Array.isArray(snapshot.projects)) {
        isSyncing = false;
        return { ok: false };
      }
      // No guardar automáticamente un estado vacío sobre una nube todavía vacía
      if (!force && cloudRevision === 0 && snapshot.projects.length === 0) {
        isSyncing = false;
        return { ok: false, skippedEmpty: true };
      }

      const dehydrated = await dehydrateStateForCloud(snapshot, null, false);
      const expectedRev = force ? null : cloudRevision;

      const { data, error } = await client.rpc('save_certifobra_workspace', {
        p_workspace_id: WORKSPACE_ID,
        p_expected_revision: expectedRev,
        p_state_json: dehydrated,
        p_force: !!force
      });

      if (error) {
        console.error('Error al guardar en Supabase:', error);
        updateCloudHeaderUI('error', error.message);
        return { ok: false, error };
      }

      if (data && data.conflict) {
        updateCloudHeaderUI('conflict');
        openCloudConflictModal(data);
        return { ok: false, conflict: true, info: data };
      }

      if (data && data.ok) {
        cloudRevision = Number(data.revision) || (cloudRevision + 1);
        syncReady = true;
        toggleFirstSyncBanner(false);
        updateCloudHeaderUI('synced');
        return { ok: true, revision: cloudRevision };
      }

      return { ok: false };
    } catch (err) {
      console.error('Excepción al sincronizar con la nube:', err);
      updateCloudHeaderUI('error', 'Sin conexión');
      return { ok: false, error: err };
    } finally {
      isSyncing = false;
      if (pendingCloudSave && syncReady) {
        pendingCloudSave = false;
        scheduleCloudSave(600);
      }
    }
  }

  function scheduleCloudSave(delayMs = 1200) {
    if (!syncReady || !currentAccess || !currentAccess.authorized) return;
    if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => {
      cloudSaveTimer = null;
      pushWorkspaceToCloud(false);
    }, delayMs);
  }

  async function flushCloudSaveNow(force = false) {
    if (!currentAccess || !currentAccess.authorized) return { ok: false };
    if (!syncReady && !force) return { ok: false };
    if (cloudSaveTimer) {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = null;
    }
    return await pushWorkspaceToCloud(force);
  }

  // ==========================================
  // ASISTENTE GUIADO DE IMPORTACIÓN JSON A LA NUBE (ADMIN)
  // ==========================================
  function analyzeNormalizedStateForPreview(state) {
    const projects = Array.isArray(state.projects) ? state.projects : [];
    let totalViviendas = 0;
    let countE2 = 0;
    let countE3 = 0;
    let totalCerts = 0;
    let totalCroquisRefs = 0;
    const uniqueImgSet = new Set();
    const yearsSet = new Set();
    let hasUnassigned = false;
    const rows = [];

    const countImg = (val) => {
      if (typeof val === 'string' && val.length > 50 && (val.startsWith('data:image/') || val.startsWith(STORAGE_REF_PREFIX))) {
        totalCroquisRefs++;
        uniqueImgSet.add(val);
        return 1;
      }
      return 0;
    };

    projects.forEach(p => {
      if (typeof sanitizeProjectData === 'function') sanitizeProjectData(p);
      const isSingle = !!p.esUnaSolaVivienda;
      totalViviendas += isSingle ? 1 : 2;
      if (p.anioTanda !== null && p.anioTanda !== undefined && !isNaN(parseInt(p.anioTanda, 10))) {
        yearsSet.add(String(parseInt(p.anioTanda, 10)));
      } else {
        hasUnassigned = true;
      }

      let pCroquis = countImg(p.croquisGeneralImg);
      const stageList = [];
      let pCerts = 0;

      ['etapa2', 'etapa3'].forEach(sk => {
        const st = p.etapas && p.etapas[sk];
        if (!st) return;
        if (sk === 'etapa2') countE2++;
        if (sk === 'etapa3') countE3++;
        stageList.push(sk === 'etapa2' ? 'Etapa 2' : 'Etapa 3');

        const certSet = new Set();
        const addKey = (k) => {
          if (k === 'final' || String(k).trim().toLowerCase() === 'final') {
            if (typeof isProjectEligibleForCF === 'function' ? isProjectEligibleForCF(p, sk) : true) {
              certSet.add('final');
            }
            return;
          }
          const n = parseInt(k, 10);
          if (!isNaN(n) && n >= 1) certSet.add(n);
        };
        Object.keys(st.fechasCertificados || {}).forEach(addKey);
        Object.keys(st.controlAcumulado || {}).forEach(addKey);
        const checkViv = (v) => {
          if (v && Array.isArray(v.items)) {
            v.items.forEach(it => {
              if (it && it.avances) Object.keys(it.avances).forEach(addKey);
            });
          }
        };
        checkViv(st.vivienda1);
        if (!isSingle) checkViv(st.vivienda2);
        if (certSet.size === 0) addKey(st.selectedCertNum || 1);
        pCerts += certSet.size;

        pCroquis += countImg(st.croquisImg);
        if (st.croquisImgs && typeof st.croquisImgs === 'object') {
          Object.values(st.croquisImgs).forEach(v => { pCroquis += countImg(v); });
        }
      });

      totalCerts += pCerts;
      const v1Label = (p.viviendasMeta && p.viviendasMeta.v1 && p.viviendasMeta.v1.nombre) || p.nombreObra || p.id;
      const v2Label = (!isSingle && p.viviendasMeta && p.viviendasMeta.v2 && p.viviendasMeta.v2.nombre) || '';
      rows.push({
        anio: (p.anioTanda !== null && p.anioTanda !== undefined) ? String(p.anioTanda) : 'Sin año asignado',
        nombre: p.nombreObra || v1Label,
        viviendas: isSingle ? v1Label : `${v1Label} / ${v2Label}`,
        etapas: stageList.join(' + '),
        certCount: pCerts,
        croquisCount: pCroquis
      });
    });

    const yearsList = Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));
    if (hasUnassigned) yearsList.push('Sin año asignado');

    return {
      fichasCount: projects.length,
      viviendasCount: totalViviendas,
      countE2,
      countE3,
      totalCerts,
      totalCroquisRefs,
      uniqueCroquisCount: uniqueImgSet.size,
      yearsList,
      rows
    };
  }

  function updateCloudImportConfirmButtonState() {
    const btn = document.getElementById('btnConfirmCloudJsonImport');
    const chk = document.getElementById('cloudImportConfirmReplaceChk');
    if (!btn) return;
    if (importInProgress || !importDraft) {
      btn.disabled = true;
      return;
    }
    const needsReplaceAck = !!(importExistingCloudMeta && importExistingCloudMeta.exists && importExistingCloudMeta.projectCount > 0);
    btn.disabled = needsReplaceAck && !(chk && chk.checked);
  }

  function setCloudImportProgress(visible, pct = 0, text = '') {
    const box = document.getElementById('cloudImportProgressBox');
    const bar = document.getElementById('cloudImportProgressBar');
    const lbl = document.getElementById('cloudImportProgressText');
    if (box) box.classList.toggle('hidden', !visible);
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
    if (lbl) lbl.textContent = text;
  }

  function setCloudImportFeedback(type, message) {
    const errBox = document.getElementById('cloudImportErrorBox');
    const okBox = document.getElementById('cloudImportSuccessBox');
    if (errBox) {
      errBox.classList.toggle('hidden', type !== 'error' || !message);
      if (type === 'error') errBox.textContent = message || '';
    }
    if (okBox) {
      okBox.classList.toggle('hidden', type !== 'success' || !message);
      if (type === 'success') okBox.textContent = message || '';
    }
  }

  async function openCloudJsonImportModal() {
    closeCloudAccountDropdown();
    if (!currentAccess || currentAccess.role !== 'admin') {
      alert('Solo un administrador puede inicializar o importar un respaldo JSON a la base en la nube.');
      return;
    }

    importDraft = null;
    importInProgress = false;

    const modal = document.getElementById('cloudInitImportModal');
    const fileInput = document.getElementById('cloudImportFileInput');
    const previewBox = document.getElementById('cloudImportPreviewBox');
    const destLabel = document.getElementById('cloudImportDestinationText');
    const existingWarn = document.getElementById('cloudImportExistingWarning');
    const existingEmpty = document.getElementById('cloudImportEmptyStatus');
    const existingText = document.getElementById('cloudImportExistingText');
    const chk = document.getElementById('cloudImportConfirmReplaceChk');
    const btnLbl = document.getElementById('cloudImportConfirmBtnLabel');

    if (fileInput) fileInput.value = '';
    if (previewBox) previewBox.classList.add('hidden');
    if (chk) chk.checked = false;
    if (btnLbl) btnLbl.textContent = 'Confirmar y guardar en Supabase';
    setCloudImportProgress(false, 0, '');
    setCloudImportFeedback('none', '');

    if (destLabel) {
      destLabel.textContent = `Base en la nube CertifObra-PlanMUVI (Supabase · espacio "${WORKSPACE_ID}")`;
    }
    if (modal) modal.classList.remove('hidden');

    // Consultar estado actual de la nube para avisar si ya hay datos
    try {
      importExistingCloudMeta = await fetchCloudWorkspaceMeta();
      if (importExistingCloudMeta.exists && importExistingCloudMeta.projectCount > 0) {
        const who = importExistingCloudMeta.updated_by_email || 'otro usuario';
        const when = importExistingCloudMeta.updated_at ? new Date(importExistingCloudMeta.updated_at).toLocaleString('es-AR') : '';
        if (existingText) {
          existingText.textContent = `Este espacio en la nube ya tiene ${importExistingCloudMeta.projectCount} ficha(s) guardadas (Revisión ${importExistingCloudMeta.revision}, actualizada por ${who}${when ? ' el ' + when : ''}). Si confirmás, se reemplazarán por el contenido del respaldo seleccionado.`;
        }
        if (existingWarn) existingWarn.classList.remove('hidden');
        if (existingEmpty) existingEmpty.classList.add('hidden');
      } else {
        if (existingWarn) existingWarn.classList.add('hidden');
        if (existingEmpty) existingEmpty.classList.remove('hidden');
      }
    } catch (err) {
      setCloudImportFeedback('error', `No se pudo verificar el estado actual en Supabase: ${err.message}`);
    }
    updateCloudImportConfirmButtonState();
  }

  function closeCloudJsonImportModal() {
    if (importInProgress) return;
    const modal = document.getElementById('cloudInitImportModal');
    if (modal) modal.classList.add('hidden');
    importDraft = null;
  }

  function handleCloudImportFileSelected(event) {
    const input = event && event.target;
    const file = input && input.files ? input.files[0] : null;
    const previewBox = document.getElementById('cloudImportPreviewBox');
    const btnLbl = document.getElementById('cloudImportConfirmBtnLabel');
    setCloudImportFeedback('none', '');
    setCloudImportProgress(false, 0, '');
    if (btnLbl) btnLbl.textContent = 'Confirmar y guardar en Supabase';

    if (!file) {
      importDraft = null;
      if (previewBox) previewBox.classList.add('hidden');
      updateCloudImportConfirmButtonState();
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        const validated = (typeof validateAndNormalizeBackupState === 'function')
          ? validateAndNormalizeBackupState(parsed)
          : { ok: false, error: 'Validador no disponible.' };

        if (!validated.ok) {
          importDraft = null;
          if (previewBox) previewBox.classList.add('hidden');
          setCloudImportFeedback('error', `El archivo "${file.name}" no es un respaldo válido de CertifObra: ${validated.error}`);
          updateCloudImportConfirmButtonState();
          return;
        }

        const summary = analyzeNormalizedStateForPreview(validated.state);
        importDraft = {
          fileName: file.name,
          normalizedState: validated.state,
          summary
        };

        // Pintar tarjetas de resumen y tabla por ficha
        const setT = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
        setT('cloudImpSumFichas', `${summary.fichasCount} (${summary.viviendasCount} viv.)`);
        setT('cloudImpSumEtapas', `E2: ${summary.countE2} · E3: ${summary.countE3}`);
        setT('cloudImpSumCerts', `${summary.totalCerts}`);
        setT('cloudImpSumCroquis', `${summary.totalCroquisRefs} (${summary.uniqueCroquisCount} únicos)`);
        setT('cloudImpSumAnios', summary.yearsList.join(', ') || 'Sin año');

        const tbody = document.getElementById('cloudImpPreviewTbody');
        if (tbody) {
          tbody.innerHTML = summary.rows.map(r => `
            <tr class="border-b border-slate-100">
              <td class="p-2 font-bold text-slate-800 whitespace-nowrap">${escHtml(r.anio)}</td>
              <td class="p-2 text-slate-700"><div class="font-bold text-slate-900">${escHtml(r.nombre)}</div><div class="text-[10px] text-slate-500">${escHtml(r.viviendas)}</div></td>
              <td class="p-2 text-center font-semibold text-slate-700 whitespace-nowrap">${escHtml(r.etapas)}</td>
              <td class="p-2 text-center font-bold text-slate-900">${r.certCount}</td>
              <td class="p-2 text-center font-semibold text-slate-700">${r.croquisCount}</td>
            </tr>
          `).join('');
        }

        if (previewBox) previewBox.classList.remove('hidden');
        updateCloudImportConfirmButtonState();
      } catch (parseErr) {
        importDraft = null;
        if (previewBox) previewBox.classList.add('hidden');
        setCloudImportFeedback('error', `No se pudo leer el archivo JSON "${file.name}": verificá que sea un respaldo válido sin corrupción.`);
        updateCloudImportConfirmButtonState();
      }
    };
    reader.readAsText(file);
  }

  async function confirmCloudJsonImport() {
    if (!importDraft || importInProgress) return;
    if (!currentAccess || currentAccess.role !== 'admin') return;

    const btn = document.getElementById('btnConfirmCloudJsonImport');
    const btnLbl = document.getElementById('cloudImportConfirmBtnLabel');
    const cancelBtn = document.getElementById('btnCancelCloudJsonImport');
    const client = getClient();
    if (!client) {
      setCloudImportFeedback('error', 'No hay conexión disponible con Supabase.');
      return;
    }

    importInProgress = true;
    if (btn) btn.disabled = true;
    if (cancelBtn) cancelBtn.disabled = true;
    setCloudImportFeedback('none', '');

    try {
      const totalUnique = importDraft.summary.uniqueCroquisCount;
      setCloudImportProgress(true, 10, totalUnique > 0
        ? `Subiendo ${totalUnique} croquis único(s) al bucket privado…`
        : 'Preparando datos para guardar en Supabase…'
      );

      // 1. Subir croquis (deduplicados por SHA-256 con upsert -> reintentable sin duplicar)
      const dehydrated = await dehydrateStateForCloud(
        importDraft.normalizedState,
        (done, total) => {
          const pct = 10 + Math.round((done / Math.max(1, total)) * 55);
          setCloudImportProgress(true, pct, `Subiendo croquis ${done} de ${total} a Supabase Storage…`);
        },
        true // modo estricto: cualquier fallo en Storage detiene y permite reintentar
      );

      // 2. Guardar estado en Postgres de forma atómica (workspace_id único -> sin duplicados al reintentar)
      setCloudImportProgress(true, 75, 'Guardando fichas, etapas, avances y certificados en Supabase Postgres…');
      const { data, error } = await client.rpc('save_certifobra_workspace', {
        p_workspace_id: WORKSPACE_ID,
        p_expected_revision: null,
        p_state_json: dehydrated,
        p_force: true
      });

      if (error || !data || !data.ok) {
        throw new Error((error && error.message) || 'Supabase no confirmó el guardado de la base.');
      }

      // 3. Verificación explícita en el servidor antes de confirmar éxito
      setCloudImportProgress(true, 92, 'Verificando persistencia en la nube…');
      const verifyMeta = await fetchCloudWorkspaceMeta();
      if (!verifyMeta.exists || verifyMeta.projectCount !== importDraft.summary.fichasCount) {
        throw new Error('No se pudo verificar la cantidad de fichas guardadas en Supabase. Reintentá la carga.');
      }

      cloudRevision = verifyMeta.revision;
      syncReady = true;
      toggleFirstSyncBanner(false);
      updateCloudHeaderUI('synced');

      // Aplicar estado hidratado a la app y persistir copia local sin rebotar
      if (typeof window.applyCloudStateToApp === 'function') {
        window.applyCloudStateToApp(importDraft.normalizedState);
      }

      setCloudImportProgress(true, 100, `¡Verificado en Supabase! Revisión ${cloudRevision}.`);
      setCloudImportFeedback(
        'success',
        `¡Carga completada en CertifObra-PlanMUVI! Se guardaron y verificaron ${importDraft.summary.fichasCount} ficha(s), ${importDraft.summary.totalCerts} certificado(s) y ${importDraft.summary.uniqueCroquisCount} croquis único(s) en la Revisión ${cloudRevision}.`
      );

      // Actualizar estado del modal para evitar doble clic accidental
      importExistingCloudMeta = verifyMeta;
      importDraft = null;
      if (btnLbl) btnLbl.textContent = 'Carga confirmada';
    } catch (err) {
      console.error('Error durante importación guiada a la nube:', err);
      setCloudImportProgress(true, 0, 'Carga interrumpida antes de completarse.');
      setCloudImportFeedback(
        'error',
        `Error al guardar en Supabase: ${err.message || err}. Ningún registro se duplicará; podés tocar "Reintentar carga a la nube".`
      );
      if (btnLbl) btnLbl.textContent = 'Reintentar carga a la nube';
    } finally {
      importInProgress = false;
      if (cancelBtn) cancelBtn.disabled = false;
      updateCloudImportConfirmButtonState();
    }
  }

  // ==========================================
  // MODAL DE CONFLICTO ENTRE COMPUTADORAS
  // ==========================================
  function openCloudConflictModal(info) {
    const modal = document.getElementById('cloudConflictModal');
    const detailEl = document.getElementById('cloudConflictDetail');
    if (detailEl) {
      const who = (info && info.updated_by_email) ? info.updated_by_email : 'otra computadora';
      const when = (info && info.updated_at) ? new Date(info.updated_at).toLocaleString('es-AR') : 'recién';
      detailEl.textContent = `Se detectó una versión más reciente en la nube (Revisión ${info.server_revision}, guardada por ${who} el ${when}). Elegí cómo continuar para no perder datos.`;
    }
    if (modal) modal.classList.remove('hidden');
  }

  function closeCloudConflictModal() {
    const modal = document.getElementById('cloudConflictModal');
    if (modal) modal.classList.add('hidden');
  }

  async function resolveConflictUseCloud() {
    closeCloudConflictModal();
    await pullWorkspaceFromCloud(true);
  }

  async function resolveConflictOverwriteCloud() {
    closeCloudConflictModal();
    await pushWorkspaceToCloud(true);
  }

  // ==========================================
  // AUTENTICACIÓN Y GESTIÓN DE EQUIPO
  // ==========================================
  async function verifySessionAndBootstrap() {
    const client = getClient();
    if (!client) {
      showAuthOverlay('login', 'No se pudo cargar Supabase. Verificá tu conexión a internet y recargá la página.', true);
      return;
    }

    showAuthOverlay('loading');

    try {
      const { data: sessData, error: sessErr } = await client.auth.getSession();
      if (sessErr || !sessData || !sessData.session) {
        currentSession = null;
        currentAccess = null;
        syncReady = false;
        updateCloudHeaderUI('idle');
        showAuthOverlay('login');
        return;
      }

      currentSession = sessData.session;
      const { data: accessData, error: accessErr } = await client.rpc('get_my_certifobra_access');
      if (accessErr || !accessData || !accessData.authorized) {
        const deniedEmail = (currentSession.user && currentSession.user.email) || '';
        await client.auth.signOut();
        currentSession = null;
        currentAccess = null;
        syncReady = false;
        updateCloudHeaderUI('idle');
        showAuthOverlay(
          'login',
          `El correo "${deniedEmail}" no está autorizado para acceder a CertifObra. Solicitá al administrador que habilite tu correo.`,
          true
        );
        return;
      }

      currentAccess = accessData;
      hideAuthOverlay();
      updateCloudHeaderUI('syncing');
      await pullWorkspaceFromCloud(false);
    } catch (err) {
      console.error('Error al verificar sesión en la nube:', err);
      showAuthOverlay('login', 'No se pudo conectar con el servidor de autenticación. Revisá tu conexión e intentá nuevamente.', true);
    }
  }

  function getAuthRedirectUrl() {
    // Conserva la ruta exacta de GitHub Pages (incluyendo /<repo>/) sin query params de prueba
    return window.location.origin + window.location.pathname;
  }

  async function handleCloudAuthSubmit(event) {
    if (event) event.preventDefault();
    const client = getClient();
    if (!client) {
      showAuthOverlay('login', 'No se pudo cargar el cliente de Supabase. Revisá tu conexión a internet.', true);
      return;
    }

    const mode = (document.getElementById('cloudAuthMode') || {}).value || 'login';
    const email = ((document.getElementById('cloudAuthEmail') || {}).value || '').trim().toLowerCase();
    const password = (document.getElementById('cloudAuthPassword') || {}).value || '';
    const confirmPwd = (document.getElementById('cloudAuthPasswordConfirm') || {}).value || '';
    const submitBtn = document.getElementById('cloudAuthSubmitBtn');

    if (!email || !password) {
      showAuthOverlay(mode, 'Ingresá tu correo electrónico y contraseña.', true);
      return;
    }

    if (mode === 'signup') {
      if (password.length < 6) {
        showAuthOverlay('signup', 'La contraseña debe tener al menos 6 caracteres.', true);
        return;
      }
      if (password !== confirmPwd) {
        showAuthOverlay('signup', 'Las contraseñas no coinciden.', true);
        return;
      }
    }

    if (submitBtn) submitBtn.disabled = true;
    try {
      if (mode === 'signup') {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: getAuthRedirectUrl() }
        });
        if (error) {
          showAuthOverlay('signup', `No se pudo crear la cuenta: ${error.message}`, true);
          return;
        }
        if (data && data.session) {
          await verifySessionAndBootstrap();
          return;
        }
        showAuthOverlay(
          'login',
          `¡Cuenta creada para ${email}! Revisá tu casilla de correo y confirmá el enlace de Supabase; después iniciá sesión con tu contraseña.`,
          false
        );
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) {
          const msg = error.message && error.message.toLowerCase().includes('email not confirmed')
            ? 'Tu correo todavía no fue confirmado. Revisá tu casilla (o carpeta de spam) y tocá el enlace de confirmación.'
            : 'Correo o contraseña incorrectos. Si es tu primer ingreso, usá la pestaña "Primer ingreso".';
          showAuthOverlay('login', msg, true);
          return;
        }
        await verifySessionAndBootstrap();
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function handleCloudForgotPassword() {
    const client = getClient();
    if (!client) return;
    const email = ((document.getElementById('cloudAuthEmail') || {}).value || '').trim().toLowerCase();
    if (!email) {
      showAuthOverlay('login', 'Escribí primero tu correo arriba y luego tocá "Olvidé mi contraseña".', true);
      return;
    }
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: getAuthRedirectUrl()
    });
    if (error) {
      showAuthOverlay('login', `No se pudo enviar el correo de recuperación: ${error.message}`, true);
    } else {
      showAuthOverlay('login', `Te enviamos un enlace a ${email} para restablecer tu contraseña.`, false);
    }
  }

  async function handleCloudSignOut() {
    const client = getClient();
    closeCloudAccountDropdown();
    if (cloudSaveTimer) {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = null;
    }
    if (client) {
      try { await client.auth.signOut(); } catch (_) {}
    }
    currentSession = null;
    currentAccess = null;
    syncReady = false;
    cloudRevision = 0;
    toggleFirstSyncBanner(false);
    updateCloudHeaderUI('idle');
    showAuthOverlay('login', 'Sesión cerrada correctamente.', false);
  }

  function toggleCloudAccountDropdown() {
    const dd = document.getElementById('cloudAccountDropdown');
    if (dd) dd.classList.toggle('hidden');
  }

  function closeCloudAccountDropdown() {
    const dd = document.getElementById('cloudAccountDropdown');
    if (dd) dd.classList.add('hidden');
  }

  // ==========================================
  // GESTIÓN DE EQUIPO (SOLO ADMIN)
  // ==========================================
  async function openCloudTeamModal() {
    closeCloudAccountDropdown();
    if (!currentAccess || currentAccess.role !== 'admin') return;
    const modal = document.getElementById('cloudTeamModal');
    if (modal) modal.classList.remove('hidden');
    await renderCloudTeamList();
  }

  function closeCloudTeamModal() {
    const modal = document.getElementById('cloudTeamModal');
    if (modal) modal.classList.add('hidden');
  }

  async function renderCloudTeamList() {
    const client = getClient();
    const listEl = document.getElementById('cloudTeamList');
    if (!client || !listEl) return;

    listEl.innerHTML = '<div class="text-xs text-slate-400 italic py-2">Cargando usuarios autorizados…</div>';
    const { data, error } = await client
      .from('authorized_users')
      .select('email, role, full_name, active, created_at')
      .order('created_at', { ascending: true });

    if (error || !data) {
      listEl.innerHTML = `<div class="text-xs text-rose-600">Error al cargar equipo: ${escHtml(error ? error.message : '')}</div>`;
      return;
    }

    listEl.innerHTML = data.map(u => {
      const isSelf = currentAccess && u.email === currentAccess.email;
      const badge = u.role === 'admin'
        ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">Admin</span>'
        : '<span class="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-bold text-[10px]">Editor</span>';
      const statusBadge = u.active
        ? '<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">Activo</span>'
        : '<span class="px-2 py-0.5 rounded bg-slate-200 text-slate-600 font-bold text-[10px]">Desactivado</span>';
      const toggleBtn = isSelf
        ? '<span class="text-[10px] text-slate-400 italic">Tu cuenta</span>'
        : `<button type="button" onclick="window.certifObraCloud.toggleTeamMember('${escHtml(u.email)}', ${!u.active})" class="text-xs font-bold px-2.5 py-1 rounded-lg border ${u.active ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100' : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}">${u.active ? 'Desactivar' : 'Reactivar'}</button>`;
      return `
        <div class="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70">
          <div class="min-w-0">
            <div class="text-xs font-bold text-slate-900 truncate">${escHtml(u.email)}</div>
            <div class="flex items-center gap-1.5 mt-0.5">${badge} ${statusBadge}</div>
          </div>
          <div class="shrink-0">${toggleBtn}</div>
        </div>
      `;
    }).join('');
  }

  async function addCloudTeamMember(event) {
    if (event) event.preventDefault();
    const client = getClient();
    if (!client || !currentAccess || currentAccess.role !== 'admin') return;
    const emailInput = document.getElementById('cloudNewTeamEmail');
    const roleSelect = document.getElementById('cloudNewTeamRole');
    const email = (emailInput ? emailInput.value : '').trim().toLowerCase();
    const role = (roleSelect ? roleSelect.value : 'editor') === 'admin' ? 'admin' : 'editor';
    if (!email || !email.includes('@')) {
      alert('Ingresá un correo electrónico válido.');
      return;
    }
    const { error } = await client
      .from('authorized_users')
      .upsert({ email, role, active: true }, { onConflict: 'email' });
    if (error) {
      alert(`No se pudo autorizar el correo: ${error.message}`);
      return;
    }
    if (emailInput) emailInput.value = '';
    await renderCloudTeamList();
  }

  async function toggleTeamMember(email, nextActive) {
    const client = getClient();
    if (!client || !currentAccess || currentAccess.role !== 'admin') return;
    const { error } = await client
      .from('authorized_users')
      .update({ active: !!nextActive })
      .eq('email', email);
    if (error) {
      alert(`No se pudo actualizar el usuario: ${error.message}`);
      return;
    }
    await renderCloudTeamList();
  }

  document.addEventListener('click', (ev) => {
    const wrap = document.getElementById('cloudAccountMenuWrap');
    if (wrap && !wrap.contains(ev.target)) {
      closeCloudAccountDropdown();
    }
  });

  window.certifObraCloud = {
    init: verifySessionAndBootstrap,
    getWorkspaceId: () => WORKSPACE_ID,
    isSyncReady: () => syncReady && !!(currentAccess && currentAccess.authorized),
    isAuthenticated: () => !!(currentAccess && currentAccess.authorized),
    isAdmin: () => !!(currentAccess && currentAccess.authorized && currentAccess.role === 'admin'),
    getAccess: () => currentAccess,
    getRevision: () => cloudRevision,
    scheduleCloudSave,
    flushCloudSaveNow,
    pullNow: () => pullWorkspaceFromCloud(true),
    openImportModal: openCloudJsonImportModal,
    closeImportModal: closeCloudJsonImportModal,
    handleImportFileSelected: handleCloudImportFileSelected,
    updateImportConfirmBtn: updateCloudImportConfirmButtonState,
    confirmCloudJsonImport,
    switchAuthTab: switchCloudAuthTab,
    submitAuth: handleCloudAuthSubmit,
    forgotPassword: handleCloudForgotPassword,
    signOut: handleCloudSignOut,
    toggleAccountDropdown: toggleCloudAccountDropdown,
    closeAccountDropdown: closeCloudAccountDropdown,
    resolveConflictUseCloud,
    resolveConflictOverwriteCloud,
    openTeamModal: openCloudTeamModal,
    closeTeamModal: closeCloudTeamModal,
    addTeamMember: addCloudTeamMember,
    toggleTeamMember
  };
})();
