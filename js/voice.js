import { normalizeText } from './store.js';

const SpeechRecognitionCtor =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition || null
    : null;

export function isSpeechRecognitionSupported() {
  return Boolean(SpeechRecognitionCtor);
}

/**
 * Envuelve la Web Speech API en español (es-CO) con transcripción en vivo.
 */
export class VoiceCapture {
  constructor({ onInterim, onFinal, onError, onStateChange }) {
    this.onInterim = onInterim || (() => {});
    this.onFinal = onFinal || (() => {});
    this.onError = onError || (() => {});
    this.onStateChange = onStateChange || (() => {});
    this.recognition = null;
    this.isListening = false;
    this.lastTranscript = '';
  }

  start() {
    if (!SpeechRecognitionCtor) {
      this.onError('Tu navegador no soporta dictado por voz. Puedes escribir la frase aquí abajo.');
      return false;
    }

    if (this.isListening) {
      this.stop();
      return false;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = 'es-CO';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    this.lastTranscript = '';
    this.recognition = recognition;

    recognition.onstart = () => {
      this.isListening = true;
      this.onStateChange('listening');
    };

    recognition.onresult = (event) => {
      let interim = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += transcript;
        } else {
          interim += transcript;
        }
      }

      const combined = (finalChunk || interim).trim();
      if (combined) {
        this.lastTranscript = combined;
        this.onInterim(combined);
      }

      if (finalChunk.trim()) {
        this.isListening = false;
        this.onStateChange('idle');
        this.onFinal(finalChunk.trim());
      }
    };

    recognition.onerror = (event) => {
      this.isListening = false;
      this.onStateChange('idle');

      const messages = {
        'not-allowed': 'Permiso de micrófono denegado. Actívalo en los ajustes del navegador o escribe la frase.',
        'no-speech': 'No escuché nada. Intenta hablar un poco más cerca del micrófono.',
        'audio-capture': 'No se detectó un micrófono disponible en este dispositivo.',
        network: 'Error de red en el reconocimiento de voz. Puedes escribir la frase directamente.',
        aborted: ''
      };

      const msg = messages[event.error] ?? 'No se pudo capturar el audio. Puedes escribir la frase.';
      if (msg) this.onError(msg);
    };

    recognition.onend = () => {
      const wasListening = this.isListening;
      this.isListening = false;
      this.onStateChange('idle');
      if (wasListening && this.lastTranscript) {
        this.onFinal(this.lastTranscript);
      }
    };

    try {
      recognition.start();
      return true;
    } catch (err) {
      console.error('[VoiceCapture] Error iniciando micrófono:', err);
      this.isListening = false;
      this.onStateChange('idle');
      this.onError('No fue posible iniciar el micrófono.');
      return false;
    }
  }

  stop() {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch {
        // Ignorar si ya se detuvo
      }
    }
    this.isListening = false;
    this.onStateChange('idle');
  }
}

/**
 * Envía la frase capturada al endpoint serverless de Vercel (/api/parse-voice),
 * el cual consulta Gemini usando GEMINI_API_KEY en el servidor.
 */
export async function parseVoiceWithGemini({ texto, ubicacionActual, productos, isDemoMode }) {
  try {
    const response = await fetch('/api/parse-voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        texto,
        ubicacionActual,
        productos
      })
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json() : null;

    if (response.ok && payload) {
      return { ...payload, source: 'gemini' };
    }

    // Si estamos corriendo en un servidor estático local (sin Vercel Dev) y en modo demo,
    // ofrecer respaldo heurístico local para probar el flujo completo.
    if (isDemoMode && (response.status === 404 || response.status === 405 || !isJson)) {
      return localDemoFallbackParse(texto, ubicacionActual, productos);
    }

    throw new Error(
      payload?.message ||
        (response.status === 503
          ? 'Falta configurar GROQ_API_KEY, OPENROUTER_API_KEY o GEMINI_API_KEY en Vercel.'
          : 'No se pudo interpretar la frase con IA.')
    );
  } catch (err) {
    if (isDemoMode && err instanceof TypeError) {
      return localDemoFallbackParse(texto, ubicacionActual, productos);
    }
    throw err;
  }
}

/**
 * Respaldo simple exclusivo para vista previa estática en Modo Demo sin Vercel Dev.
 * En producción (Vercel), siempre se usa /api/parse-voice con Gemini.
 */
function localDemoFallbackParse(texto, ubicacionActual, productos) {
  const norm = normalizeText(texto);
  const ubicacion = norm.includes('finca')
    ? 'finca'
    : norm.includes('casa')
      ? 'casa'
      : ubicacionActual;

  let tipo = 'consumo';
  if (/(se acabo|ya no hay|no queda|se termino|sin )/.test(norm)) {
    tipo = 'agotado';
  } else if (/(compre|compramos|traje|llegaron|agregue|repuse|sume|sumar|meti)/.test(norm)) {
    tipo = 'reabasto';
  } else if (/(quedan|hay |deje en|tengo )/.test(norm)) {
    tipo = 'fijar';
  }

  const numMatch = norm.match(/\b(\d+(?:[.,]\d+)?)\b/);
  const cantidad = tipo === 'agotado' ? 0 : numMatch ? Number(numMatch[1].replace(',', '.')) : 1;

  const productosLoc = productos.filter((p) => p.ubicacion === ubicacion);
  const matched = productosLoc.find((p) => {
    const pNorm = normalizeText(p.nombre);
    const firstWord = pNorm.split(' ')[0];
    return norm.includes(pNorm) || (firstWord.length >= 4 && norm.includes(firstWord));
  });

  if (matched) {
    return {
      source: 'demo-fallback',
      operaciones: [
        {
          producto_id: matched.id,
          nombre: matched.nombre,
          categoria: matched.categoria,
          ubicacion,
          tipo,
          cantidad,
          unidad: matched.unidad,
          es_nuevo: false
        }
      ],
      resumen: `Interpretación local de prueba (${matched.nombre}). Despliega en Vercel con GEMINI_API_KEY para usar Gemini.`
    };
  }

  // Extraer nombre aproximado si no coincidió con uno existente
  const cleanedName = texto
    .replace(/(en la finca|en la casa|se acabó|se acabo|ya no hay|compré|compre|compramos|usé|use|gasté|gaste|gastamos|quedan|hay|el|la|los|las|un|una|unos|unas|de)\b/gi, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanedName) {
    return {
      source: 'demo-fallback',
      operaciones: [],
      resumen: 'No pude identificar el producto. Prueba con "compré 10 huevos" o "se acabó el arroz".'
    };
  }

  const nombre = cleanedName.charAt(0).toUpperCase() + cleanedName.slice(1);
  return {
    source: 'demo-fallback',
    operaciones: [
      {
        producto_id: null,
        nombre,
        categoria: 'mercado_grano',
        ubicacion,
        tipo,
        cantidad,
        unidad: 'und',
        es_nuevo: true
      }
    ],
    resumen: `Interpretación local de prueba para "${nombre}".`
  };
}
