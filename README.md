# Despensa · Inventario Casa y Finca (PWA)

Progressive Web App (PWA) liviana en **HTML, CSS y JavaScript vanilla** (sin frameworks ni pasos de compilación) para llevar el inventario diario de una **Casa** y una **Finca**, sincronizada en tiempo real con **Firebase Firestore** (plan gratuito Spark) y con entrada por voz en español interpretada por **Gemini** a través de una función serverless en **Vercel** (plan gratuito Hobby).

---

## Características

- **Selector Casa / Finca**: misma estructura espejo en ambas ubicaciones (sin límite de productos en Finca), con acento visual diferenciado para evitar editar el lugar equivocado.
- **3 categorías por ubicación**:
  - `nevera`: lácteos, huevos, bebidas y refrigerados.
  - `mercado_grano`: granos, despensa seca y aseo del hogar.
  - `mercado_plaza`: carnes/proteína, frutas y verduras.
- **Ajuste rápido `−` / `+`**: botones táctiles grandes pensados para uso con una mano en celular; tocar el producto permite editar cantidad exacta, unidad, mínimo o categoría.
- **Alertas automáticas y sección «Por comprar»**: cualquier producto con `cantidad_actual <= cantidad_minima` o en `0` se resalta visualmente y sube automáticamente a la sección **Por comprar** (con botón de reabasto rápido `+1` y botón para copiar la lista y enviarla por WhatsApp).
- **Entrada por voz (Web Speech API + Gemini)**: toca el botón flotante **Dictar** y di frases naturales como *"se acabó el arroz"*, *"compré 10 huevos"* o *"en la finca compramos 2 bultos de papa"*. La frase pasa por `/api/parse-voice` (serverless en Vercel con `GEMINI_API_KEY`, nunca expuesta en el navegador), actualiza Firestore automáticamente y ofrece botón **Deshacer** por si quieres revertir.
- **Sincronización en tiempo real sin login + soporte offline**: usa `onSnapshot` y caché persistente de Firestore (IndexedDB), ideal cuando se va la señal en la finca.
- **Instalable como PWA**: incluye `manifest.json`, Service Worker (`sw.js`) e íconos listos para Android y iPhone.

---

## Estructura de datos en Firestore

```text
ubicaciones (colección)
├── casa (documento)
│   ├── nevera (subcolección)
│   │   └── {productoId} -> { nombre, cantidad_actual, unidad, cantidad_minima, fecha_actualizacion }
│   ├── mercado_grano (subcolección)
│   │   └── {productoId} -> { nombre, cantidad_actual, unidad, cantidad_minima, fecha_actualizacion }
│   └── mercado_plaza (subcolección)
│       └── {productoId} -> { nombre, cantidad_actual, unidad, cantidad_minima, fecha_actualizacion }
└── finca (documento)
    ├── nevera (subcolección)
    ├── mercado_grano (subcolección)
    └── mercado_plaza (subcolección)
```

> Usar subcolecciones por categoría evita el límite de 1 MiB por documento de Firestore, permitiendo que la **Finca** (y la Casa) manejen un inventario amplio sin límite de productos y con sincronización sin conflictos entre celulares.

---

## Paso 1: Configurar Firebase Firestore (Plan gratuito Spark)

