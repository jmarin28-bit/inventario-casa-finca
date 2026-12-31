import {
  CATEGORIAS,
  CATEGORIA_IDS,
  InventoryStore,
  UBICACIONES,
  UNIDADES_SUGERIDAS,
  normalizeText
} from './store.js';
import {
  VoiceCapture,
  isSpeechRecognitionSupported,
  parseVoiceWithGemini
} from './voice.js';

const UI_STATE_KEY = 'despensa_ui_state_v1';

const store = new InventoryStore();

const state = {
  ubicacion: 'casa',
  categoria: 'nevera',
  searchQuery: '',
  shoppingCollapsed: false,
  demoBannerDismissed: false,
  editingProduct: null,
  voiceBusy: false,
  deferredInstallPrompt: null,
  lastPoppedId: null
};

// Cargar última ubicación/categoría seleccionada
try {
  const saved = JSON.parse(localStorage.getItem(UI_STATE_KEY) || '{}');
  if (saved.ubicacion && UBICACIONES[saved.ubicacion]) state.ubicacion = saved.ubicacion;
  if (saved.categoria && CATEGORIA_IDS.includes(saved.categoria)) state.categoria = saved.categoria;
} catch {
  // Ignorar errores de almacenamiento
}

const el = {
  metaThemeColor: document.getElementById('meta-theme-color'),
  syncBadge: document.getElementById('sync-badge'),
  syncLabel: document.getElementById('sync-label'),
  btnInstallPwa: document.getElementById('btn-install-pwa'),
  btnOpenAddTop: document.getElementById('btn-open-add-top'),

  demoBanner: document.getElementById('demo-banner'),
  btnDismissDemo: document.getElementById('btn-dismiss-demo'),
  errorBanner: document.getElementById('error-banner'),
  errorBannerText: document.getElementById('error-banner-text'),

  tabCasa: document.getElementById('tab-location-casa'),
  tabFinca: document.getElementById('tab-location-finca'),
  badgeAlertCasa: document.getElementById('badge-alert-casa'),
  badgeAlertFinca: document.getElementById('badge-alert-finca'),

  shoppingSection: document.getElementById('shopping-section'),
  btnToggleShopping: document.getElementById('btn-toggle-shopping'),
  shoppingCount: document.getElementById('shopping-count'),
  shoppingList: document.getElementById('shopping-list'),
  btnCopyShopping: document.getElementById('btn-copy-shopping'),

  categoryTabs: document.querySelectorAll('.cat-tab'),
  activeCategoryTitle: document.getElementById('active-category-title'),
  activeCategoryDesc: document.getElementById('active-category-desc'),
  searchInput: document.getElementById('search-input'),
  btnClearSearch: document.getElementById('btn-clear-search'),

  productList: document.getElementById('product-list'),
  emptyState: document.getElementById('empty-state'),
  emptyTitle: document.getElementById('empty-title'),
  emptyDesc: document.getElementById('empty-desc'),
  btnEmptyAdd: document.getElementById('btn-empty-add'),
  btnSeedSample: document.getElementById('btn-seed-sample'),

  btnVoiceFab: document.getElementById('btn-voice-fab'),

  productModal: document.getElementById('product-modal'),
  productModalTitle: document.getElementById('product-modal-title'),
  btnCloseProductModal: document.getElementById('btn-close-product-modal'),
  btnCancelProduct: document.getElementById('btn-cancel-product'),
  productForm: document.getElementById('product-form'),
  formLocationLabel: document.getElementById('form-location-label'),
  fieldId: document.getElementById('field-id'),
  fieldOldCategory: document.getElementById('field-old-category'),
  fieldNombre: document.getElementById('field-nombre'),
  fieldCategoria: document.getElementById('field-categoria'),
  fieldCantidad: document.getElementById('field-cantidad'),
  fieldUnidad: document.getElementById('field-unidad'),
  fieldMinimo: document.getElementById('field-minimo'),
  unidadesList: document.getElementById('unidades-list'),
  productFormError: document.getElementById('product-form-error'),
  deleteZone: document.getElementById('delete-zone'),
  btnDeleteProduct: document.getElementById('btn-delete-product'),
  btnConfirmDelete: document.getElementById('btn-confirm-delete'),

  voiceModal: document.getElementById('voice-modal'),
  voiceLocationLabel: document.getElementById('voice-location-label'),
  btnCloseVoiceModal: document.getElementById('btn-close-voice-modal'),
  btnMicToggle: document.getElementById('btn-mic-toggle'),
  micStatus: document.getElementById('mic-status'),
  voiceForm: document.getElementById('voice-form'),
  voiceInput: document.getElementById('voice-input'),
  btnVoiceSubmit: document.getElementById('btn-voice-submit'),
  voiceSubmitLabel: document.getElementById('voice-submit-label'),
  voiceError: document.getElementById('voice-error'),
  exampleChips: document.querySelectorAll('.chip-btn'),

  toastContainer: document.getElementById('toast-container')
};

