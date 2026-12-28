import type { Oficina } from "../tipos";
import type { Api } from "./index";
import { ErrorApi } from "./error";

const LLAVE = "clave-acceso";

export function recordarClave(clave: string) {
  sessionStorage.setItem(LLAVE, clave);
}

async function pedir<T = Oficina>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const cabeceras: Record<string, string> = {};
  const clave = sessionStorage.getItem(LLAVE);
  if (clave) cabeceras.Authorization = `Bearer ${encodeURIComponent(clave)}`;
  if (cuerpo !== undefined) cabeceras["Content-Type"] = "application/json";

  let respuesta: Response;
  try {
    respuesta = await fetch(`/api/${ruta}`, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi("No hay conexión con el servidor.");
  }
  if (respuesta.status === 204) return undefined as T;
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    const detalle = datos?.detail;
    throw new ErrorApi(
      typeof detalle === "string" ? detalle : respuesta.status === 422 ? "Hay un dato que no es válido." : "El servidor falló.",
      respuesta.status,
    );
  }
  return datos;
}

const oficina = (id: string) => `oficinas/${encodeURIComponent(id)}`;

export const apiServidor: Api = {
  estado: () => pedir("GET", "estado"),
  reglas: () => pedir("GET", "reglas"),
  listar: () => pedir("GET", "oficinas"),
  ver: (id) => pedir("GET", oficina(id)),
  crear: (datos) => pedir("POST", "oficinas", datos),
  cambiar: (id, cambios) => pedir("PATCH", oficina(id), cambios),
  eliminar: (id) => pedir("DELETE", oficina(id)),
  ubicar: (id, lugar) => pedir("PUT", `${oficina(id)}/ubicacion`, lugar),
  cargarLugares: (id) => pedir("POST", `${oficina(id)}/lugares`),
  agregarPunto: (id, punto) => pedir("POST", `${oficina(id)}/puntos`, punto),
  cambiarPunto: (id, puntoId, datos) => pedir("PATCH", `${oficina(id)}/puntos/${puntoId}`, datos),
  quitarPunto: (id, puntoId) => pedir("DELETE", `${oficina(id)}/puntos/${puntoId}`),
  redactar: async (id) => (await pedir<{ texto: string }>("POST", `${oficina(id)}/redaccion`)).texto,
};
