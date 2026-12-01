// Función de Netlify que conecta la página con la API de Gemini.
// La clave se lee de la variable de entorno GEMINI_API_KEY (se carga en Netlify, nunca en la página).
// Opcional: GEMINI_MODEL para elegir otro modelo sin tocar el código.
import { RULES } from "./conocimiento.mjs";

const API = "https://generativelanguage.googleapis.com/v1beta/models";
const MAX_TURNS = 10;          // últimos mensajes de la conversación que se envían
const MAX_CHARS = 4000;        // largo máximo de cada mensaje del usuario

function modelos() {
  const elegido = (process.env.GEMINI_MODEL || "").trim();
  // Primero los modelos rápidos: Netlify corta a los ~10 s y gemini-3.8-flash tarda más en empezar.
  const lista = ["gemini-flash-latest", "gemini-flash-lite-latest", elegido, "gemini-3.8-flash"];
  return [...new Set(lista.filter(Boolean))];
}

function json(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "metodo", message: "Usá POST." });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return json(500, { error: "sin_clave", message: "Falta cargar GEMINI_API_KEY en Netlify." });

  let body;
  try { body = await req.json(); } catch { return json(400, { error: "datos", message: "Pedido inválido." }); }

  const agente = body && body.agente === "auditor" ? "auditor" : "gestor";
  const historial = Array.isArray(body && body.historial) ? body.historial.slice(-MAX_TURNS) : [];
  const contents = historial
    .filter((t) => t && typeof t.content === "string" && t.content.trim())
    .map((t) => ({
      role: t.role === "assistant" ? "model" : "user",
      parts: [{ text: t.content.slice(0, MAX_CHARS) }],
    }));
  if (!contents.length || contents[contents.length - 1].role !== "user") {
    return json(400, { error: "datos", message: "Falta la pregunta." });
  }

  const pedido = JSON.stringify({
    system_instruction: { parts: [{ text: RULES[agente] }] },
    contents,
    generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
  });

  let ultimo = null;
  const intentos = [];
  const inicio = Date.now();
  for (const modelo of modelos()) {
    // Netlify corta la función a los ~10 s si todavía no empezó a responder: se reparte ese tiempo.
    const resta = 9000 - (Date.now() - inicio);
    if (resta < 1500) { intentos.push({ modelo, status: 0, detalle: "sin tiempo" }); break; }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), Math.min(resta, 5500));
    let r;
    try {
      r = await fetch(`${API}/${modelo}:streamGenerateContent?alt=sse`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: pedido,
        signal: ctl.signal,
      });
    } catch (e) {
      clearTimeout(timer);
      ultimo = { modelo, status: 0, detalle: "tiempo agotado o red: " + String(e && e.message).slice(0, 100) };
      intentos.push(ultimo);
      continue;
    }
    clearTimeout(timer);
    if (r.ok && r.body) {
      // Se reenvía el stream SSE de Gemini tal cual; la página lo va leyendo de a partes.
      return new Response(r.body, {
        headers: {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache",
          "x-modelo": modelo,
          "x-intentos": intentos.map((i) => `${i.modelo}:${i.status}`).join(",") || "ninguno",
        },
      });
    }
    ultimo = { modelo, status: r.status, detalle: (await r.text()).slice(0, 300) };
    intentos.push(ultimo);
    // Si el modelo no existe o no está disponible, se prueba el siguiente. Otros errores cortan.
    if (![404, 429, 500, 503].includes(r.status)) break;
  }

  if (intentos.some((i) => i.status === 429)) {
    return json(429, { error: "limite", message: "Se alcanzó el límite gratuito de Gemini. Probá de nuevo en un minuto." });
  }
  if (ultimo && (ultimo.status === 400 || ultimo.status === 403)) {
    return json(502, { error: "clave", message: "Gemini rechazó el pedido: revisá que la clave GEMINI_API_KEY sea correcta." });
  }
  return json(502, { error: "gemini", message: "Gemini no respondió. Probá de nuevo en unos segundos.", detalle: intentos });
};

export const config = { path: "/api/agente" };