function persistUiState() {
  try {
    localStorage.setItem(
      UI_STATE_KEY,
      JSON.stringify({
        ubicacion: state.ubicacion,
        categoria: state.categoria
      })
    );
  } catch {
    // Ignorar
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatQty(num) {
  const n = Number(num);
  if (!Number.isFinite(n)) return '0';
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

function formatRelativeDate(isoStr) {
  if (!isoStr) return '';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Ahora';
  if (diffMin < 60) return `Hace ${diffMin} min`;

  const now = new Date();
  const sameDay =
    now.getFullYear() === date.getFullYear() &&
    now.getMonth() === date.getMonth() &&
    now.getDate() === date.getDate();

  const time = date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `Hoy ${time}`;

  const dayStr = date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  return `${dayStr} · ${time}`;
}

function getCategoryMeta(categoriaId) {
  return CATEGORIAS.find((c) => c.id === categoriaId) || CATEGORIAS[0];
}

function showToast(message, { type = 'default', actionLabel = null, onAction = null, duration = 4500 } = {}) {
  const toast = document.createElement('div');
  toast.className = `toast${type === 'error' ? ' toast-error' : ''}`;

  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  toast.appendChild(textSpan);

  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    toast.remove();
  };

  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = actionLabel;
    btn.addEventListener('click', async () => {
      dismiss();
      try {
        await onAction();
      } catch (err) {
        console.error(err);
      }
    });
    toast.appendChild(btn);
  }

  el.toastContainer.appendChild(toast);
  setTimeout(dismiss, duration);
}

/* ==================== Renderizado principal ==================== */

function render() {
  const snapshot = store.getSnapshot();

  // Tema visual según ubicación (Casa = verde bosque, Finca = tierra cálido)
  document.body.dataset.location = state.ubicacion;
  el.metaThemeColor.setAttribute('content', state.ubicacion === 'finca' ? '#7A4E2D' : '#2D5A3D');

  // Indicador de sincronización
  el.syncBadge.dataset.status = snapshot.syncStatus;
  const statusLabels = {
    synced: 'En vivo · Firestore',
    connecting: 'Conectando…',
    offline: 'Sin conexión · Guardando local',
    demo: 'Modo local de prueba',
    error: 'Error de sincronización'
  };
  el.syncLabel.textContent = statusLabels[snapshot.syncStatus] || 'Listo';

  // Banners
  el.demoBanner.classList.toggle('hidden', snapshot.mode !== 'demo' || state.demoBannerDismissed);
  if (snapshot.syncStatus === 'error' && snapshot.syncMessage) {
    el.errorBannerText.textContent = snapshot.syncMessage;
    el.errorBanner.classList.remove('hidden');
  } else {
    el.errorBanner.classList.add('hidden');
  }

  // Selector Casa / Finca + badges de alerta en ambas ubicaciones
  const lowCasa = store.getLowStockProducts('casa');
  const lowFinca = store.getLowStockProducts('finca');

  el.tabCasa.classList.toggle('is-active', state.ubicacion === 'casa');
  el.tabCasa.setAttribute('aria-selected', String(state.ubicacion === 'casa'));
  el.tabFinca.classList.toggle('is-active', state.ubicacion === 'finca');
  el.tabFinca.setAttribute('aria-selected', String(state.ubicacion === 'finca'));

  el.badgeAlertCasa.textContent = String(lowCasa.length);
  el.badgeAlertCasa.classList.toggle('hidden', lowCasa.length === 0);
  el.badgeAlertFinca.textContent = String(lowFinca.length);
  el.badgeAlertFinca.classList.toggle('hidden', lowFinca.length === 0);

  // Sección "Por comprar" para la ubicación activa
  const activeLow = state.ubicacion === 'casa' ? lowCasa : lowFinca;
  renderShoppingSection(activeLow);

  // Pestañas de las 3 categorías
  for (const cat of CATEGORIAS) {
    const items = store.getProducts(state.ubicacion, cat.id);
    const hasAlert = items.some((item) => item.cantidad_actual <= item.cantidad_minima);
    const countEl = document.getElementById(`count-${cat.id}`);
    const dotEl = document.getElementById(`dot-${cat.id}`);

    if (countEl) countEl.textContent = `${items.length}`;
    if (dotEl) dotEl.classList.toggle('hidden', !hasAlert);
  }

  el.categoryTabs.forEach((tab) => {
    const isActive = tab.dataset.category === state.categoria;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });

  // Título y descripción de la categoría activa
  const catMeta = getCategoryMeta(state.categoria);
  el.activeCategoryTitle.textContent = catMeta.nombre;
  el.activeCategoryDesc.textContent = catMeta.descripcion;

  el.btnClearSearch.classList.toggle('hidden', !state.searchQuery);

  // Lista de productos
  renderProductList();
}

function renderShoppingSection(lowItems) {
  if (lowItems.length === 0) {
    el.shoppingSection.classList.add('hidden');
    return;
  }

  el.shoppingSection.classList.remove('hidden');
  el.shoppingSection.classList.toggle('is-collapsed', state.shoppingCollapsed);
  el.btnToggleShopping.setAttribute('aria-expanded', String(!state.shoppingCollapsed));
  el.shoppingCount.textContent = String(lowItems.length);

  el.shoppingList.innerHTML = lowItems
    .map((item) => {
      const isOut = item.cantidad_actual === 0;
      const catMeta = getCategoryMeta(item.categoria);
      const pill = isOut
        ? '<span class="status-pill is-out">Agotado</span>'
        : '<span class="status-pill is-low">Bajo</span>';

      return `
        <li class="shopping-item ${isOut ? 'is-out' : 'is-low'}">
          <div class="shopping-item-info">
            <div class="shopping-item-top">
              <span class="shopping-item-name">${escapeHtml(item.nombre)}</span>
              ${pill}
            </div>
            <div class="shopping-item-meta">
              ${escapeHtml(catMeta.nombreCorto)} · Queda ${formatQty(item.cantidad_actual)} ${escapeHtml(item.unidad)} (mín. ${formatQty(item.cantidad_minima)})
            </div>
          </div>
          <button
            type="button"
            class="btn-quick-restock"
            data-action="quick-restock"
            data-id="${escapeHtml(item.id)}"
            data-category="${escapeHtml(item.categoria)}"
            aria-label="Sumar 1 a ${escapeHtml(item.nombre)}"
          >
            +1 ${escapeHtml(item.unidad)}
          </button>
        </li>
      `;
    })
    .join('');
}

function renderProductList() {
  const allInCategory = store.getProducts(state.ubicacion, state.categoria);
  const queryNorm = normalizeText(state.searchQuery);

  const visibleItems = queryNorm
    ? allInCategory.filter((item) => normalizeText(item.nombre).includes(queryNorm))
    : allInCategory;

  if (visibleItems.length === 0) {
    el.productList.innerHTML = '';
    el.emptyState.classList.remove('hidden');

    if (queryNorm) {
      el.emptyTitle.textContent = 'Sin coincidencias';
      el.emptyDesc.textContent = `No hay productos que coincidan con "${state.searchQuery}" en esta categoría.`;
      el.btnSeedSample.classList.add('hidden');
    } else {
      const locName = UBICACIONES[state.ubicacion].nombre;
      const totalInLoc = store.getAllProducts(state.ubicacion).length;
      el.emptyTitle.textContent = `Sin productos en ${getCategoryMeta(state.categoria).nombre}`;
      el.emptyDesc.textContent = `Agrega productos manualmente o usa el botón de micrófono para dictarlos en ${locName}.`;
      el.btnSeedSample.classList.toggle('hidden', totalInLoc > 0);
    }
    return;
  }

  el.emptyState.classList.add('hidden');

  el.productList.innerHTML = visibleItems
    .map((item) => {
      const isOut = item.cantidad_actual === 0;
      const isLow = !isOut && item.cantidad_actual <= item.cantidad_minima;
      const statusClass = isOut ? 'status-out' : isLow ? 'status-low' : '';
      const statusPill = isOut
        ? '<span class="status-pill is-out">Agotado</span>'
        : isLow
          ? '<span class="status-pill is-low">Por comprar</span>'
          : '';
      const updated = formatRelativeDate(item.fecha_actualizacion);
      const popClass = state.lastPoppedId === item.id ? ' qty-pop' : '';

      return `
        <li class="product-card ${statusClass}" data-id="${escapeHtml(item.id)}" data-category="${escapeHtml(item.categoria)}">
          <button
            type="button"
            class="product-info-btn"
            data-action="edit"
            data-id="${escapeHtml(item.id)}"
            data-category="${escapeHtml(item.categoria)}"
            aria-label="Editar ${escapeHtml(item.nombre)}"
          >
            <span class="product-name-row">
              <span class="product-name">${escapeHtml(item.nombre)}</span>
              ${statusPill}
            </span>
            <span class="product-meta">
              <span>Mín: ${formatQty(item.cantidad_minima)} ${escapeHtml(item.unidad)}</span>
              ${updated ? `<span>· ${escapeHtml(updated)}</span>` : ''}
            </span>
          </button>

          <div class="stepper" role="group" aria-label="Ajustar cantidad de ${escapeHtml(item.nombre)}">
            <button
              type="button"
              class="step-btn"
              data-action="dec"
              data-id="${escapeHtml(item.id)}"
              data-category="${escapeHtml(item.categoria)}"
              ${item.cantidad_actual <= 0 ? 'disabled' : ''}
              aria-label="Restar 1 a ${escapeHtml(item.nombre)}"
            >−</button>

            <button
              type="button"
              class="qty-readout"
              data-action="edit"
              data-id="${escapeHtml(item.id)}"
              data-category="${escapeHtml(item.categoria)}"
              title="Tocar para editar cantidad exacta"
            >
              <span class="qty-number${popClass}">${formatQty(item.cantidad_actual)}</span>
              <span class="qty-unit">${escapeHtml(item.unidad)}</span>
            </button>

            <button
              type="button"
              class="step-btn step-btn-plus"
              data-action="inc"
              data-id="${escapeHtml(item.id)}"
              data-category="${escapeHtml(item.categoria)}"
              aria-label="Sumar 1 a ${escapeHtml(item.nombre)}"
            >+</button>
          </div>
        </li>
      `;
    })
    .join('');

  state.lastPoppedId = null;
}

/* ==================== Acciones de inventario ==================== */

async function handleAdjust(categoria, id, delta) {
  state.lastPoppedId = id;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(10);
  }
  try {
    await store.adjustQuantity(state.ubicacion, categoria, id, delta);
  } catch (err) {
    console.error(err);
    showToast('No se pudo actualizar la cantidad.', { type: 'error' });
  }
}

