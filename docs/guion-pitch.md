# Guion final · Pitch NextLink (Show and Tell)

Técnica 5 (línea de contraste: Hoy frente a Con NextLink), con datos reales del Ecuador y enfoque en colegios privados. El núcleo dura 3:00 y la demo arranca en el segundo 45. Si el formato es de 4 min o más, se agregan bloques extra antes del pedido.

**Quién habla:**
- Cristopher: 0:00–2:05 (problema y demo).
- Julián: 2:05–3:00 (confianza, impacto y pedido).
- Esteban maneja la pantalla.
- Isaac responde las preguntas de datos y DECE.

**Regla de oro:** nada se presenta como medido si no lo medimos, y nada simulado se presenta como en vivo. Tono seguro y sobrio.

## Núcleo de 3:00

### 1 · Portada (0:00–0:05) · Cristopher
*Antes de hablar, Esteban pulsa "Preparar borradores con IA" en Por aprobar (medido: tarda unos 45 s).*

> Buenas tardes. Somos NextLink, y venimos a pedirles algo concreto. Pero primero, una pregunta: ¿cuándo termina el día de un docente?

### 2 · Hoy: colegios privados del Ecuador (0:05–0:25) · Cristopher
> En Quito, cuatro de cada diez docentes trabajan en colegios privados: más de trece mil. Y la ley es la misma para todos: cada estudiante que baja de siete necesita un plan individual de refuerzo. Ese plan, el aviso a la familia y el informe a coordinación los hace el docente, fuera de clase. En un estudio en Quevedo, más de la mitad de los docentes trabajaba entre dos y cinco horas extra cada semana. En un colegio privado, además, cada familia espera saber a tiempo cómo va su hijo.

Fuentes:
- Quito Cómo Vamos, *Factsheet Educación 2025* (datos del Mineduc 2022-2023): 31.104 docentes en Quito, el 42 % en colegios particulares; el 28,2 % de los estudiantes estudia en particulares.
- Reglamento General a la LOEI, art. 24: nota menor a 7 en el primer informe → plan individual de refuerzo.
- García Arreaga y Albarrasín, *Impact Research Journal*, 2025 (N = 25, Quevedo).

**No usar el 58,8 %:** viene de colegios fiscales. **No decir que los docentes privados están más agotados:** un estudio de Ibarra (2023-2024) encontró lo contrario.

### 3 · Hoy frente a Con NextLink (0:25–0:45) · Cristopher (técnica 5: línea de contraste)
> Entrevistamos a cuatro docentes de Eight Academy y nos contaron lo mismo: horas de seguimiento.
> - **Hoy** revisan las notas curso por curso; **mañana**, al abrir NextLink, ya ven quién está bajo siete.
> - **Hoy** cuentan de memoria los cinco días hábiles; **mañana**, la fecha límite está a la vista.
> - **Hoy** escriben a cada familia a mano; **mañana**, el mensaje está listo y el docente solo lo aprueba.
> - Y el informe para coordinación, que **hoy** se arma a mano curso por curso, sale en un clic.
>
> Nuestro usuario es el docente. Quien gana es el estudiante que, como nos dijeron, hoy es "la última rueda del tren". Se los mostramos.

### 4 · Demo en vivo (0:45–2:00) · Cristopher narra, Esteban maneja
1. **Hoy (0:45):** "Lo decide la regla del 7 del colegio, no la IA."
2. **Ficha (0:55):** "El docente ve por qué está aquí, en una línea."
3. **Asistente (1:05):** "Cada propuesta dice de qué regla sale."
4. **Por aprobar (1:15):** el porqué, cuánto le falta para el 7 y el plan de 2 semanas.
5. **Editar y aprobar (1:30):** "El candado está en el código."
6. **Correo (1:40):** llega "NextLink (DEMO)". **Es el clímax.**
7. **Informe (1:50):** "Informe para coordinación (.txt)" en Estudiantes. "Lo que hoy se arma a mano, en un clic."

**Plan B:** si algo tarda más de 5 s, se dice en voz alta y se pasa a la siguiente opción.

