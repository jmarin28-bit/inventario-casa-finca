function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const VALID_UBICACIONES = new Set(['casa', 'finca']);
const VALID_CATEGORIAS = new Set(['nevera', 'mercado_grano', 'mercado_plaza']);
const VALID_TIPOS = new Set(['consumo', 'reabasto', 'agotado', 'fijar']);

const SYSTEM_INSTRUCTION = `Eres un asistente experto en inventario doméstico y de finca en español (Colombia y Latinoamérica).
Tu trabajo es interpretar una frase hablada o escrita por un miembro de la familia para actualizar el inventario.

Reglas estrictas:
1. Ubicaciones válidas: "casa" o "finca". Si la frase menciona explícitamente "finca" o "casa", usa esa ubicación. Si no menciona ninguna, usa exactamente la "ubicacionActual" recibida.
2. Categorías válidas:
   - "nevera": lácteos, leche, queso, mantequilla, yogur, huevos, bebidas frías, jamón, salchichas, salsas refrigeradas.
   - "mercado_grano": arroz, fríjol, lenteja, pasta, harina, azúcar, panela, sal, café, aceite, galletas, cereales, jabón, detergente, cloro, límpido, suavizante, papel higiénico, bolsas, aseo del hogar.
   - "mercado_plaza": pollo, carne, cerdo, pescado, proteína, frutas, verduras, papa, plátano, yuca, tomate, cebolla, aguacate, cilantro, limón, ajo, huevos criollos de plaza si no existe en nevera.
3. Si el producto ya existe en la lista "productos" de la ubicación correspondiente, DEBES devolver su "producto_id" exacto, su "nombre" exacto, su "categoria" existente y "es_nuevo": false. Tolera plurales, sinónimos y artículos ("el arroz" -> "Arroz blanco").
4. Si el producto NO existe en la lista, devuelve "producto_id": null, "es_nuevo": true, un nombre limpio capitalizado, la categoría más apropiada y una unidad razonable ("und", "kg", "lb", "L", "paquete", "bolsa", "botella", "cubeta", "bulto", etc.).
5. Tipos de operación ("tipo"):
   - "agotado": cuando dicen "se acabó", "ya no hay", "no queda", "se terminó", "quedamos sin". En este caso "cantidad" debe ser 0.
   - "reabasto": cuando dicen "compré", "compramos", "llegaron", "traje", "agregué", "metí", "repuse", "sumar". "cantidad" es el número comprado (si no dicen número, usa 1).
   - "consumo": cuando dicen "usé", "gastamos", "saqué", "me comí", "consumí", "gasté", "quitar", "restar". "cantidad" es el número consumido (si no dicen número, usa 1).
   - "fijar": cuando dicen "quedan X", "hay X", "dejé en X", "tengo X". "cantidad" es el valor exacto X.
6. Una sola frase puede incluir varios productos (ej. "compré 10 huevos y se acabó el arroz"). Devuelve una operación por cada producto mencionado.
7. Si la frase no tiene sentido como movimiento de inventario, devuelve "operaciones": [] y explica brevemente en "resumen".
8. Responde EXCLUSIVAMENTE con un objeto JSON válido con esta estructura exacta (sin markdown ni texto extra):
{
  "operaciones": [
    {
      "producto_id": "id existente o null",
      "nombre": "Nombre del producto",
      "categoria": "nevera | mercado_grano | mercado_plaza",
      "ubicacion": "casa | finca",
      "tipo": "consumo | reabasto | agotado | fijar",
      "cantidad": 1,
      "unidad": "und",
      "es_nuevo": false
    }
  ],
  "resumen": "Resumen corto en español"
}`;

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    operaciones: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          producto_id: { type: 'STRING', nullable: true },
          nombre: { type: 'STRING' },
          categoria: {
            type: 'STRING',
            enum: ['nevera', 'mercado_grano', 'mercado_plaza']
          },
          ubicacion: {
            type: 'STRING',
            enum: ['casa', 'finca']
          },
          tipo: {
            type: 'STRING',
            enum: ['consumo', 'reabasto', 'agotado', 'fijar']
          },
          cantidad: { type: 'NUMBER' },
          unidad: { type: 'STRING' },
          es_nuevo: { type: 'BOOLEAN' }
        },
        required: ['nombre', 'categoria', 'ubicacion', 'tipo', 'cantidad', 'unidad', 'es_nuevo']
      }
    },
    resumen: { type: 'STRING' }
  },
  required: ['operaciones', 'resumen']
};

function sanitizeOperations(rawOps, fallbackUbicacion) {
  if (!Array.isArray(rawOps)) return [];

  return rawOps
    .filter((op) => op && typeof op.nombre === 'string' && op.nombre.trim().length > 0)
    .map((op) => {
      const ubicacion = VALID_UBICACIONES.has(op.ubicacion) ? op.ubicacion : fallbackUbicacion;
      const categoria = VALID_CATEGORIAS.has(op.categoria) ? op.categoria : 'mercado_grano';
      const tipo = VALID_TIPOS.has(op.tipo) ? op.tipo : 'consumo';
      const rawQty = Number(op.cantidad);
      const cantidad =
        tipo === 'agotado'
          ? 0
          : Number.isFinite(rawQty) && rawQty >= 0
            ? Math.round(rawQty * 100) / 100
            : 1;

      return {
        producto_id:
          typeof op.producto_id === 'string' && op.producto_id.trim() ? op.producto_id.trim() : null,
        nombre: op.nombre.trim(),
        categoria,
        ubicacion,
        tipo,
        cantidad,
        unidad: typeof op.unidad === 'string' && op.unidad.trim() ? op.unidad.trim() : 'und',
        es_nuevo: Boolean(op.es_nuevo)
      };
    });
}