function openProductModal(product = null) {
  state.editingProduct = product;
  el.productFormError.classList.add('hidden');
  el.btnConfirmDelete.classList.add('hidden');
  el.btnDeleteProduct.classList.remove('hidden');

  el.formLocationLabel.textContent = UBICACIONES[state.ubicacion].nombre;

  if (product) {
    el.productModalTitle.textContent = 'Editar producto';
    el.fieldId.value = product.id;
    el.fieldOldCategory.value = product.categoria;
    el.fieldNombre.value = product.nombre;
    el.fieldCategoria.value = product.categoria;
    el.fieldCantidad.value = product.cantidad_actual;
    el.fieldUnidad.value = product.unidad;
    el.fieldMinimo.value = product.cantidad_minima;
    el.deleteZone.classList.remove('hidden');
  } else {
    el.productModalTitle.textContent = 'Nuevo producto';
    el.fieldId.value = '';
    el.fieldOldCategory.value = '';
    el.fieldNombre.value = '';
    el.fieldCategoria.value = state.categoria;
    el.fieldCantidad.value = '1';
    el.fieldUnidad.value = 'und';
    el.fieldMinimo.value = '1';
    el.deleteZone.classList.add('hidden');
  }

  el.productModal.classList.remove('hidden');
  setTimeout(() => el.fieldNombre.focus(), 60);
}

