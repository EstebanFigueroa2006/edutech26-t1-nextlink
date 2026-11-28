// Validaciones de la web del docente. Avisan antes de enviar con las mismas reglas que el servidor
// (nodo «Validar» de n8n/W-aprobar.json); no reemplazan la validación de n8n.
import { getSession, isAuthEnabled, signOut } from "@/lib/auth";

export const LIMITES = { mensajeMin: 10, mensajeMax: 1000, preguntaMax: 500 } as const;
const RE_CODIGO = /^EST-\d{3}$/;

const sinTildes = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase();
// DECE como sigla (también «D.E.C.E.»); no coincide con «padece» ni «decena».
export const mencionaDece = (s: string) => /(?<![A-Z])D\.?E\.?C\.?E(?![A-Z])/.test(sinTildes(s));
export const codigosEn = (s: string) => (s.match(/EST-\d{3,}/gi) ?? []).map((c) => c.toUpperCase());

export type Revision = { ok: boolean; errores: string[]; largo: number };

// Revisa el texto de un borrador. Si hay errores, «Aprobar y enviar» queda deshabilitado.
export function validarBorrador(d: {
  code: string;
  text: string;
  recipient?: string;
  reason?: string;
}): Revision {
  const texto = d.text.trim();
  const errores: string[] = [];
  if (texto.length < LIMITES.mensajeMin)
    errores.push(`El mensaje es muy corto: escribe al menos ${LIMITES.mensajeMin} caracteres.`);
  if (texto.length > LIMITES.mensajeMax)
    errores.push(`El mensaje es muy largo: máximo ${LIMITES.mensajeMax} caracteres.`);
  const otros = [...new Set(codigosEn(texto).filter((c) => c !== d.code))];
  if (otros.length)
    errores.push(
      `El texto menciona a otro estudiante (${otros.join(", ")}). Quítalo: solo puede hablar de ${d.code}.`,
    );
  if (mencionaDece(texto) || mencionaDece(d.reason ?? ""))
    errores.push("Los mensajes al DECE no se envían desde la app. Quita la mención al DECE.");
  return { ok: errores.length === 0, errores, largo: texto.length };
}

export function esRepresentante(destinatario: string): boolean {
  return /represent|padre|madre|familia|apoderad/i.test(sinTildes(destinatario));
}

export function validarPregunta(
  texto: string,
): { ok: true; texto: string } | { ok: false; error: string } {
  const t = texto.trim();
  if (!t) return { ok: false, error: "" };
  if (t.length > LIMITES.preguntaMax)
    return {
      ok: false,
      error: `Tu pregunta es muy larga: máximo ${LIMITES.preguntaMax} caracteres.`,
    };
  return { ok: true, texto: t };
}

// Código de la ruta /estudiante/xxx: acepta minúsculas y espacios; rechaza cualquier otro formato.
export function validarCodigoEstudiante(
  valor: string,
): { ok: true; codigo: string } | { ok: false; error: string } {
  const limpio = String(valor ?? "")
    .trim()
    .toUpperCase();
  if (RE_CODIGO.test(limpio)) return { ok: true, codigo: limpio };
  const mostrado =
    String(valor ?? "")
      .trim()
      .slice(0, 30) || "(vacío)";
  return {
    ok: false,
    error: `«${mostrado}» no es un código de estudiante válido. Usa el formato EST-### (por ejemplo, EST-015).`,
  };
}

// ---------------------------------------------------------------------------
// Trabajo en curso que no se pierde si la sesión vence: textos editados de los borradores
// y la pregunta del chat. Se guardan en la pestaña (sessionStorage) y solo para el mismo docente.
const CLAVE = "nextlink.pendiente";
type Pendiente = { docente: string; ediciones: Record<string, string>; pregunta?: string };
const almacen = () => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
};
const docenteActual = () => getSession()?.docente ?? "demo";