### 5 · Lo medimos (2:00–2:10) · Julián
> Y no lo suponemos: lo medimos, con una docente de demo de seis cursos y ciento veinte estudiantes. Ver quién está bajo siete, con sus plazos, en los seis cursos: cinco segundos y medio. Preparar el plan y el mensaje a la familia: unos catorce segundos por estudiante, y el docente revisa y aprueba. Y el informe para coordinación, que hoy se arma a mano curso por curso, sale en menos de un segundo.

Medido el 28-nov con DOC-01, con n8n y Azure reales:
- Hoy: 5,3–5,7 s.
- IA: 43 s para 3 estudiantes.
- Informe: 30 ms.

### 6 · Cómo funciona y por qué es seguro (2:10–2:22) · Julián
> No entrenamos un modelo: lo contextualizamos con las reglas del colegio y le pusimos candados. En n8n, las reglas detectan y la IA redacta con doce fichas sacadas de las entrevistas, citando la que usa. Un candado en el código impide enviar nada sin la aprobación del docente. La IA no ve nombres, solo códigos y notas. Si el docente le cuenta que un estudiante tiene una necesidad educativa especial, el mensaje se suaviza y nunca nombra el diagnóstico. Y pasar a orientación es siempre una decisión humana. Hoy, todo con datos sintéticos.

### 7 · El impacto (2:22–2:35) · Julián
> ¿Funciona la alerta temprana? Un ensayo del Banco Mundial en cuatro mil escuelas de Guatemala bajó el abandono un cuatro por ciento, por menos de tres dólares por estudiante. Es una referencia, no nuestro resultado. Nuestras cifras no las vamos a inventar: las vamos a medir. Cuántos casos se atienden dentro de los cinco días, y cuántos minutos le toma cada uno al docente.

*Con 3 min: aquí se avanzan dos diapositivas seguidas, hasta "Nuestro pedido".*

Fuente: Vazquez, Haimovich y Adelman (2021). El dato es −4 %, que equivale a 1,3 puntos, medido en el paso de primaria a secundaria.

### 8 · El pedido (2:35–3:00) · Julián, despacio
> Por eso venimos a pedirles tres cosas. Uno: un piloto de cuatro semanas con tres docentes voluntarios de La Prensa. Dos: una exportación de notas autorizada por el colegio, con un convenio de protección de datos. Tres: una persona de coordinación que valide las reglas con nosotros. *(pausa)* Hoy, un docente pasa sus noches armando reportes y escribiendo mensajes uno por uno. Con NextLink, sabe quién se queda atrás, por qué y qué hacer, y nada sale sin su aprobación. Ningún estudiante debería ser la última rueda del tren porque su docente no tuvo tiempo de enterarse. **Dennos un mes, y les traemos los números.** Somos NextLink. Gracias.

## Bloques extra (4 min o más, antes del pedido)

**A · Gana todo el colegio** (+15 s, Julián)
- Los docentes cumplen los procesos sin papeleo y reciben menos llamados de atención.
- Los estudiantes tienen un seguimiento más rápido y personalizado.
- Las familias se enteran a tiempo.
- Coordinación y orientación reciben solo lo que debe escalar.
- Cierre: "Nuestra hipótesis, que el piloto empieza a medir: mejores notas, más prestigio y más familias que eligen Eight."

**B · Por qué crece** (+10 s, Julián)
- Las reglas son configuración, no código.
- Eight es el cliente cero, no el único.

**C · Demo ampliada** (6 min o más, Cristopher)
- Telegram con nota de voz.
- Candado en vivo: sin "confirmo" no sale nada.
- La ejecución en n8n.
- Lo que no resolvemos: no reemplazamos al DECE, no predecimos deserción y no nos conectamos sin convenio.

## Preguntas del jurado (15 s cada una)

