import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import reglas from "../../server/motor/reglas.json";
import ejemplos from "../public/ejemplos.json";
import { ConOficina } from "@/components/con-oficina";
import { Entorno } from "@/components/entorno";
import { Informe } from "@/components/informe";
import { Panel } from "@/components/panel";
import { api } from "@/lib/api";
import { ErrorApi } from "@/lib/api/error";
import type { Oficina, Reglas } from "@/lib/tipos";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("id=ejemplo-1") }));
vi.mock("@/components/mapa-diferido", () => ({ Mapa: () => <div>mapa</div> }));

const [central, sur] = ejemplos as unknown as Oficina[];

beforeEach(() => {
  vi.spyOn(api, "estado").mockResolvedValue({ con_clave: false, con_ia: false });
  vi.spyOn(api, "reglas").mockResolvedValue(reglas as unknown as Reglas);
  vi.spyOn(api, "listar").mockResolvedValue([central, sur]);
  vi.spyOn(api, "ver").mockResolvedValue(central);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const abrir = (pantalla: React.ReactNode) => render(<Entorno>{pantalla}</Entorno>);

test("crea una oficina con los procesos en líneas separadas", async () => {
  const crear = vi.spyOn(api, "crear").mockResolvedValue({ ...sur, id: "3", nombre: "Nueva", evaluacion: null });
  abrir(<Panel />);
  await userEvent.click(await screen.findByRole("button", { name: "Nueva Oficina" }));
  await userEvent.type(screen.getByLabelText("Nombre"), "Nueva");
  await userEvent.type(screen.getByLabelText("Aforo"), "30");
  await userEvent.type(screen.getByLabelText("Procesos críticos"), "Cajas{enter}{enter} Archivo ");
  await userEvent.click(screen.getByRole("button", { name: "Crear Oficina" }));
  await screen.findByRole("heading", { name: "Nueva" });
  expect(crear.mock.calls[0][0]).toMatchObject({ nombre: "Nueva", aforo: 30, procesos: ["Cajas", "Archivo"] });
  expect(screen.getByText(/Sin evaluar/)).toBeTruthy();
});

test("si guardar falla, el formulario sigue abierto con lo escrito", async () => {
  vi.spyOn(api, "crear").mockRejectedValue(new ErrorApi("No hay conexión con el servidor."));
  abrir(<Panel />);
  await userEvent.click(await screen.findByRole("button", { name: "Nueva Oficina" }));
  await userEvent.type(screen.getByLabelText("Nombre"), "Nueva");
  await userEvent.type(screen.getByLabelText("Aforo"), "30");
  await userEvent.click(screen.getByRole("button", { name: "Crear Oficina" }));
  expect((await screen.findByRole("alert")).textContent).toContain("No hay conexión");
  expect((screen.getByLabelText("Nombre") as HTMLInputElement).value).toBe("Nueva");
});

test("pide confirmar antes de eliminar", async () => {
  const eliminar = vi.spyOn(api, "eliminar").mockResolvedValue();
  abrir(<Panel />);
  await userEvent.click(await screen.findByRole("button", { name: "Eliminar Agencia Sur" }));
  expect(eliminar).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
  await waitFor(() => expect(screen.queryByText("Agencia Sur")).toBeNull());
  expect(eliminar).toHaveBeenCalledWith(sur.id);
});

test("el informe muestra la cuenta y guarda los controles que se marcan", async () => {
  const cambiar = vi.spyOn(api, "cambiar").mockResolvedValue({ ...central, controles: [...central.controles, "acceso"] });
  abrir(<ConOficina pantalla={Informe} />);
  expect(await screen.findByText(central.evaluacion!.resumen)).toBeTruthy();
  const tabla = within(screen.getByRole("table"));
  for (const factor of central.evaluacion!.amenazas) expect(tabla.getByText(factor.nombre)).toBeTruthy();
  await userEvent.click(screen.getByRole("checkbox", { name: "Control de acceso" }));
  expect(cambiar).toHaveBeenCalledWith(central.id, { controles: [...central.controles, "acceso"] });
  expect(screen.queryByRole("button", { name: "Redactar con IA" })).toBeNull();
});

test("con clave, no muestra nada hasta que sea la correcta", async () => {
  vi.spyOn(api, "reglas").mockRejectedValueOnce(new ErrorApi("Falta la clave", 401)).mockRejectedValueOnce(new ErrorApi("Clave incorrecta", 401));
  abrir(<Panel />);
  await userEvent.type(await screen.findByLabelText("Clave de acceso"), "mala");
  await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Clave incorrecta");
  await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
  expect(await screen.findByText("Oficina Central")).toBeTruthy();
});
