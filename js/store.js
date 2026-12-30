import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';

export const UBICACIONES = {
  casa: {
    id: 'casa',
    nombre: 'Casa',
    subtitulo: 'Inventario del hogar'
  },
  finca: {
    id: 'finca',
    nombre: 'Finca',
    subtitulo: 'Stock amplio y despensa rural'
  }
};

export const CATEGORIAS = [
  {
    id: 'nevera',
    nombre: 'Nevera',
    nombreCorto: 'Nevera',
    descripcion: 'Lácteos, bebidas, huevos y refrigerados'
  },
  {
    id: 'mercado_grano',
    nombre: 'Mercado de grano',
    nombreCorto: 'Grano y aseo',
    descripcion: 'Granos, despensa seca y productos de aseo'
  },
  {
    id: 'mercado_plaza',
    nombre: 'Mercado de plaza',
    nombreCorto: 'Plaza y proteína',
    descripcion: 'Carnes, proteínas, frutas y verduras'
  }
];

export const CATEGORIA_IDS = CATEGORIAS.map((c) => c.id);
export const UBICACION_IDS = Object.keys(UBICACIONES);

export const UNIDADES_SUGERIDAS = [
  'und',
  'kg',
  'lb',
  'g',
  'L',
  'ml',
  'paquete',
  'bolsa',
  'botella',
  'frasco',
  'caja',
  'cubeta',
  'bandeja',
  'bulto',
  'atado',
  'galón'
];

const DEMO_STORAGE_KEY = 'despensa_casa_finca_demo_v1';
const FIREBASE_SDK_VERSION = '11.6.1';

/**
 * Datos iniciales realistas para probar la app (y opcionales para sembrar Firestore).
 * Casa y Finca comparten exactamente la misma estructura, pero Finca ilustra
 * un stock más amplio (sin límite de productos).
 */
export function getSampleSeedData(ubicacion) {
  const now = new Date().toISOString();

  if (ubicacion === 'finca') {
    return {
      nevera: [
        { nombre: 'Leche entera', cantidad_actual: 4, unidad: 'L', cantidad_minima: 2, fecha_actualizacion: now },
        { nombre: 'Huevos criollos', cantidad_actual: 1, unidad: 'cubeta', cantidad_minima: 2, fecha_actualizacion: now },
        { nombre: 'Queso campesino', cantidad_actual: 2, unidad: 'lb', cantidad_minima: 1, fecha_actualizacion: now },
        { nombre: 'Mantequilla', cantidad_actual: 0, unidad: 'paquete', cantidad_minima: 1, fecha_actualizacion: now }
      ],
      mercado_grano: [
        { nombre: 'Arroz blanco', cantidad_actual: 10, unidad: 'kg', cantidad_minima: 4, fecha_actualizacion: now },
        { nombre: 'Fríjol cargamanto', cantidad_actual: 3, unidad: 'kg', cantidad_minima: 2, fecha_actualizacion: now },
        { nombre: 'Panela en bloque', cantidad_actual: 2, unidad: 'paquete', cantidad_minima: 2, fecha_actualizacion: now },
        { nombre: 'Café molido', cantidad_actual: 1, unidad: 'lb', cantidad_minima: 2, fecha_actualizacion: now },
        { nombre: 'Aceite vegetal', cantidad_actual: 2, unidad: 'galón', cantidad_minima: 1, fecha_actualizacion: now },
        { nombre: 'Detergente en polvo', cantidad_actual: 1, unidad: 'bolsa', cantidad_minima: 1, fecha_actualizacion: now },
        { nombre: 'Limpido / Cloro', cantidad_actual: 0, unidad: 'galón', cantidad_minima: 1, fecha_actualizacion: now },
        { nombre: 'Papel higiénico', cantidad_actual: 12, unidad: 'und', cantidad_minima: 6, fecha_actualizacion: now }
      ],
      mercado_plaza: [
        { nombre: 'Pollo campesino', cantidad_actual: 3, unidad: 'und', cantidad_minima: 2, fecha_actualizacion: now },
        { nombre: 'Carne de res', cantidad_actual: 4, unidad: 'lb', cantidad_minima: 2, fecha_actualizacion: now },
        { nombre: 'Plátano verde', cantidad_actual: 8, unidad: 'und', cantidad_minima: 6, fecha_actualizacion: now },
        { nombre: 'Papa pastusa', cantidad_actual: 1, unidad: 'bulto', cantidad_minima: 1, fecha_actualizacion: now },
        { nombre: 'Tomate chonto', cantidad_actual: 2, unidad: 'lb', cantidad_minima: 3, fecha_actualizacion: now },
        { nombre: 'Cebolla larga', cantidad_actual: 2, unidad: 'atado', cantidad_minima: 1, fecha_actualizacion: now }
      ]
    };
  }

  return {
    nevera: [
      { nombre: 'Leche', cantidad_actual: 1, unidad: 'L', cantidad_minima: 2, fecha_actualizacion: now },
      { nombre: 'Huevos', cantidad_actual: 12, unidad: 'und', cantidad_minima: 6, fecha_actualizacion: now },
      { nombre: 'Queso tajado', cantidad_actual: 1, unidad: 'paquete', cantidad_minima: 1, fecha_actualizacion: now },
      { nombre: 'Yogur griego', cantidad_actual: 3, unidad: 'und', cantidad_minima: 2, fecha_actualizacion: now }
    ],
    mercado_grano: [
      { nombre: 'Arroz', cantidad_actual: 0, unidad: 'kg', cantidad_minima: 1, fecha_actualizacion: now },
      { nombre: 'Café molido', cantidad_actual: 2, unidad: 'paquete', cantidad_minima: 1, fecha_actualizacion: now },
      { nombre: 'Aceite de oliva', cantidad_actual: 1, unidad: 'botella', cantidad_minima: 1, fecha_actualizacion: now },
      { nombre: 'Jabón de loza', cantidad_actual: 2, unidad: 'botella', cantidad_minima: 1, fecha_actualizacion: now },
      { nombre: 'Papel higiénico', cantidad_actual: 6, unidad: 'und', cantidad_minima: 4, fecha_actualizacion: now }
    ],
    mercado_plaza: [
      { nombre: 'Pechuga de pollo', cantidad_actual: 2, unidad: 'lb', cantidad_minima: 1, fecha_actualizacion: now },
      { nombre: 'Aguacate Hass', cantidad_actual: 1, unidad: 'und', cantidad_minima: 2, fecha_actualizacion: now },
      { nombre: 'Tomate chonto', cantidad_actual: 4, unidad: 'und', cantidad_minima: 3, fecha_actualizacion: now },
      { nombre: 'Cilantro', cantidad_actual: 1, unidad: 'atado', cantidad_minima: 1, fecha_actualizacion: now }
    ]
  };
}

