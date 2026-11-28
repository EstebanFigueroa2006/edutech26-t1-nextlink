// Informe de rendimiento académico por curso y materia, en texto plano (.txt) para Coordinación académica
// o la Junta de Docentes de Curso (Reglamento General a la LOEI, arts. 23 y 24). Ver ESPEC-INFORME-TXT.md.
// Función pura: sin fetch ni DOM. Solo códigos EST: nunca nombres, NEE ni datos del DECE.
import { ETAPAS, NOTA_MINIMA, type Envio, type Grupo } from '@/lib/nextlink';
import { casoAbierto, plazoDe, situacionDe } from '@/lib/estudiantes-filtros';
import type { EstudianteVista } from '@/lib/use-estudiantes';

export const ANCHO = 80;
const EOL = '\r\n';
const DOBLE = '='.repeat(ANCHO - 2);
const SIMPLE = '-'.repeat(ANCHO - 2);
const QUIMESTRES = ['PRIMER', 'SEGUNDO'];

// Nota con coma decimal (7,42), como en la libreta de calificaciones.
export const formatoNota = (n: number | null | undefined) => (n === null || n === undefined || !Number.isFinite(n) ? '—' : n.toFixed(2).replace('.', ','));
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)} %` : '—');
const corta = (s: string, w: number) => (s.length > w ? s.slice(0, w - 1) + '…' : s);
const col = (s: string, w: number) => corta(s, w).padEnd(w);
const fecha = (iso: string) => { const [a, m, d] = iso.slice(0, 10).split('-'); return a && m && d ? `${d}/${m}/${a}` : iso; };
const sinTildes = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9]+/g, '');

// Escala cualitativa del informe de aprendizaje.
export type Nivel = 'domina' | 'alcanza' | 'proximo' | 'no_alcanza';
export function nivelDe(promedio: number): Nivel {
  if (promedio >= 9) return 'domina';
  if (promedio >= NOTA_MINIMA) return 'alcanza';
  if (promedio > 4) return 'proximo';
  return 'no_alcanza';
}
const NIVELES: [Nivel, string][] = [
  ['domina', 'Domina los aprendizajes (9,00 – 10,00)'],
  ['alcanza', 'Alcanza los aprendizajes (7,00 – 8,99)'],
  ['proximo', 'Próximo a alcanzar (4,01 – 6,99)'],
  ['no_alcanza', 'No alcanza (≤ 4,00)'],
];

// En el informe no se nombra la etapa DECE: es información reservada y su derivación es decisión humana.
const ETAPA_CORTA = ['Docente', 'Mentoría', 'Coordinación', 'Representante', 'Reservado'];
const etapaCorta = (e: EstudianteVista) => { const c = casoAbierto(e); return c ? ETAPA_CORTA[c.etapa_id - 1] ?? '—' : '—'; };
function plazoTexto(e: EstudianteVista): string {
  const c = casoAbierto(e);
  if (!c || !c.fecha_limite) return '—';
  if (c.vencido) return 'Vencido';
  const d = c.dias_habiles_restantes;
  return d === null ? '—' : `${d} ${d === 1 ? 'día' : 'días'} háb.`;
}

// Parte una lista de items en líneas de como máximo ANCHO caracteres.
function envolver(items: string[], sangria = '  '): string[] {
  const lineas: string[] = []; let actual = sangria;
  for (const it of items) {
    const sep = actual.trim() ? ' · ' : '';
    if ((actual + sep + it).length > ANCHO && actual.trim()) { lineas.push(actual); actual = sangria + it; }
    else actual += sep + it;
  }
  if (actual.trim()) lineas.push(actual);
  return lineas.map(l => corta(l, ANCHO));
}

function puntos(etiqueta: string, valor: string | number, ancho = 50): string {
  const v = String(valor).padStart(3);
  return `  ${etiqueta} ${'.'.repeat(Math.max(3, ancho - etiqueta.length))} ${v}`;
}

export type OpcionesInforme = {
  docente: string;
  hoy: string; // YYYY-MM-DD: corte de los datos
  quimestre: number;
  lista: EstudianteVista[]; // ya filtrada, igual que el CSV
  grupos: Grupo[];
  historial?: Envio[] | undefined; // opcional: sin él, la sección 4 dice "sin datos"
};

function bloque(o: OpcionesInforme, grupoId: number | null, lista: EstudianteVista[]): string[] {
  const g = grupoId === null ? undefined : o.grupos.find(x => x.grupo_id === grupoId);
  const curso = g ? `${g.curso} ${g.paralelo}` : grupoId === null ? '—' : `Grupo ${grupoId}`;
  const materia = g?.materia ?? lista.find(e => e.materia)?.materia ?? '—';
  const parciales = Math.max(0, ...lista.map(e => e.notas.length));
  const L: string[] = [];
  const titulo = (t: string) => { L.push(SIMPLE, corta(t, ANCHO), SIMPLE); };

  const quimestre = QUIMESTRES[o.quimestre - 1] ? `${QUIMESTRES[o.quimestre - 1]} QUIMESTRE` : `QUIMESTRE ${o.quimestre}`;
  L.push(DOBLE, `INFORME DE RENDIMIENTO ACADÉMICO · ${quimestre}`, DOBLE);
  L.push(`Docente:        ${o.docente}`);
  L.push(corta(`Materia:        ${materia}`, ANCHO));
  L.push(`Curso:          ${curso}`);
  L.push(`Corte:          ${fecha(o.hoy)} (${parciales ? `parciales 1 a ${parciales}` : 'sin parciales registrados'})`);
  L.push('Dirigido a:     Coordinación académica / Junta de Docentes de Curso');
  L.push('Generado por:   NextLink · datos sintéticos de demostración');

  // 1. Resumen
  const conNotas = lista.filter(e => e.promedio !== null);
  const bajo = conNotas.filter(e => e.promedio! < NOTA_MINIMA);
  const aprueban = conNotas.length - bajo.length;
  const promedioGrupo = conNotas.length ? conNotas.reduce((s, e) => s + e.promedio!, 0) / conNotas.length : null;
  titulo('1. RESUMEN DEL GRUPO');
  if (!lista.length) L.push('Sin estudiantes para los filtros elegidos.');
  else {
    L.push(`Estudiantes:                 ${lista.length}`);
    L.push(`Promedio del grupo:          ${formatoNota(promedioGrupo)}`);
    L.push(`Aprueban (≥ 7):              ${String(aprueban).padStart(2)}  (${pct(aprueban, conNotas.length)})`);
    L.push(`Bajo 7:                      ${String(bajo.length).padStart(2)}  (${pct(bajo.length, conNotas.length)})`);
    if (conNotas.length < lista.length) L.push(`Sin notas registradas:       ${String(lista.length - conNotas.length).padStart(2)}`);
    L.push('', 'Escala cualitativa:');
    for (const [nivel, etiqueta] of NIVELES) L.push(puntos(etiqueta, conNotas.filter(e => nivelDe(e.promedio!) === nivel).length));
  }

  // 2. Plan de refuerzo: promedio bajo 7, de menor a mayor.
  titulo('2. ESTUDIANTES QUE REQUIEREN PLAN DE REFUERZO (promedio < 7 · Art. 24 RGLOEI)');
  const refuerzo = bajo.slice().sort((a, b) => a.promedio! - b.promedio! || a.est.localeCompare(b.est));
  if (!refuerzo.length) L.push(lista.length ? 'Ningún estudiante tiene promedio bajo 7.' : 'Sin estudiantes.');
  else {
    L.push(col('Código', 10) + col('P1', 6) + col('P2', 6) + col('P3', 6) + col('Prom.', 7) + col('Situación', 20) + col('Etapa', 14) + 'Plazo');
    for (const e of refuerzo) {
      const n = (i: number) => col(e.notas[i] === undefined ? '—' : formatoNota(e.notas[i]), 6);
      L.push(corta((col(e.est, 10) + n(0) + n(1) + n(2) + col(formatoNota(e.promedio), 7) + col(situacionDe(e), 20) + col(etapaCorta(e), 14) + plazoTexto(e)).trimEnd(), ANCHO));
    }
  }

  // 3. En seguimiento y recuperados
  titulo('3. EN SEGUIMIENTO Y RECUPERADOS');
  const seguimiento = lista.filter(e => e.estado === 'following');
  const recuperados = lista.filter(e => e.estado === 'recovered');
  L.push(`En seguimiento (promedio ≥ 7, último parcial < 7 o caso escalado): ${seguimiento.length}`);
  if (seguimiento.length) L.push(...envolver(seguimiento.map(e => {
    const c = casoAbierto(e);
    if (c && c.etapa_id >= 2 && c.etapa_id <= 4) return `${e.est} (escalado a ${ETAPAS[c.etapa_id - 1]})`;
    if (e.ultima !== null && e.ultima < NOTA_MINIMA) return `${e.est} (último parcial ${formatoNota(e.ultima)})`;
    if (e.ultimoEnvio) return `${e.est} (mensaje enviado)`;
    return e.est;
  })));
  L.push(`Recuperados (estaban bajo 7 y hoy superan 7): ${recuperados.length}`);
  if (recuperados.length) L.push(...envolver(recuperados.map(e => {
    const bajos = e.notas.filter(n => n < NOTA_MINIMA);
    return bajos.length && e.promedio !== null ? `${e.est} (${formatoNota(Math.min(...bajos))} → ${formatoNota(e.promedio)})` : e.est;
  })));

  // 4. Acciones realizadas
  titulo('4. ACCIONES REALIZADAS');
  const cerrados = lista.filter(e => e.caso && e.caso.estado !== 'ABIERTO').length;
  if (!o.historial) L.push('Mensajes a representantes aprobados por el docente:  sin datos', 'Representantes que respondieron:                     sin datos');
  else {
    const codigos = new Set(lista.map(e => e.est));
    const aRepresentantes = o.historial.filter(v => codigos.has(v.est) && v.destinatario === 'padre' && ['enviado', 'simulado'].includes(v.estado));
    L.push(`Mensajes a representantes aprobados por el docente:  ${aRepresentantes.length}`);
    L.push(`Representantes que respondieron:                     ${aRepresentantes.filter(v => v.respondio).length}`);
  }
  L.push(`Casos cerrados en el período:                        ${cerrados}`);

  // 5. Requieren decisión de Coordinación (nunca sugiere DECE)
  titulo('5. REQUIEREN DECISIÓN DE COORDINACIÓN');
  const respondio = new Set((o.historial ?? []).filter(v => v.respondio).map(v => v.est));
  const decision: string[] = [];
  for (const e of lista.slice().sort((a, b) => a.est.localeCompare(b.est))) {
    const c = casoAbierto(e);
    if (!c || c.etapa_id === 5) continue;
    if (c.etapa_id === 3) decision.push(`- ${e.est}: escalado a Coordinación académica.`);
    else if (plazoDe(e) === 'vencido') decision.push(`- ${e.est}: plazo vencido${o.historial && !respondio.has(e.est) ? ', sin respuesta del representante' : ''}. Etapa: ${ETAPAS[c.etapa_id - 1]}.`);
  }
  L.push(...(decision.length ? decision.map(d => corta(d, ANCHO)) : ['- Ninguno por ahora.']));
  L.push('(Derivar a DECE es siempre decisión humana; este informe no la sugiere.)');

  // 6. Observaciones y firma
  titulo('6. OBSERVACIONES DEL DOCENTE');
  L.push('_'.repeat(ANCHO - 2), '_'.repeat(ANCHO - 2), '', 'Firma del docente: ______________________   Fecha: ____/____/______', DOBLE);
  return L;
}

// Un bloque completo (secciones 1 a 6) por curso. Devuelve el texto con fin de línea \r\n.
export function generarInforme(o: OpcionesInforme): string {
  const ids = [...new Set(o.lista.map(e => e.grupo_id))];
  const nombre = (id: number) => { const g = o.grupos.find(x => x.grupo_id === id); return g ? `${g.curso} ${g.paralelo} ${g.materia ?? ''}` : `Grupo ${id}`; };
  ids.sort((a, b) => nombre(a).localeCompare(nombre(b), 'es', { numeric: true }));
  const bloques = ids.length ? ids.map(id => bloque(o, id, o.lista.filter(e => e.grupo_id === id))) : [bloque(o, null, [])];
  return bloques.map(b => b.join(EOL)).join(EOL + EOL) + EOL;
}

// informe-rendimiento_8voA_Matematica_2025-11-10.txt (o _todos_ si hay varios cursos).
export function nombreInforme(o: Pick<OpcionesInforme, 'hoy' | 'lista' | 'grupos'>): string {
  const ids = [...new Set(o.lista.map(e => e.grupo_id))];
  const g = ids.length === 1 ? o.grupos.find(x => x.grupo_id === ids[0]) : undefined;
  const parte = g ? `${sinTildes(g.curso + g.paralelo)}_${sinTildes(g.materia ?? 'Materia')}` : 'todos-los-cursos';
  return `informe-rendimiento_${parte}_${o.hoy.slice(0, 10)}.txt`;
}
