/**
 * Acceso privado del dueño mediante clave en servidor (SPEC-004 §4.3 / §5.6).
 * Esqueleto de Fase 0 — implementación asignada a A4.
 */

export function ownerAccessConfigured(): boolean {
  throw new Error("pendiente");
}

export function verifyOwnerKey(_input: string | null | undefined): boolean {
  throw new Error("pendiente");
}

export function isOwnerSession(
  _session: { customerId?: string | null } | null | undefined,
): boolean {
  throw new Error("pendiente");
}