1. Entra a [Firebase Console](https://console.firebase.google.com/) y haz clic en **Agregar proyecto** (puedes desactivar Google Analytics).
2. En el menú izquierdo ve a **Compilación → Firestore Database** y haz clic en **Crear base de datos**:
   - Elige la ubicación más cercana (por ejemplo `us-east1` o `southamerica-east1`).
   - Selecciona **Iniciar en modo de producción**.
3. Ve a la pestaña **Reglas** de Firestore, pega el contenido del archivo [`firestore.rules`](./firestore.rules) de este repositorio y haz clic en **Publicar**.
   - Estas reglas permiten el uso personal/familiar sin login, pero restringen las lecturas y escrituras estrictamente a `ubicaciones/casa` y `ubicaciones/finca` y validan los tipos de cada producto.
4. Ve a **Configuración del proyecto** (ícono de engranaje) → **Tus apps** → haz clic en el ícono web **`</>`**, ponle un nombre (ej. `Despensa PWA`) y registra la app.
5. Copia el objeto `firebaseConfig` que te muestra Firebase y pégalo en [`js/firebase-config.js`](./js/firebase-config.js):

```js
export const firebaseConfig = {
  apiKey: 'AIzaSy...',
  authDomain: 'tu-proyecto.firebaseapp.com',
  projectId: 'tu-proyecto',
  storageBucket: 'tu-proyecto.firebasestorage.app',
  messagingSenderId: '123456789',
  appId: '1:123456789:web:abcdef'
};
```

> **Nota:** Mientras `js/firebase-config.js` mantenga los valores de ejemplo (`TU_API_KEY`), la app arranca automáticamente en **Modo local de prueba** (`localStorage`) con productos de ejemplo para que puedas probarla de inmediato. Apenas pegues tus credenciales reales, cambiará sola a sincronización en vivo con Firestore.

---

## Paso 2: Configurar la clave de IA (Groq, OpenRouter o Gemini)

La función serverless [`api/parse-voice.js`](./api/parse-voice.js) soporta tres proveedores gratuitos y **cambia automáticamente al siguiente si uno se satura (error 429)**:

1. **Groq (recomendado: ultrarrápido y muy estable):** crea tu clave gratis sin tarjeta en [console.groq.com/keys](https://console.groq.com/keys) y guárdala en Vercel como **`GROQ_API_KEY`**.
2. **OpenRouter (múltiples modelos `:free`):** crea tu clave gratis en [openrouter.ai/keys](https://openrouter.ai/keys) y guárdala en Vercel como **`OPENROUTER_API_KEY`** (usa `openrouter/free` por defecto).
3. **Google Gemini:** crea tu clave en [aistudio.google.com/apikey](https://aistudio.google.com/apikey) y guárdala en Vercel como **`GEMINI_API_KEY`**.

> **Nunca pegues ninguna de estas claves en el frontend ni la subas a GitHub.** Se configuran únicamente en **Vercel → Settings → Environment Variables** (y en `.env.local` para pruebas locales). Puedes configurar una sola o combinar varias para respaldo automático.

---

## Paso 3: Desplegar en Vercel (un solo comando)

### Opción A — Un solo comando desde la terminal (Vercel CLI)

1. Configura tus credenciales de Firebase en `js/firebase-config.js`.
2. Despliega en producción con un solo comando (la primera vez te pedirá iniciar sesión en Vercel):

```bash
npx vercel --prod
```

3. Agrega la variable de entorno `GEMINI_API_KEY` en Vercel y vuelve a desplegar (o agrégala en la web de Vercel):

```bash
npx vercel env add GEMINI_API_KEY production
npx vercel --prod
```

*(Opcional)* Si deseas usar otro modelo de Gemini distinto a `gemini-2.5-flash`, también puedes definir `GEMINI_MODEL`.

### Opción B — Conectar el repositorio desde el panel de Vercel

1. Entra a [vercel.com/new](https://vercel.com/new) e importa este repositorio de GitHub.
2. Framework Preset: **Other** (sin comando de build, directorio de salida raíz `.`).
3. En **Environment Variables**, añade:
   - Name: `GEMINI_API_KEY`
   - Value: *(tu API key de Google AI Studio)*
4. Haz clic en **Deploy**. Cada `git push` desplegará automáticamente los cambios.

---

## Desarrollo local

Si quieres probar la app junto con la función serverless `/api/parse-voice` en tu computador:

```bash
cp .env.example .env.local
# Edita .env.local y coloca tu GEMINI_API_KEY
npx vercel dev
```

Abre la URL local que muestre Vercel (normalmente `http://localhost:3000`).

---

## Instalar en el celular (PWA)

Una vez desplegada en tu URL `https://tu-app.vercel.app`:

- **Android (Chrome)**: abre la URL y toca el botón **Instalar** en la barra superior de la app (o menú `⋮` → **Instalar aplicación** / **Agregar a la pantalla principal**).
- **iPhone / iPad (Safari)**: abre la URL en Safari, toca el botón **Compartir** (`□↑`) y elige **Agregar a pantalla de inicio**.

Todos los celulares que abran la misma URL compartirán exactamente el mismo inventario de Casa y Finca en tiempo real.

---

## Estructura del proyecto

```text
├── api/
│   └── parse-voice.js      # Función serverless de Vercel -> Gemini API (usa GEMINI_API_KEY)
├── css/
│   └── styles.css          # Estilos mobile-first vanilla CSS
├── icons/                  # Íconos PNG y SVG para PWA (192, 512, apple-touch-icon)
├── js/
│   ├── app.js              # Interfaz, eventos, alertas, modales e instalación PWA
│   ├── firebase-config.js  # Credenciales de tu proyecto Firebase
│   ├── store.js            # Sincronización en tiempo real con Firestore + modo demo
│   └── voice.js            # Web Speech API (es-CO) + cliente de /api/parse-voice
├── firestore.rules         # Reglas de seguridad listas para Firebase Console
├── index.html              # Entrada principal HTML5
├── manifest.json           # Web App Manifest instalable
├── sw.js                   # Service Worker para caché offline del app shell
├── vercel.json             # Cabeceras PWA y configuración para Vercel
└── package.json            # Scripts rápidos (`npm run dev`, `npm run deploy`)
```
