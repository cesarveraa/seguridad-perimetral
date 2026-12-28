import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { apiServidor, recordarClave } from "@/lib/api/servidor";
import { distancia } from "@/lib/distancia";

const pedidos = vi.fn();
const responder = (estado: number, cuerpo: unknown) =>
  pedidos.mockResolvedValueOnce(new Response(JSON.stringify(cuerpo), { status: estado }));

beforeEach(() => vi.stubGlobal("fetch", pedidos));
afterEach(() => {
  pedidos.mockReset();
  sessionStorage.clear();
});

test("manda la clave codificada, para que admita cualquier letra", async () => {
  recordarClave("contraseña ✓");
  responder(200, []);
  await apiServidor.listar();
  expect(pedidos.mock.calls[0][1].headers.Authorization).toBe("Bearer contrase%C3%B1a%20%E2%9C%93");
});

test("muestra el motivo que da el servidor", async () => {
  responder(422, { detail: "La oficina necesita un nombre." });
  await expect(apiServidor.ver("1")).rejects.toThrow("La oficina necesita un nombre.");
});

test("no muestra el detalle técnico de una validación", async () => {
  responder(422, { detail: [{ loc: ["body", "aforo"], msg: "Input should be…" }] });
  await expect(apiServidor.ver("1")).rejects.toThrow("Hay un dato que no es válido.");
});

test("avisa cuando no hay conexión", async () => {
  pedidos.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await expect(apiServidor.listar()).rejects.toThrow("No hay conexión con el servidor.");
});

test("mide en metros", () => {
  expect(distancia({ lat: -16.5, lng: -68.13 }, { lat: -16.501, lng: -68.13 })).toBe(111);
});