function leer(): Pendiente | null {
  try {
    const p = JSON.parse(almacen()?.getItem(CLAVE) ?? "null") as Pendiente | null;
    return p && typeof p === "object" && p.ediciones ? p : null;
  } catch {
    return null;
  }
}
function escribir(p: Pendiente) {
  try {
    almacen()?.setItem(CLAVE, JSON.stringify(p));
  } catch {
    /* sin almacenamiento */
  }
}
// Con sesión vigente se escribe a nombre del docente; si ya venció, se conserva el dueño anterior.
function propio(): Pendiente {
  const p = leer();
  const s = getSession();
  if (p && (!s || p.docente === s.docente)) return p;
  return { docente: docenteActual(), ediciones: {} };
}

export function guardarEdicion(id: string, texto: string | null) {
  const p = propio();
  if (texto === null) delete p.ediciones[id];
  else p.ediciones[id] = texto;
  escribir(p);
}
export function guardarPreguntaPendiente(pregunta: string) {
  const p = propio();
  p.pregunta = pregunta;
  escribir(p);
}
export function tomarPreguntaPendiente(): string {
  const p = leer();
  if (!p || p.docente !== docenteActual() || !p.pregunta) return "";
  const q = p.pregunta;
  delete p.pregunta;
  escribir(p);
  return q;
}
// Vuelve a poner los textos editados sobre los borradores recién cargados (solo del mismo docente).
export function aplicarEdiciones<T extends { id: string; text: string }>(lista: T[]): T[] {
  const p = leer();
  if (!p || p.docente !== docenteActual()) return lista;
  return lista.map((d) => (d.id in p.ediciones ? { ...d, text: p.ediciones[d.id]! } : d));
}
export function borrarPendiente() {
  try {
    almacen()?.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento */
  }
}

export const AVISO_SESION =
  "Tu sesión venció. Vuelve a iniciar sesión: lo que estabas escribiendo sigue guardado.";
export const CLAVE_AVISO = "nextlink.aviso";
export function avisarSesionVencida() {
  try {
    almacen()?.setItem(CLAVE_AVISO, AVISO_SESION);
  } catch {
    /* sin almacenamiento */
  }
}
// ¿Hay que volver a pedir el inicio de sesión antes de una acción?
export function sesionVencida(): boolean {
  return isAuthEnabled() && !getSession();
}
// Lleva al login sin perder el trabajo: lo pendiente ya está en sessionStorage y sobrevive a la recarga.
export function irAlLogin() {
  signOut();
  avisarSesionVencida();
  window.location.reload();
}

// Tareas entregadas tarde (misma regla que src/reglas.mjs y la ficha KB-R2):
// con justificante médico se califican sobre 10; sin justificante, sobre 7.
// En los dos casos hay 5 días hábiles desde la fecha límite original para entregar.
export const CALIFICACION_TARDIA = { conJustificante: 10, sinJustificante: 7, plazoDiasHabiles: 5 } as const;
export const notaMaximaTarea = (justificanteMedico: boolean) =>
  justificanteMedico ? CALIFICACION_TARDIA.conJustificante : CALIFICACION_TARDIA.sinJustificante;

export function validarNotaTarea(d: { nota: number; justificanteMedico: boolean; dentroDelPlazo: boolean }): Revision & { notaFinal: number | null; notaMaxima: number } {
  const errores: string[] = [];
  const notaMaxima = notaMaximaTarea(d.justificanteMedico);
  if (!Number.isFinite(d.nota) || d.nota < 0 || d.nota > 10) errores.push('La nota debe estar entre 0 y 10.');
  if (!d.dentroDelPlazo)
    errores.push(`La entrega llegó después de los ${CALIFICACION_TARDIA.plazoDiasHabiles} días hábiles: no se califica, con o sin justificante.`);
  const notaFinal = errores.length ? null : Math.min(d.nota, notaMaxima);
  return { ok: errores.length === 0, errores, largo: 0, notaFinal, notaMaxima };
}