| Pregunta | Responde | Respuesta |
|---|---|---|
| ¿De dónde salen sus datos? | Cristopher | De 4 entrevistas a docentes de Eight, del art. 24 del Reglamento de la LOEI, de datos del Mineduc para Quito y de un estudio en Quevedo. Los estudiantes de la demo son sintéticos. |
| ¿Por qué colegios privados? | Cristopher | Eight es privado y un colegio privado puede adoptarlo sin licitación. En Quito trabaja ahí el 42 % de los docentes, y estos colegios compiten por familias. Los fiscales vendrían después, con un convenio con el Mineduc. |
| ¿Los docentes privados tienen más carga? | Isaac | No lo afirmamos: un estudio en Ibarra encontró menos agotamiento en el privado. La obligación del plan de refuerzo y del informe es la misma, y hoy se hace a mano. |
| ¿Entrenaron un modelo? | Julián | No. Contextualizamos gpt-5-mini con datos, 12 fichas y candados en código. |
| ¿Quién decide el riesgo, la IA? | Isaac | No. Lo decide una regla fija: promedio bajo 7, faltas, pendientes y plazo de 5 días. La IA explica y redacta. |
| ¿Y si la IA se equivoca? | Julián | El docente lee, edita o descarta. Cada propuesta cita la ficha que usó. |
| ¿Y si falla OpenAI o n8n? | Julián | Falla cerrado: no se envía nada y se puede reintentar. Nunca respuestas inventadas. |
| ¿Cómo garantizan que nada sale sin el docente? | Julián | El candado está en el código del envío: exige "confirmo" en el chat o el botón Aprobar en la web. |
| ¿Y el DECE? | Isaac | Siempre lo decide el docente, con una plantilla neutra fija. La IA no lo redacta. |
| ¿Qué datos ve la IA? | Isaac | Códigos, materia, notas y pendientes. No ve nombres ni datos de salud. Lo que el docente escribe en el chat sí llega a OpenAI. |
| ¿Y las NEE? | Isaac | No se guardan. Si el docente las menciona, el mensaje se suaviza y nunca nombra el diagnóstico. |
| ¿Es legal con datos reales? | Cristopher | Hoy solo hay datos sintéticos. Con datos reales harían falta un contrato de encargo, una base para la transferencia y una evaluación de impacto. Es nuestra lectura; hay que verificarla con un abogado. |
| ¿Por qué no se conectan a la plataforma de notas? | Cristopher | Sin convenio no es legítimo. Primero un CSV autorizado; luego una API con convenio. |
| ¿Por qué n8n? | Julián | La lógica se ve: TI del colegio puede revisarla sin reescribir una app. |
| ¿Cuánto tiempo ahorra? | Cristopher | No lo medimos todavía. El piloto medirá los minutos por caso, antes y después. |
| ¿Cuánto cuesta? | Cristopher | Lo paga el colegio: n8n Cloud más la IA por caso. Lo calcularemos con ejecuciones reales. |
| ¿Por qué fechas de 2025? | Isaac | El dataset oficial ficticio tiene corte en noviembre de 2025. |
| ¿Por qué no WhatsApp? | Julián | Meta bloqueó el acceso. Usamos correo para las familias y Telegram para el docente. |
| ¿Es perfilamiento? | Isaac | No hay puntajes predictivos, solo las reglas que el colegio ya usa. |

## Si falla en escena

| Falla | Qué hacer |
|---|---|
| Azure tarda | Contar el flujo mientras despierta: "la base se duerme; tarda un minuto". |
| La IA no responde | Reintentar una vez y, si sigue, usar los borradores de las 14:40. |
| Gmail no envía | Mostrar Historial y la ejecución en n8n. |
| La web no carga | Hacer la demo completa por Telegram. |
| n8n o internet caídos | Pasar el video, solo con confirmación de la mesa técnica. |

## Checklist

- [ ] **Ya:** confirmar la duración real con la mesa técnica.
- [ ] **Antes de las 14:00:** consentimiento verbal marcado en docs/entrevistas/resumen.md · docs/pitch.pdf · tag `entrega` · formulario · video de respaldo.
- [ ] Dos ensayos con cronómetro (objetivo: 2:55).
- [ ] **14:40:**
  - [ ] Despertar Azure.
  - [ ] Iniciar sesión.
  - [ ] Correr la revisión de respaldo.
  - [ ] Revisar que los workflows estén activos.
  - [ ] Enviar un correo de prueba.
  - [ ] Probar el bot de Telegram.
- [ ] Leer en pantalla el número real de estudiantes (120).
- [ ] Datos móviles como respaldo del wifi.
- [ ] **14:55:** abrir Hoy otra vez.
