/** Ronda 3.1: correcciones de la revisión de la Ronda 3. */
import { describe, expect, it } from "vitest";
import { mergeLog, type LogEntry } from "@/lib/hitlog";

const entry = (id: string, answer: LogEntry["answer"] = null): LogEntry => ({
  id, kind: "clave", start: "2027-01-10", end: "2027-01-12", tone: "roce", agreement: null, created: "2027-01-01", answer, answered: null,
});

describe("registro abierto en dos pestañas", () => {
  it("conserva las respuestas y los tramos de ambas", () => {
    const merged = mergeLog([entry("a", "si"), entry("b"), entry("c")], [entry("a"), entry("b", "no"), entry("d")]);
    expect(merged.map((e) => [e.id, e.answer])).toEqual([["a", "si"], ["b", "no"], ["c", null], ["d", null]]);
  });
  it("si ambas respondieron, vale la que ya estaba guardada", () => {
    expect(mergeLog([entry("a", "si")], [entry("a", "no")])[0].answer).toBe("si");
  });
});
