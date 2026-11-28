import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = nombre => JSON.parse(readFileSync(new URL('../n8n/' + nombre + '.json', import.meta.url)));
const api = workflow('W-web-api');
const enviar = workflow('SW-enviar');
const run = (w, nombre, filas, nodos = {}) => {
  const code = w.nodes.find(n => n.name === nombre).parameters.jsCode;
  const $input = { first: () => ({ json: filas[0] }), all: () => filas.map(json => ({ json })) };
  return new Function('$input', '$', code)($input, n => ({ first: () => ({ json: nodos[n] }) }))[0].json;
};
const sesion = { docente: 'DOC-01', token_hash: 'prueba', expira: '2099-01-01' };
const validar = (body, fila = sesion) => run(api, 'Validar y elegir acción', [fila], { 'API web': { body } });

test('el escalamiento exige sesión, estudiante, caso y decisión del docente', () => {
  const body = { accion: 'escalar', caso_id: '21', est: 'EST-015', destino: 'coordinacion', confirmado: true, sin_mejoria: true };
  assert.equal(validar(body).destino, 3);
  assert.equal(validar({ ...body, destino: 'dece' }).destino, 5);
  for (const invalido of [{ confirmado: false }, { sin_mejoria: false }, { caso_id: '1; SELECT' }, { est: 'XYZ' }, { destino: 'padre' }]) {
    assert.equal(validar({ ...body, ...invalido }).ruta, 'error');
  }
  assert.equal(validar(body, { ...sesion, expira: '2000-01-01' }).respuesta.error, 'sesion');
  assert.equal(validar({ ...body, accion: 'estado_escalamiento' }).destino, null);
});

test('solo una reserva SQL del destino solicitado permite enviar', () => {
  const preparar = (fila, destino = 3) => run(api, 'Preparar escalamiento', [fila], {
    'Validar y elegir acción': { destino, docente: 'DOC-01', est: 'EST-015' },
  });
  assert.deepEqual(preparar({ Siguiente: 3, EtapaActual: 1 }, null), { ok: true, disponible: 'coordinacion', etapa: 1, despacho_pendiente: false });
  assert.equal(preparar({ Siguiente: 3 }).ok, false);
  assert.equal(preparar({ Siguiente: null }).ok, false);
  const autorizado = preparar({ Siguiente: 3, MensajeId: '30', Token: 'uuid', Texto: 'Plantilla' });
  assert.equal(autorizado.destinatario, 'coordinacion');
  assert.equal(autorizado.chatInput, 'confirmo');
});

test('Gmail configurado sin confirmación se registra como fallo y no como simulación', () => {
  const registro = (para, datos) => run(enviar, 'Fila para bitácora', [datos], {
    'Preparar correo': { para }, 'Revisar estudiante': { docente: 'DOC-01', est: 'EST-015' },
  });
  assert.equal(registro('', {}).estado, 'simulado');
  assert.equal(registro('demo@example.com', { id: 'gmail-id' }).estado, 'enviado');
  assert.equal(registro('demo@example.com', { error: 'Fallo' }).estado, 'fallo');
});

test('la respuesta incierta no libera la reserva de escalamiento', () => {
  const procesar = datos => run(api, 'Comprobar despacho', [datos], {
    'Validar y elegir acción': { caso_id: '21', docente: 'DOC-01' },
    'Preparar escalamiento': { mensaje_id: '30', token: '12345678-1234-1234-1234-123456789012' },
  });
  assert.equal(procesar({ ok: false, estado: 'fallo' }).ok, false);
  assert.match(procesar({ ok: true, estado: 'simulado' }).sql, /@Resultado='SIMULADO'/);
  assert.match(procesar({ ok: true, estado: 'enviado' }).sql, /@Resultado='ENVIADO'/);
});

test('abrir caso valida el grupo y el estudiante antes de escribir en SQL', () => {
  const body = { accion: 'abrir_caso', est: 'EST-132', grupo_id: 17 };
  const v = validar(body);
  assert.equal(v.abrirCaso, true);
  assert.equal(v.ruta, 'escalamiento');
  assert.equal(validar({ ...body, grupo_id: '17; DROP' }).ruta, 'error');
  assert.equal(validar({ ...body, est: 'XXX' }).ruta, 'error');
  assert.match(run(api, 'Comprobar caso y aviso', [{}], { 'Validar y elegir acción': v }).sql,
    /^EXEC api.AbrirCasoWeb @Docente='DOC-01', @Est='EST-132', @GrupoId=17$/);
  assert.deepEqual(run(api, 'Preparar escalamiento', [{ CasoAbierto: '71' }],
    { 'Validar y elegir acción': v }), { ok: true, caso_id: '71' });
});
