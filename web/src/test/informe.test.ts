import { describe, expect, it } from 'vitest';
import { ANCHO, formatoNota, generarInforme, nivelDe, nombreInforme } from '@/lib/informe';
import type { Caso, Envio, Grupo } from '@/lib/nextlink';
import type { EstudianteVista } from '@/lib/use-estudiantes';

const caso = (over: Partial<Caso> = {}): Caso => ({ caso_id: '1', grupo_id: 1, est: 'EST-001', tipo: 'NOTA_BAJA', estado: 'ABIERTO', etapa: 'DOCENTE', etapa_id: 1, materia: 'Matemática', nota: 6.1, tarea: null, fecha_origen: '2025-11-07', fecha_limite: '2025-11-14', dias_habiles_restantes: 2, vencido: false, motivo_cierre: null, ...over });
const est = (over: Partial<EstudianteVista>): EstudianteVista => ({ est: 'EST-001', grupo_id: 1, materia: 'Matemática', notas: [8, 8, 8], promedio: 8, ultima: 8, estado: 'ok', motivo: 'Al día', ...over });
const envio = (over: Partial<Envio>): Envio => ({ id: 1, fecha: '2025-11-08', est: 'EST-003', destinatario: 'padre', canal: 'correo', estado: 'enviado', asunto: '', texto: '', respondio: false, respuestas: 0, respuesta_fecha: null, respuesta_resumen: '', con_hilo: false, ...over });
const grupos: Grupo[] = [
  { grupo_id: 1, curso: '8vo', paralelo: 'A', materia: 'Matemática', asignacion_id: 10, gestiona_asistencia: true },
  { grupo_id: 2, curso: '10mo', paralelo: 'B', materia: 'Lengua y Literatura', asignacion_id: 11, gestiona_asistencia: false },
];
const lista: EstudianteVista[] = [
  est({ est: 'EST-001', notas: [9.5, 9.2, 9.8], promedio: 9.5, ultima: 9.8 }),
  est({ est: 'EST-002', notas: [7.5, 7, 7.8], promedio: 7.43, ultima: 7.8 }),
  est({ est: 'EST-003', notas: [6.1, 5.8, 6.4], promedio: 6.1, ultima: 6.4, estado: 'attention', caso: caso({ est: 'EST-003', tipo: 'SIN_ENTREGA' }) }),
  est({ est: 'EST-017', notas: [4.5, 5, 4.2], promedio: 4.57, ultima: 4.2, estado: 'attention', caso: caso({ est: 'EST-017', etapa_id: 2, vencido: true, dias_habiles_restantes: 0 }) }),
  est({ est: 'EST-020', notas: [3, 4, 4], promedio: 3.67, ultima: 4, estado: 'attention' }),
  est({ est: 'EST-021', notas: [8, 7.5, 6.5], promedio: 7.33, ultima: 6.5, estado: 'following' }),
  est({ est: 'EST-044', notas: [7, 7.2, 7.1], promedio: 7.1, ultima: 7.1, estado: 'following', caso: caso({ est: 'EST-044', etapa_id: 3 }) }),
  est({ est: 'EST-008', notas: [5.9, 7.8, 8.5], promedio: 7.4, ultima: 8.5, estado: 'recovered', caso: caso({ est: 'EST-008', estado: 'CERRADO' }) }),
  est({ est: 'EST-050', notas: [8, 8, 8], promedio: 8, ultima: 8, estado: 'following', caso: caso({ est: 'EST-050', etapa_id: 5 }) }),
];
const historial = [envio({ est: 'EST-003', respondio: true }), envio({ est: 'EST-017' }), envio({ est: 'EST-021', destinatario: 'estudiante' }), envio({ est: 'EST-999' })];
const informe = (over: Partial<Parameters<typeof generarInforme>[0]> = {}) =>
  generarInforme({ docente: 'DOC-01', hoy: '2025-11-10', quimestre: 1, lista, grupos, historial, ...over });

