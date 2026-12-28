// La demostración no tiene servidor: corre en el navegador el mismo motor de reglas, con Pyodide.
import { cp, mkdir, readdir, rm } from "node:fs/promises";

const raiz = new URL("..", import.meta.url);
const carpeta = (ruta) => new URL(ruta, raiz);

const PYODIDE = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];

for (const destino of ["public/motor/", "public/pyodide/"]) {
  await rm(carpeta(destino), { recursive: true, force: true });
  await mkdir(carpeta(destino), { recursive: true });
}
for (const archivo of await readdir(carpeta("../server/motor/"))) {
  if (/\.(py|json)$/.test(archivo)) await cp(carpeta(`../server/motor/${archivo}`), carpeta(`public/motor/${archivo}`));
}
for (const archivo of PYODIDE) {
  await cp(carpeta(`node_modules/pyodide/${archivo}`), carpeta(`public/pyodide/${archivo}`));
}
