import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { SESSION_STORAGE_KEY } from "@/lib/auth";
import {
  LIMITES,
  aplicarEdiciones,
  borrarPendiente,
  esRepresentante,
  guardarEdicion,
  guardarPreguntaPendiente,
  tomarPreguntaPendiente,
  validarBorrador,
  validarCodigoEstudiante,
  notaMaximaTarea,
  validarNotaTarea,
  validarPregunta,
} from "@/lib/validaciones";

// Nodo «Validar» de W-aprobar: la web debe decidir igual que el servidor.
const wf = JSON.parse(readFileSync(resolve(__dirname, "../../../n8n/W-aprobar.json"), "utf8")) as {
  nodes: { name: string; parameters: { jsCode?: string } }[];
};
const codigoServidor = wf.nodes.find((n) => n.name === "Validar")!.parameters.jsCode!;
const servidor = (b: object) =>
  (
    new Function("$input", codigoServidor)({
      all: () => [
        { json: { body: { ...b, approved: true, approvedAt: "2026-01-15T10:00:00.000Z" } } },
      ],
    }) as { json: { ok: boolean } }[]
  )[0]!.json;

const base = {
  code: "EST-015",
  recipient: "Representante de EST-015",
  reason: "Rendimiento · Matemática",
  text: "Hola, queremos acompañar el progreso de EST-015 en Matemática esta semana.",
};

describe("validarBorrador", () => {
  const casos: Record<string, Partial<typeof base>> = {
    válido: {},
    "casi vacío": { text: "  ok  " },
    vacío: { text: "" },
    "exactamente 10": { text: "1234567890" },
    "1000 caracteres": { text: "a".repeat(1000) },
    "1001 caracteres": { text: "a".repeat(1001) },
    "otro estudiante": { text: "Hola, igual que EST-016, debes entregar la tarea." },
    DECE: { text: "Si no mejora, lo derivaremos al DECE esta semana." },
    "D.E.C.E.": { text: "El D.E.C.E. se comunicará con ustedes pronto." },
    "«padece» no es DECE": { text: "Si padece alguna dificultad, avísenos por favor." },
    "DECE en el motivo": { reason: "Derivar al DECE" },
  };
  for (const [nombre, cambios] of Object.entries(casos)) {
    it(`«${nombre}»: decide igual que n8n`, () => {
      const b = { ...base, ...cambios };
      expect(validarBorrador(b).ok).toBe(servidor(b).ok);
    });
  }
  it("explica cada problema", () => {
    expect(validarBorrador({ ...base, text: "hola" }).errores[0]).toMatch(/muy corto/);
    expect(
      validarBorrador({ ...base, text: "Hola EST-015 y EST-016, avisen al DECE." }).errores.join(
        " ",
      ),
    ).toMatch(/EST-016.*DECE/);
  });
});

describe("validarPregunta", () => {
  it(`acepta hasta ${LIMITES.preguntaMax} caracteres y rechaza vacías`, () => {
    expect(validarPregunta("¿Qué estudiantes están peor?").ok).toBe(true);
    expect(validarPregunta("   ").ok).toBe(false);
    expect(validarPregunta("x".repeat(500)).ok).toBe(true);
    expect(validarPregunta("x".repeat(501))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/máximo 500/),
    });
  });
});

describe("validarCodigoEstudiante", () => {
  it("normaliza el formato EST-###", () => {
    expect(validarCodigoEstudiante(" est-015 ")).toEqual({ ok: true, codigo: "EST-015" });
  });
  it.each(["XYZ", "EST-15", "EST-0150", "EST-01a", "", "<b>x</b>"])(
    "rechaza «%s» con un mensaje claro",
    (c) => {
      expect(validarCodigoEstudiante(c)).toMatchObject({
        ok: false,
        error: expect.stringMatching(/EST-###/),
      });
    },
  );
});

it("pide confirmación solo para representantes", () => {
  expect(esRepresentante("Representante de EST-015")).toBe(true);
  expect(esRepresentante("Estudiante EST-002")).toBe(false);
});

describe("trabajo pendiente al vencer la sesión", () => {
  const sesion = (docente: string, expira = "2099-01-01T00:00:00Z") =>
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ token: "a".repeat(64), docente, nombre: "", materia: "", expira }),
    );
  beforeEach(() => {
    sessionStorage.clear();
    borrarPendiente();
  });

  it("conserva el borrador editado aunque la sesión venza y lo devuelve al mismo docente", () => {
    sesion("DOC-01");
    guardarEdicion("draft-1", "Texto editado por el docente");
    sessionStorage.removeItem(SESSION_STORAGE_KEY); // vence
    sesion("DOC-01"); // vuelve a entrar
    const [d] = aplicarEdiciones([{ id: "draft-1", text: "original" }]);
    expect(d!.text).toBe("Texto editado por el docente");
  });
  it("no pasa los borradores de un docente a otro", () => {
    sesion("DOC-01");
    guardarEdicion("draft-1", "De DOC-01");
    sesion("DOC-02");
    expect(aplicarEdiciones([{ id: "draft-1", text: "original" }])[0]!.text).toBe("original");
  });
  it("recupera la pregunta del chat una sola vez", () => {
    sesion("DOC-01");
    guardarPreguntaPendiente("¿Quién está peor?");
    expect(tomarPreguntaPendiente()).toBe("¿Quién está peor?");
    expect(tomarPreguntaPendiente()).toBe("");
  });
});

describe('tarea entregada tarde: justificante médico', () => {
  it('con justificante se califica sobre 10; sin justificante, sobre 7', () => {
    expect(notaMaximaTarea(true)).toBe(10);
    expect(notaMaximaTarea(false)).toBe(7);
    expect(validarNotaTarea({ nota: 9.5, justificanteMedico: true, dentroDelPlazo: true }).notaFinal).toBe(9.5);
    expect(validarNotaTarea({ nota: 9.5, justificanteMedico: false, dentroDelPlazo: true }).notaFinal).toBe(7);
    expect(validarNotaTarea({ nota: 6, justificanteMedico: false, dentroDelPlazo: true }).notaFinal).toBe(6);
  });
  it('fuera de los 5 días hábiles no se califica, con o sin justificante', () => {
    for (const justificanteMedico of [true, false]) {
      const r = validarNotaTarea({ nota: 8, justificanteMedico, dentroDelPlazo: false });
      expect(r.ok).toBe(false);
      expect(r.notaFinal).toBeNull();
    }
  });
  it('rechaza notas fuera de 0 a 10', () => {
    expect(validarNotaTarea({ nota: 11, justificanteMedico: true, dentroDelPlazo: true }).ok).toBe(false);
    expect(validarNotaTarea({ nota: -1, justificanteMedico: false, dentroDelPlazo: true }).ok).toBe(false);
  });
});
