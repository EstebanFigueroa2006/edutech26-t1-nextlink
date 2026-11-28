import { readFileSync, writeFileSync } from 'node:fs';

const [entrada, salida] = process.argv.slice(2);
if (!entrada || !salida || entrada === salida) {
  throw new Error('Uso: node n8n/integrar-seguimiento.mjs EXPORTADO.json ACTUALIZADO.json');
}

const leer = ruta => JSON.parse(readFileSync(ruta, 'utf8'));
const original = leer(entrada);
const actualizado = leer(new URL('./W-web-api.json', import.meta.url));
const buscar = (flujo, nombre) => flujo.nodes.find(n => n.name === nombre);
const validar = buscar(original, 'Validar y elegir acción');
const rutas = buscar(original, 'Ruta')?.parameters?.rules?.values;
const salidas = original.connections?.Ruta?.main;
const rutasNuevas = buscar(actualizado, 'Ruta').parameters.rules.values;
const indiceNuevo = rutasNuevas.findIndex(r => r.conditions.conditions[0].rightValue === 'escalamiento');
const regla = rutasNuevas[indiceNuevo];
const codigoNuevo = buscar(actualizado, validar?.name)?.parameters?.jsCode;
const inicio = codigoNuevo?.indexOf("if (accion === 'abrir_caso')");
const final = codigoNuevo?.indexOf("if (accion === 'panel')", inicio);
const ancla = "if (accion === 'panel')";

if (!validar?.parameters?.jsCode?.includes(ancla) || !rutas || salidas?.length !== rutas.length + 1
    || inicio < 0 || final <= inicio || !buscar(original, 'Responder')) {
  throw new Error('El flujo exportado no tiene la estructura esperada de W-web-api.');
}

const destino = actualizado.connections.Ruta.main[indiceNuevo][0].node;
const nuevos = new Set();
function visitar(nombre) {
  if (nombre === 'Responder' || nuevos.has(nombre)) return;
  nuevos.add(nombre);
  for (const e of actualizado.connections[nombre].main.flat()) visitar(e.node);
}
visitar(destino);
const coincidencias = [...nuevos].filter(nombre => buscar(original, nombre));
const indiceActual = rutas.findIndex(r => r.conditions.conditions[0].rightValue === 'escalamiento');
if ((indiceActual === -1 && coincidencias.length) || (indiceActual !== -1 && coincidencias.length !== nuevos.size)) {
  throw new Error('El exportado contiene cambios parciales de escalamiento. Revisa sus nodos antes de integrarlos.');
}

const codigo = validar.parameters.jsCode;
const anterior = codigo.indexOf("if (accion === 'estado_escalamiento'");
const aperturaAnterior = codigo.indexOf("if (accion === 'abrir_caso')");
const corte = aperturaAnterior >= 0 ? aperturaAnterior : anterior >= 0 ? anterior : codigo.indexOf(ancla);
validar.parameters.jsCode = codigo.slice(0, corte) + codigoNuevo.slice(inicio, final) + codigo.slice(codigo.indexOf(ancla));

if (indiceActual === -1) {
  salidas.splice(rutas.length, 0, [{ node: destino, type: 'main', index: 0 }]);
  rutas.push(regla);
}

for (const nombre of nuevos) {
  const antiguo = buscar(original, nombre);
  const nodo = buscar(actualizado, nombre);
  const credenciales = antiguo?.credentials ?? buscar(original, 'Azure SQL · Detalle')?.credentials;
  if (nodo.type === 'n8n-nodes-base.microsoftSql' && credenciales) nodo.credentials = credenciales;
  if (nombre === 'Enviar escalamiento') {
    const workflowId = antiguo?.parameters.workflowId;
    if (workflowId) nodo.parameters.workflowId = workflowId;
  }
  if (antiguo) original.nodes[original.nodes.indexOf(antiguo)] = nodo;
  else original.nodes.push(nodo);
  original.connections[nombre] = actualizado.connections[nombre];
}

writeFileSync(salida, JSON.stringify(original, null, 2) + '\n', { flag: 'wx' });
console.log('Salida preparada. Conserva las acciones del flujo exportado y vincula Enviar escalamiento a SW-enviar.');
