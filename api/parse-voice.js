const { normalizeText } = (() => ({
  normalizeText: (str) =>
    String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
}))();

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
7. Si la frase no tiene sentido como movimiento de inventario, devuelve "operaciones": [] y explica brevemente en "resumen".`;

const RESPONSE_SCHEMA = {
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
        producto_id: typeof op.producto_id === 'string' && op.producto_id.trim() ? op.producto_id.trim() : null,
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

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED', message: 'Usa POST para esta ruta.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY_MISSING',
      message: 'Falta configurar la variable de entorno GEMINI_API_KEY en Vercel.'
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
      return res.status(400).json({ error: 'TEXT_TOO_LONG', message: 'La frase es demasiado larga (máximo 500 caracteres).' });
    }

    // Enviar catálogo compacto para que Gemini haga coincidencia exacta con productos existentes
    const catalogoCompacto = productos.map((p) => ({
      id: p.id,
      ubicacion: p.ubicacion,
      categoria: p.categoria,
      nombre: p.nombre,
      unidad: p.unidad,
      cantidad_actual: p.cantidad_actual
    }));

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const userPrompt = JSON.stringify({
      ubicacionActual,
      frase: texto,
      productos: catalogoCompacto
    });

    const geminiRes = await fetch(endpoint, {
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
          responseSchema: RESPONSE_SCHEMA
        }
      })
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error('[parse-voice] Gemini API error:', geminiRes.status, errText);
      return res.status(502).json({
        error: 'GEMINI_UPSTREAM_ERROR',
        message: 'Gemini no pudo procesar la frase en este momento. Intenta de nuevo.'
      });
    }

    const geminiData = await geminiRes.json();
    const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      return res.status(502).json({
        error: 'GEMINI_EMPTY_RESPONSE',
        message: 'No se recibió una interpretación válida de Gemini.'
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      parsed = JSON.parse(cleaned);
    }

    const operaciones = sanitizeOperations(parsed.operaciones, ubicacionActual);

    // Doble chequeo: si Gemini devolvió producto_id, verificar que exista en el catálogo enviado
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