describe('Informe de rendimiento (.txt)', () => {
  it('cuenta estudiantes, bajo 7 y porcentajes', () => {
    const t = informe();
    expect(t).toContain('Estudiantes:                 9');
    expect(t).toMatch(/Aprueban \(≥ 7\):\s+6 {2}\(67 %\)/);
    expect(t).toMatch(/Bajo 7:\s+3 {2}\(33 %\)/);
    expect(t).toContain(`Promedio del grupo:          ${formatoNota(lista.reduce((s, e) => s + e.promedio!, 0) / lista.length)}`);
    expect(t).toContain('Corte:          10/11/2025 (parciales 1 a 3)');
    expect(t).toContain('INFORME DE RENDIMIENTO ACADÉMICO · PRIMER QUIMESTRE');
  });

  it('escala cualitativa con los cortes del informe', () => {
    expect([9, 8.99, 7, 6.99, 4.01, 4].map(nivelDe)).toEqual(['domina', 'alcanza', 'alcanza', 'proximo', 'proximo', 'no_alcanza']);
    const t = informe();
    expect(t).toMatch(/Domina los aprendizajes \(9,00 – 10,00\) \.+ +1/);
    expect(t).toMatch(/No alcanza \(≤ 4,00\) \.+ +1/);
  });

  it('la sección 2 solo tiene promedios bajo 7, de menor a mayor', () => {
    const t = informe();
    const s2 = t.split('2. ESTUDIANTES QUE REQUIEREN')[1]!.split('3. EN SEGUIMIENTO')[0]!;
    const codigos = s2.match(/EST-\d{3}/g);
    expect(codigos).toEqual(['EST-020', 'EST-017', 'EST-003']);
    expect(s2).toContain('Vencido');
    expect(s2).toContain('2 días háb.');
    expect(s2).toContain('Tarea sin entregar');
  });

  it('seguimiento, recuperados, acciones y decisiones de coordinación', () => {
    const t = informe();
    expect(t).toContain('EST-021 (último parcial 6,50)');
    expect(t).toContain('EST-044 (escalado a Coordinación académica)');
    expect(t).toContain('EST-008 (5,90 → 7,40)');
    expect(t).toMatch(/Mensajes a representantes aprobados por el docente:\s+2/); // EST-999 no es del curso; EST-021 no fue al representante
    expect(t).toMatch(/Representantes que respondieron:\s+1/);
    expect(t).toMatch(/Casos cerrados en el período:\s+1/);
    expect(t).toContain('- EST-017: plazo vencido, sin respuesta del representante. Etapa: Mentoría.');
    expect(t).toContain('- EST-044: escalado a Coordinación académica.');
    expect(t).toContain('Firma del docente:');
  });

  it('sin historial, la sección 4 dice "sin datos"', () => {
    expect(informe({ historial: undefined })).toMatch(/Mensajes a representantes aprobados por el docente:\s+sin datos/);
  });

  it('usa \\r\\n y ninguna línea pasa de 80 caracteres', () => {
    const t = informe();
    expect(t.replace(/\r\n/g, '')).not.toContain('\n');
    for (const linea of t.split('\r\n')) expect(linea.length).toBeLessThanOrEqual(ANCHO);
  });

  it('una lista vacía da un informe válido con "Sin estudiantes"', () => {
    const t = informe({ lista: [] });
    expect(t).toContain('Sin estudiantes');
    expect(t).toContain('6. OBSERVACIONES DEL DOCENTE');
    for (const linea of t.split('\r\n')) expect(linea.length).toBeLessThanOrEqual(ANCHO);
  });

  it('un bloque completo por curso cuando se eligen todos los cursos', () => {
    const otro = est({ est: 'EST-101', grupo_id: 2, materia: 'Lengua y Literatura', notas: [6, 6, 6], promedio: 6, ultima: 6, estado: 'attention' });
    const t = informe({ lista: [...lista, otro] });
    expect(t.match(/INFORME DE RENDIMIENTO ACADÉMICO/g)).toHaveLength(2);
    expect(t).toContain('Curso:          10mo B');
    expect(nombreInforme({ hoy: '2025-11-10', lista, grupos })).toBe('informe-rendimiento_8voA_Matematica_2025-11-10.txt');
    expect(nombreInforme({ hoy: '2025-11-10', lista: [...lista, otro], grupos })).toBe('informe-rendimiento_todos-los-cursos_2025-11-10.txt');
  });

  it('privacidad: solo códigos EST, sin nombres, NEE ni etapa DECE', () => {
    const conNombre = lista.map(e => ({ ...e, nombre: 'Ana Pérez', motivo: 'TDAH confirmado' })) as EstudianteVista[];
    const t = informe({ lista: conNombre });
    expect(t).not.toMatch(/Ana|Pérez|nombre|TDAH/);
    expect(t).not.toMatch(/\bDECE\b(?! es siempre)/); // solo la nota fija de que derivar al DECE es decisión humana
    expect(t).not.toContain('EST-050:'); // un caso en etapa DECE no se lista para decisión
    const codigos = t.match(/\b[A-Z]{3}-\d+\b/g) ?? [];
    expect(codigos.every(c => /^(EST|DOC)-\d+$/.test(c))).toBe(true);
  });
});