function emptyLocationState() {
  return {
    nevera: [],
    mercado_grano: [],
    mercado_plaza: []
  };
}

function normalizeNumber(val, fallback = 0) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.round(num * 100) / 100;
}

function normalizeTimestamp(value) {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value.toDate === 'function') return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return new Date().toISOString();
}

function generateLocalId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 12);
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export class InventoryStore {
  constructor() {
    this.mode = 'demo'; // 'firebase' | 'demo'
    this.syncStatus = 'connecting'; // 'synced' | 'offline' | 'connecting' | 'demo' | 'error'
    this.syncMessage = '';
    this.data = {
      casa: emptyLocationState(),
      finca: emptyLocationState()
    };
    this.listeners = new Set();
    this.unsubscribers = [];
    this.db = null;
    this.fs = null; // Firestore modular functions
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    for (const listener of this.listeners) {
      listener(this.getSnapshot());
    }
  }

  getSnapshot() {
    return {
      mode: this.mode,
      syncStatus: this.syncStatus,
      syncMessage: this.syncMessage,
      data: this.data
    };
  }

  async init() {
    window.addEventListener('online', () => {
      if (this.mode === 'firebase') {
        this.syncStatus = 'synced';
        this.syncMessage = '';
        this.notify();
      }
    });

    window.addEventListener('offline', () => {
      if (this.mode === 'firebase') {
        this.syncStatus = 'offline';
        this.syncMessage = 'Sin internet · cambios guardados localmente';
        this.notify();
      }
    });

    if (isFirebaseConfigured()) {
      try {
        await this._initFirebase();
        return { mode: 'firebase' };
      } catch (err) {
        console.error('[InventoryStore] Error conectando con Firestore:', err);
        this.syncStatus = 'error';
        this.syncMessage = 'No se pudo conectar a Firestore. Revisa tu configuración y reglas.';
        this.notify();
        return { mode: 'firebase', error: err };
      }
    }

    this._initDemo();
    return { mode: 'demo' };
  }

  async _initFirebase() {
    this.mode = 'firebase';
    this.syncStatus = 'connecting';
    this.notify();

    const [appMod, fsMod] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
    ]);

    this.fs = fsMod;
    const app = appMod.initializeApp(firebaseConfig);

    // Habilitar persistencia local para que la finca funcione incluso sin señal
    try {
      this.db = fsMod.initializeFirestore(app, {
        localCache: fsMod.persistentLocalCache({
          tabManager: fsMod.persistentMultipleTabManager()
        })
      });
    } catch {
      this.db = fsMod.getFirestore(app);
    }

    // Asegurar que existan los documentos raíz ubicaciones/casa y ubicaciones/finca
    await Promise.all(
      UBICACION_IDS.map((ubicacionId) => this._ensureLocationDoc(ubicacionId).catch(() => {}))
    );

    // Suscribirse en tiempo real a las 3 categorías de cada ubicación
    for (const ubicacionId of UBICACION_IDS) {
      for (const categoriaId of CATEGORIA_IDS) {
        const colRef = fsMod.collection(this.db, 'ubicaciones', ubicacionId, categoriaId);
        const q = fsMod.query(colRef, fsMod.orderBy('nombre'));

        const unsub = fsMod.onSnapshot(
          q,
          { includeMetadataChanges: true },
          (snapshot) => {
            const items = snapshot.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ubicacion: ubicacionId,
                categoria: categoriaId,
                nombre: String(d.nombre || '').trim(),
                cantidad_actual: normalizeNumber(d.cantidad_actual, 0),
                unidad: String(d.unidad || 'und').trim() || 'und',
                cantidad_minima: normalizeNumber(d.cantidad_minima, 1),
                fecha_actualizacion: normalizeTimestamp(d.fecha_actualizacion)
              };
            });

            this.data[ubicacionId][categoriaId] = items;
            this.syncStatus = !navigator.onLine
              ? 'offline'
              : snapshot.metadata.fromCache && snapshot.metadata.hasPendingWrites
                ? 'offline'
                : 'synced';
            this.syncMessage = '';
            this.notify();
          },
          (error) => {
            console.error(`[Firestore] Error escuchando ${ubicacionId}/${categoriaId}:`, error);
            this.syncStatus = 'error';
            this.syncMessage =
              error.code === 'permission-denied'
                ? 'Permisos denegados en Firestore. Revisa las reglas de seguridad.'
                : 'Error de sincronización con Firestore.';
            this.notify();
          }
        );

        this.unsubscribers.push(unsub);
      }
    }
  }

  async _ensureLocationDoc(ubicacionId) {
    if (!this.db || !this.fs) return;
    const { doc, setDoc, serverTimestamp } = this.fs;
    const locRef = doc(this.db, 'ubicaciones', ubicacionId);
    await setDoc(
      locRef,
      {
        nombre: UBICACIONES[ubicacionId]?.nombre || ubicacionId,
        categorias: CATEGORIA_IDS,
        fecha_actualizacion: serverTimestamp()
      },
      { merge: true }
    );
  }

  _initDemo() {
    this.mode = 'demo';
    this.syncStatus = 'demo';
    this.syncMessage = 'Modo local de prueba';

    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed?.casa && parsed?.finca) {
          this.data = parsed;
          this.notify();
          return;
        }
      } catch {
        // Reconstruir datos de ejemplo si el JSON está corrupto
      }
    }

    for (const ubicacionId of UBICACION_IDS) {
      const seed = getSampleSeedData(ubicacionId);
      for (const categoriaId of CATEGORIA_IDS) {
        this.data[ubicacionId][categoriaId] = seed[categoriaId].map((item) => ({
          ...item,
          id: generateLocalId(),
          ubicacion: ubicacionId,
          categoria: categoriaId
        }));
      }
    }

    this._saveDemo();
    this.notify();
  }

  _saveDemo() {
    if (this.mode !== 'demo') return;
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('[DemoStore] No se pudo guardar en localStorage:', err);
    }
  }

  getProducts(ubicacion, categoria) {
    const list = this.data[ubicacion]?.[categoria] || [];
    return [...list].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  getAllProducts(ubicacion) {
    return CATEGORIA_IDS.flatMap((cat) => this.getProducts(ubicacion, cat));
  }

  getAllProductsAcrossLocations() {
    return UBICACION_IDS.flatMap((ub) => this.getAllProducts(ub));
  }

  getLowStockProducts(ubicacion) {
    return this.getAllProducts(ubicacion)
      .filter((item) => item.cantidad_actual <= item.cantidad_minima)
      .sort((a, b) => {
        // Primero los agotados (0), luego los más cercanos a 0
        if (a.cantidad_actual === 0 && b.cantidad_actual > 0) return -1;
        if (b.cantidad_actual === 0 && a.cantidad_actual > 0) return 1;
        const ratioA = a.cantidad_minima > 0 ? a.cantidad_actual / a.cantidad_minima : 0;
        const ratioB = b.cantidad_minima > 0 ? b.cantidad_actual / b.cantidad_minima : 0;
        if (ratioA !== ratioB) return ratioA - ratioB;
        return a.nombre.localeCompare(b.nombre, 'es');
      });
  }

  findProductById(ubicacion, categoria, id) {
    return (this.data[ubicacion]?.[categoria] || []).find((p) => p.id === id) || null;
  }

  findProductByName(ubicacion, nombre) {
    const target = normalizeText(nombre);
    if (!target) return null;

    const all = this.getAllProducts(ubicacion);
    const exact = all.find((p) => normalizeText(p.nombre) === target);
    if (exact) return exact;

    const includes = all.find((p) => {
      const n = normalizeText(p.nombre);
      return n.includes(target) || target.includes(n);
    });
    return includes || null;
  }

  async addProduct(ubicacion, categoria, productData) {
    const clean = {
      nombre: String(productData.nombre || '').trim(),
      cantidad_actual: normalizeNumber(productData.cantidad_actual, 0),
      unidad: String(productData.unidad || 'und').trim() || 'und',
      cantidad_minima: normalizeNumber(productData.cantidad_minima, 1)
    };

    if (!clean.nombre) throw new Error('El nombre del producto es obligatorio.');
    if (!UBICACIONES[ubicacion]) throw new Error('Ubicación inválida.');
    if (!CATEGORIA_IDS.includes(categoria)) throw new Error('Categoría inválida.');

    if (this.mode === 'firebase') {
      const { collection, addDoc, serverTimestamp } = this.fs;
      await this._ensureLocationDoc(ubicacion);
      const colRef = collection(this.db, 'ubicaciones', ubicacion, categoria);
      const docRef = await addDoc(colRef, {
        ...clean,
        fecha_actualizacion: serverTimestamp()
      });
      return docRef.id;
    }

    const id = generateLocalId();
    const record = {
      id,
      ubicacion,
      categoria,
      ...clean,
      fecha_actualizacion: new Date().toISOString()
    };
    this.data[ubicacion][categoria].push(record);
    this._saveDemo();
    this.notify();
    return id;
  }

  async updateProduct(ubicacion, oldCategoria, id, updatedData) {
    const newCategoria = updatedData.categoria || oldCategoria;
    const clean = {
      nombre: String(updatedData.nombre || '').trim(),
      cantidad_actual: normalizeNumber(updatedData.cantidad_actual, 0),
      unidad: String(updatedData.unidad || 'und').trim() || 'und',
      cantidad_minima: normalizeNumber(updatedData.cantidad_minima, 1)
    };

    if (!clean.nombre) throw new Error('El nombre del producto es obligatorio.');

    if (this.mode === 'firebase') {
      const { doc, setDoc, updateDoc, deleteDoc, serverTimestamp } = this.fs;

      if (newCategoria !== oldCategoria) {
        const newRef = doc(this.db, 'ubicaciones', ubicacion, newCategoria, id);
        const oldRef = doc(this.db, 'ubicaciones', ubicacion, oldCategoria, id);
        await setDoc(newRef, {
          ...clean,
          fecha_actualizacion: serverTimestamp()
        });
        await deleteDoc(oldRef);
      } else {
        const ref = doc(this.db, 'ubicaciones', ubicacion, oldCategoria, id);
        await updateDoc(ref, {
          ...clean,
          fecha_actualizacion: serverTimestamp()
        });
      }
      return;
    }

    const list = this.data[ubicacion][oldCategoria];
    const index = list.findIndex((p) => p.id === id);
    if (index === -1) return;

    const updatedRecord = {
      ...list[index],
      ...clean,
      categoria: newCategoria,
      fecha_actualizacion: new Date().toISOString()
    };

    if (newCategoria !== oldCategoria) {
      list.splice(index, 1);
      this.data[ubicacion][newCategoria].push(updatedRecord);
    } else {
      list[index] = updatedRecord;
    }

    this._saveDemo();
    this.notify();
  }

  async setQuantity(ubicacion, categoria, id, newQuantity) {
    const qty = normalizeNumber(newQuantity, 0);

    if (this.mode === 'firebase') {
      const { doc, updateDoc, serverTimestamp } = this.fs;
      const ref = doc(this.db, 'ubicaciones', ubicacion, categoria, id);
      await updateDoc(ref, {
        cantidad_actual: qty,
        fecha_actualizacion: serverTimestamp()
      });
      return qty;
    }

    const item = this.findProductById(ubicacion, categoria, id);
    if (!item) return qty;
    item.cantidad_actual = qty;
    item.fecha_actualizacion = new Date().toISOString();
    this._saveDemo();
    this.notify();
    return qty;
  }

  async adjustQuantity(ubicacion, categoria, id, delta) {
    const item = this.findProductById(ubicacion, categoria, id);
    if (!item) return 0;
    const nextQty = Math.max(0, Math.round((item.cantidad_actual + delta) * 100) / 100);
    return this.setQuantity(ubicacion, categoria, id, nextQty);
  }

  async deleteProduct(ubicacion, categoria, id) {
    if (this.mode === 'firebase') {
      const { doc, deleteDoc } = this.fs;
      const ref = doc(this.db, 'ubicaciones', ubicacion, categoria, id);
      await deleteDoc(ref);
      return;
    }

    this.data[ubicacion][categoria] = this.data[ubicacion][categoria].filter((p) => p.id !== id);
    this._saveDemo();
    this.notify();
  }

  async seedSampleData(ubicacion) {
    const seed = getSampleSeedData(ubicacion);
    const promises = [];

    for (const categoriaId of CATEGORIA_IDS) {
      for (const item of seed[categoriaId]) {
        promises.push(this.addProduct(ubicacion, categoriaId, item));
      }
    }

    await Promise.all(promises);
  }

  /**
   * Aplica las operaciones interpretadas por Gemini a Firestore (o Demo local)
   * y devuelve instantáneas para permitir "Deshacer" con un toque.
   */
  async applyVoiceOperations(operaciones, fallbackUbicacion = 'casa') {
    const applied = [];
    const undoActions = [];

    for (const op of operaciones) {
      const ubicacion = UBICACIONES[op.ubicacion] ? op.ubicacion : fallbackUbicacion;
      let existing = null;

      if (op.producto_id) {
        for (const cat of CATEGORIA_IDS) {
          const found = this.findProductById(ubicacion, cat, op.producto_id);
          if (found) {
            existing = found;
            break;
          }
        }
      }

      if (!existing && op.nombre) {
        existing = this.findProductByName(ubicacion, op.nombre);
      }

      const cantidad = normalizeNumber(op.cantidad, 1);

      if (existing) {
        const previousQty = existing.cantidad_actual;
        let nextQty = previousQty;

        if (op.tipo === 'agotado') {
          nextQty = 0;
        } else if (op.tipo === 'reabasto') {
          nextQty = Math.round((previousQty + (cantidad > 0 ? cantidad : 1)) * 100) / 100;
        } else if (op.tipo === 'consumo') {
          nextQty = Math.max(0, Math.round((previousQty - (cantidad > 0 ? cantidad : 1)) * 100) / 100);
        } else if (op.tipo === 'fijar') {
          nextQty = cantidad;
        }

        await this.setQuantity(ubicacion, existing.categoria, existing.id, nextQty);

        applied.push({
          accion: op.tipo,
          nombre: existing.nombre,
          ubicacion,
          categoria: existing.categoria,
          antes: previousQty,
          despues: nextQty,
          unidad: existing.unidad,
          creado: false
        });

        undoActions.push(async () => {
          await this.setQuantity(ubicacion, existing.categoria, existing.id, previousQty);
        });
      } else if (op.nombre) {
        const categoria = CATEGORIA_IDS.includes(op.categoria) ? op.categoria : 'mercado_grano';
        const unidad = String(op.unidad || 'und').trim() || 'und';
        const initialQty =
          op.tipo === 'agotado' || op.tipo === 'consumo'
            ? 0
            : op.tipo === 'fijar'
              ? cantidad
              : cantidad > 0
                ? cantidad
                : 1;

        const createdId = await this.addProduct(ubicacion, categoria, {
          nombre: op.nombre,
          cantidad_actual: initialQty,
          unidad,
          cantidad_minima: 1
        });

        applied.push({
          accion: op.tipo,
          nombre: op.nombre,
          ubicacion,
          categoria,
          antes: null,
          despues: initialQty,
          unidad,
          creado: true
        });

        undoActions.push(async () => {
          await this.deleteProduct(ubicacion, categoria, createdId);
        });
      }
    }

    return {
      applied,
      undo: async () => {
        for (const fn of undoActions) {
          await fn();
        }
      }
    };
  }
}