function closeProductModal() {
  el.productModal.classList.add('hidden');
  state.editingProduct = null;
}

async function handleSaveProduct(event) {
  event.preventDefault();
  el.productFormError.classList.add('hidden');

  const nombre = el.fieldNombre.value.trim();
  const categoria = el.fieldCategoria.value;
  const cantidad_actual = Number(el.fieldCantidad.value);
  const unidad = el.fieldUnidad.value.trim() || 'und';
  const cantidad_minima = Number(el.fieldMinimo.value);

  if (!nombre) {
    el.productFormError.textContent = 'Escribe el nombre del producto.';
    el.productFormError.classList.remove('hidden');
    el.fieldNombre.focus();
    return;
  }

  if (!Number.isFinite(cantidad_actual) || cantidad_actual < 0) {
    el.productFormError.textContent = 'La cantidad actual debe ser 0 o mayor.';
    el.productFormError.classList.remove('hidden');
    return;
  }

  if (!Number.isFinite(cantidad_minima) || cantidad_minima < 0) {
    el.productFormError.textContent = 'La cantidad mínima debe ser 0 o mayor.';
    el.productFormError.classList.remove('hidden');
    return;
  }

  try {
    if (state.editingProduct) {
      await store.updateProduct(
        state.ubicacion,
        el.fieldOldCategory.value,
        el.fieldId.value,
        { nombre, categoria, cantidad_actual, unidad, cantidad_minima }
      );
      showToast(`"${nombre}" actualizado.`);
    } else {
      await store.addProduct(state.ubicacion, categoria, {
        nombre,
        cantidad_actual,
        unidad,
        cantidad_minima
      });
      state.categoria = categoria;
      persistUiState();
      showToast(`"${nombre}" agregado a ${getCategoryMeta(categoria).nombreCorto}.`);
    }
    closeProductModal();
  } catch (err) {
    console.error(err);
    el.productFormError.textContent = err.message || 'No se pudo guardar el producto.';
    el.productFormError.classList.remove('hidden');
  }
}