function parseJsonResponse(rawText) {
  const trimmed = String(rawText || '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const cleaned = trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Respuesta JSON inválida del modelo.');
  }
}

async function callOpenAICompatible({ providerName, endpoint, apiKey, model, userPrompt, extraHeaders = {} }) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_INSTRUCTION },
        { role: 'user', content: userPrompt }
      ]
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    const err = new Error(`${providerName} respondió HTTP ${res.status}`);
    err.status = res.status;
    err.details = errText;
    throw err;
  }

  const data = await res.json();
  const rawText = data?.choices?.[0]?.message?.content;
  if (!rawText) {
    throw new Error(`${providerName} devolvió una respuesta vacía.`);
  }

  return parseJsonResponse(rawText);
}

async function callGemini({ apiKey, model, userPrompt }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }]
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }]
        }
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: GEMINI_RESPONSE_SCHEMA
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    const err = new Error(`Gemini respondió HTTP ${res.status}`);
    err.status = res.status;
    err.details = errText;
    throw err;
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini devolvió una respuesta vacía.');
  }

  return parseJsonResponse(rawText);
}

function getConfiguredProviders() {
  const providers = [];

  if (process.env.GROQ_API_KEY) {
    providers.push({
      name: 'groq',
      call: (userPrompt) =>
        callOpenAICompatible({
          providerName: 'Groq',
          endpoint: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: process.env.GROQ_API_KEY,
          model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
          userPrompt
        })
    });
  }

  if (process.env.OPENROUTER_API_KEY) {
    providers.push({
      name: 'openrouter',
      call: (userPrompt) =>
        callOpenAICompatible({
          providerName: 'OpenRouter',
          endpoint: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: process.env.OPENROUTER_API_KEY,
          model: process.env.OPENROUTER_MODEL || 'openrouter/free',
          userPrompt,
          extraHeaders: {
            'HTTP-Referer': 'https://inventario-casa-finca.vercel.app',
            'X-Title': 'Despensa Casa y Finca'
          }
        })
    });
  }

  if (process.env.GEMINI_API_KEY) {
    providers.push({
      name: 'gemini',
      call: (userPrompt) =>
        callGemini({
          apiKey: process.env.GEMINI_API_KEY,
          model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
          userPrompt
        })
    });
  }

  return providers;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED', message: 'Usa POST para esta ruta.' });
  }

  const providers = getConfiguredProviders();
  if (providers.length === 0) {
    return res.status(503).json({
      error: 'AI_API_KEY_MISSING',
      message:
        'Falta configurar una API key en Vercel (GROQ_API_KEY, OPENROUTER_API_KEY o GEMINI_API_KEY).'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const texto = typeof body.texto === 'string' ? body.texto.trim() : '';
    const ubicacionActual = VALID_UBICACIONES.has(body.ubicacionActual) ? body.ubicacionActual : 'casa';
    const productos = Array.isArray(body.productos) ? body.productos.slice(0, 400) : [];

    if (!texto) {
      return res.status(400).json({ error: 'EMPTY_TEXT', message: 'No se recibió ninguna frase para interpretar.' });
    }

    if (texto.length > 500) {
      return res
        .status(400)
        .json({ error: 'TEXT_TOO_LONG', message: 'La frase es demasiado larga (máximo 500 caracteres).' });
    }

    const catalogoCompacto = productos.map((p) => ({
      id: p.id,
      ubicacion: p.ubicacion,
      categoria: p.categoria,
      nombre: p.nombre,
      unidad: p.unidad,
      cantidad_actual: p.cantidad_actual
    }));

    const userPrompt = JSON.stringify({
      ubicacionActual,
      frase: texto,
      productos: catalogoCompacto
    });

    let parsed = null;
    let usedProvider = null;
    const errors = [];

    for (const provider of providers) {
      try {
        parsed = await provider.call(userPrompt);
        usedProvider = provider.name;
        break;
      } catch (err) {
        console.error(`[parse-voice] Error en ${provider.name}:`, err.status || '', err.message, err.details || '');
        errors.push({ provider: provider.name, status: err.status || 500 });
      }
    }

    if (!parsed) {
      const rateLimited = errors.every((e) => e.status === 429);
      return res.status(rateLimited ? 429 : 502).json({
        error: rateLimited ? 'AI_RATE_LIMITED' : 'AI_UPSTREAM_ERROR',
        message: rateLimited
          ? 'El servicio de IA está saturado temporalmente. Intenta de nuevo en unos segundos.'
          : 'No se pudo interpretar la frase con el proveedor de IA configurado. Revisa tu API key en Vercel.'
      });
    }

    const operaciones = sanitizeOperations(parsed.operaciones, ubicacionActual);

    const validIds = new Set(catalogoCompacto.map((p) => `${p.ubicacion}:${p.id}`));
    for (const op of operaciones) {
      if (op.producto_id && !validIds.has(`${op.ubicacion}:${op.producto_id}`)) {
        const match = catalogoCompacto.find(
          (p) => p.ubicacion === op.ubicacion && normalizeText(p.nombre) === normalizeText(op.nombre)
        );
        op.producto_id = match ? match.id : null;
      }
    }

    return res.status(200).json({
      provider: usedProvider,
      operaciones,
      resumen:
        typeof parsed.resumen === 'string' && parsed.resumen.trim()
          ? parsed.resumen.trim()
          : operaciones.length
            ? 'Inventario actualizado por voz.'
            : 'No se detectaron cambios de inventario en la frase.'
    });
  } catch (err) {
    console.error('[parse-voice] Unexpected error:', err);
    return res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: 'Error interno al interpretar el comando de voz.'
    });
  }
};