async function handleDeleteProduct() {
  if (!state.editingProduct) return;
  const { id, categoria, nombre } = state.editingProduct;
  try {
    await store.deleteProduct(state.ubicacion, categoria, id);
    closeProductModal();
    showToast(`"${nombre}" eliminado.`);
  } catch (err) {
    console.error(err);
    el.productFormError.textContent = 'No se pudo eliminar el producto.';
    el.productFormError.classList.remove('hidden');
  }
}

async function handleCopyShoppingList() {
  const lowItems = store.getLowStockProducts(state.ubicacion);
  if (!lowItems.length) return;

  const locName = UBICACIONES[state.ubicacion].nombre;
  const lines = [
    `Lista por comprar — ${locName}:`,
    ...lowItems.map((item) => {
      const estado = item.cantidad_actual === 0 ? 'agotado' : `queda ${formatQty(item.cantidad_actual)} ${item.unidad}`;
      return `• ${item.nombre} (${estado})`;
    })
  ];
  const text = lines.join('\n');

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(`Lista de ${locName} copiada al portapapeles.`);
  } catch {
    showToast('No se pudo copiar la lista automáticamente.', { type: 'error' });
  }
}

/* ==================== Entrada por Voz + Gemini ==================== */

const voiceCapture = new VoiceCapture({
  onStateChange: (micState) => {
    const listening = micState === 'listening';
    el.btnMicToggle.classList.toggle('is-listening', listening);
    if (!state.voiceBusy) {
      el.micStatus.textContent = listening
        ? 'Escuchando… habla con naturalidad'
        : isSpeechRecognitionSupported()
          ? 'Toca el micrófono o escribe la frase'
          : 'Dictado no disponible en este navegador · escribe la frase';
    }
  },
  onInterim: (text) => {
    el.voiceInput.value = text;
  },
  onFinal: (text) => {
    el.voiceInput.value = text;
    submitVoicePhrase(text);
  },
  onError: (message) => {
    el.voiceError.textContent = message;
    el.voiceError.classList.remove('hidden');
  }
});

function openVoiceModal() {
  el.voiceLocationLabel.textContent = UBICACIONES[state.ubicacion].nombre;
  el.voiceInput.value = '';
  el.voiceError.classList.add('hidden');
  el.voiceModal.classList.remove('hidden');

  if (isSpeechRecognitionSupported()) {
    voiceCapture.start();
  } else {
    el.micStatus.textContent = 'Dictado no disponible en este navegador · escribe la frase abajo';
    setTimeout(() => el.voiceInput.focus(), 60);
  }
}

function closeVoiceModal() {
  voiceCapture.stop();
  el.voiceModal.classList.add('hidden');
}

function setVoiceBusy(busy) {
  state.voiceBusy = busy;
  el.btnVoiceSubmit.disabled = busy;
  el.voiceInput.disabled = busy;
  el.btnMicToggle.disabled = busy;
  el.voiceSubmitLabel.textContent = busy ? 'Interpretando…' : 'Aplicar';
  if (busy) {
    el.micStatus.textContent = 'Interpretando movimiento…';
  }
}

async function submitVoicePhrase(rawPhrase) {
  const texto = String(rawPhrase || '').trim();
  if (!texto || state.voiceBusy) return;

  voiceCapture.stop();
  el.voiceError.classList.add('hidden');
  setVoiceBusy(true);

  try {
    const productos = store.getAllProductsAcrossLocations().map((p) => ({
      id: p.id,
      ubicacion: p.ubicacion,
      categoria: p.categoria,
      nombre: p.nombre,
      unidad: p.unidad,
      cantidad_actual: p.cantidad_actual
    }));

    const result = await parseVoiceWithGemini({
      texto,
      ubicacionActual: state.ubicacion,
      productos,
      isDemoMode: store.mode === 'demo'
    });

    if (!result.operaciones || result.operaciones.length === 0) {
      el.voiceError.textContent =
        result.resumen || 'No pude detectar un producto o movimiento. Intenta ser un poco más específico.';
      el.voiceError.classList.remove('hidden');
      return;
    }

    const { applied, undo } = await store.applyVoiceOperations(result.operaciones, state.ubicacion);

    // Si el comando afectó la otra ubicación o categoría, saltar ahí si fue una única operación
    if (applied.length === 1) {
      state.ubicacion = applied[0].ubicacion;
      state.categoria = applied[0].categoria;
      persistUiState();
      render();
    }

    closeVoiceModal();

    const summaryText =
      applied.length === 1
        ? formatSingleApplied(applied[0])
        : `${applied.length} productos actualizados (${applied.map((a) => a.nombre).join(', ')})`;

    showToast(summaryText, {
      actionLabel: 'Deshacer',
      duration: 6500,
      onAction: async () => {
        await undo();
        showToast('Cambio revertido.');
      }
    });
  } catch (err) {
    console.error('[Voice]', err);
    el.voiceError.textContent = err.message || 'No se pudo procesar el comando de voz.';
    el.voiceError.classList.remove('hidden');
  } finally {
    setVoiceBusy(false);
    el.micStatus.textContent = isSpeechRecognitionSupported()
      ? 'Toca el micrófono o escribe la frase'
      : 'Escribe la frase para actualizar el inventario';
  }
}

function formatSingleApplied(item) {
  const loc = UBICACIONES[item.ubicacion]?.nombre || item.ubicacion;
  if (item.creado) {
    return `Agregado: ${item.nombre} (${formatQty(item.despues)} ${item.unidad}) · ${loc}`;
  }
  return `${item.nombre}: ${formatQty(item.antes)} → ${formatQty(item.despues)} ${item.unidad} · ${loc}`;
}

/* ==================== Eventos DOM ==================== */

function bindEvents() {
  // Sugerencias de unidades en datalist
  el.unidadesList.innerHTML = UNIDADES_SUGERIDAS.map((u) => `<option value="${escapeHtml(u)}"></option>`).join('');

  // Selector Casa / Finca
  [el.tabCasa, el.tabFinca].forEach((btn) => {
    btn.addEventListener('click', () => {
      const loc = btn.dataset.location;
      if (loc === state.ubicacion) return;
      state.ubicacion = loc;
      state.searchQuery = '';
      el.searchInput.value = '';
      persistUiState();
      render();
    });
  });

  // Categorías
  el.categoryTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const cat = tab.dataset.category;
      if (cat === state.categoria) return;
      state.categoria = cat;
      state.searchQuery = '';
      el.searchInput.value = '';
      persistUiState();
      render();
    });
  });

  // Sección Por comprar
  el.btnToggleShopping.addEventListener('click', () => {
    state.shoppingCollapsed = !state.shoppingCollapsed;
    render();
  });

  el.btnCopyShopping.addEventListener('click', handleCopyShoppingList);

  el.shoppingList.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-action="quick-restock"]');
    if (!btn) return;
    handleAdjust(btn.dataset.category, btn.dataset.id, 1);
  });

  // Lista de productos (delegación de eventos)
  el.productList.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const { action, id, category } = target.dataset;

    if (action === 'inc') {
      handleAdjust(category, id, 1);
    } else if (action === 'dec') {
      handleAdjust(category, id, -1);
    } else if (action === 'edit') {
      const product = store.findProductById(state.ubicacion, category, id);
      if (product) openProductModal(product);
    }
  });

  // Búsqueda
  el.searchInput.addEventListener('input', () => {
    state.searchQuery = el.searchInput.value;
    render();
  });

  el.btnClearSearch.addEventListener('click', () => {
    state.searchQuery = '';
    el.searchInput.value = '';
    el.searchInput.focus();
    render();
  });

  // Botones de agregar y sembrar ejemplos
  el.btnOpenAddTop.addEventListener('click', () => openProductModal(null));
  el.btnEmptyAdd.addEventListener('click', () => openProductModal(null));

  el.btnSeedSample.addEventListener('click', async () => {
    el.btnSeedSample.disabled = true;
    try {
      await store.seedSampleData(state.ubicacion);
      showToast(`Lista inicial cargada en ${UBICACIONES[state.ubicacion].nombre}.`);
    } catch (err) {
      console.error(err);
      showToast('No se pudieron cargar los ejemplos.', { type: 'error' });
    } finally {
      el.btnSeedSample.disabled = false;
    }
  });

  el.btnDismissDemo.addEventListener('click', () => {
    state.demoBannerDismissed = true;
    render();
  });

  // Modal de producto
  el.btnCloseProductModal.addEventListener('click', closeProductModal);
  el.btnCancelProduct.addEventListener('click', closeProductModal);
  el.productModal.addEventListener('click', (event) => {
    if (event.target === el.productModal) closeProductModal();
  });
  el.productForm.addEventListener('submit', handleSaveProduct);

  el.btnDeleteProduct.addEventListener('click', () => {
    el.btnDeleteProduct.classList.add('hidden');
    el.btnConfirmDelete.classList.remove('hidden');
  });
  el.btnConfirmDelete.addEventListener('click', handleDeleteProduct);

  // Modal de voz
  el.btnVoiceFab.addEventListener('click', openVoiceModal);
  el.btnCloseVoiceModal.addEventListener('click', closeVoiceModal);
  el.voiceModal.addEventListener('click', (event) => {
    if (event.target === el.voiceModal) closeVoiceModal();
  });

  el.btnMicToggle.addEventListener('click', () => {
    el.voiceError.classList.add('hidden');
    if (voiceCapture.isListening) {
      voiceCapture.stop();
    } else {
      voiceCapture.start();
    }
  });

  el.voiceForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitVoicePhrase(el.voiceInput.value);
  });

  el.exampleChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const phrase = chip.dataset.phrase || '';
      el.voiceInput.value = phrase;
      submitVoicePhrase(phrase);
    });
  });

  // Escape para cerrar modales en escritorio
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!el.productModal.classList.contains('hidden')) closeProductModal();
    if (!el.voiceModal.classList.contains('hidden')) closeVoiceModal();
  });

  // Instalación PWA (beforeinstallprompt)
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.deferredInstallPrompt = event;
    el.btnInstallPwa.classList.remove('hidden');
  });

  el.btnInstallPwa.addEventListener('click', async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    const { outcome } = await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    el.btnInstallPwa.classList.add('hidden');
    if (outcome === 'accepted') {
      showToast('Aplicación instalada en tu dispositivo.');
    }
  });

  window.addEventListener('appinstalled', () => {
    state.deferredInstallPrompt = null;
    el.btnInstallPwa.classList.add('hidden');
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[PWA] No se pudo registrar el Service Worker:', err);
    });
  });
}

/* ==================== Arranque ==================== */

async function bootstrap() {
  bindEvents();
  registerServiceWorker();
  store.subscribe(() => render());
  await store.init();
  render();
}

bootstrap();
