# Seguridad perimetral

Evalúa el riesgo de una oficina según lo que tiene a 200 metros a la redonda. Se marca la oficina en el mapa, la aplicación trae los lugares cercanos de OpenStreetMap, los clasifica y arma un informe que explica de dónde sale cada número. Sigue los pasos de evaluación perimetral de la materia de Seguridad de Sistemas de la **Mgr. Ing. Lourdes Peredo Quiroga**, en la UCB.

**[Abrir la demostración](https://cesarveraa.github.io/seguridad-perimetral/)**

![Informe de una oficina de muestra](docs/informe.png)

## Qué hace

- **Oficinas:** datos, aforo, instalaciones, procesos críticos y servicios, con un resumen de todas en Estadísticas.
- **Mapa:** busca los lugares cercanos y los separa en puntos de riesgo (PR), de apoyo (PA) y neutros (PN), vías de acceso (Va) y de escape (Ve), y riesgo geográfico: aglomeraciones (A), inundaciones (I) y deslizamientos (D).
- **Correcciones:** cualquier punto se puede cambiar o quitar, y se agregan otros a mano. Al volver a buscar, los cambios y los agregados se conservan.
- **Informe:** riesgo total, residual y geográfico, la cuenta completa, los controles que ya existen y los que más bajarían el riesgo. Se imprime o se guarda en PDF.
- **IA, opcional:** redacta un párrafo a partir del informe y de una foto de la oficina. No decide los niveles.

![Mapa con los puntos clasificados](docs/mapa.png)

## Cómo se evalúa

1. Se registran las instalaciones y se define la **zona de control** (ZC), que es la oficina.
2. Se dibuja la zona de influencia, de 200 metros.
3. Se identifica el entorno: PR, PN, PA, Va y Ve.
4. Se revisa el riesgo geográfico.
5. Se determina el riesgo total y, con los controles existentes, el residual.

Los pasos son del curso. Los puntajes se agregaron aquí, para que dos personas lleguen al mismo resultado:

```text
puntos de una clase = peso (1 a 3) × cercanía (3 hasta 50 m, 2 hasta 100 m, 1 hasta 200 m), +1 si hay 3 o más
probabilidad        = de 1 a 5, según amenazas − apoyos / 2
impacto             = de 1 a 5, según el aforo, +1 si hay menos de dos calles para salir
riesgo              = probabilidad × impacto: Bajo hasta 5, Medio hasta 12, Alto hasta 25
```

De cada clase cuenta solo el punto más cercano, para que una zona mejor mapeada no parezca más peligrosa. En el riesgo residual, un control deja a la mitad las amenazas que cubre, y dos o más, a un cuarto; el sistema contra incendios y el plan de evacuación bajan además el impacto.

Los pesos, los límites, las clases y los controles están en [`reglas.json`](server/motor/reglas.json) y se cambian sin tocar el código.

![La cuenta de una oficina de muestra](docs/calculo.png)

## Correrla

Con Docker:

```bash
docker compose up --build
```

Se abre en <http://localhost:8015>. No necesita claves. Para pedir una clave de acceso o activar la IA, copie `.env.example` como `.env` y complete lo que use.

Para desarrollar, con Python 3.13 y Node.js 24:

```bash
# API
cd server
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --port 8015 --reload

# Página, en otra terminal: http://localhost:3000
cd client
npm install
npm run dev
```

Pruebas: `pytest` y `ruff check .` en `server/`; `npm test` y `npm run lint` en `client/`.

## Cómo está hecha

```mermaid
flowchart LR
    Web["client/<br>Next.js y Leaflet"] --> API["server/app<br>FastAPI"]
    API --> Motor["server/motor<br>reglas en Python"]
    API --> Base[("SQLite")]
    API --> OSM["OpenStreetMap<br>Overpass"]
    API -.-> IA["IA opcional"]
    Demo["Demostración"] --> Pyodide["Pyodide"] --> Motor
```

La demostración no tiene servidor: corre en el navegador el mismo motor de Python, con [Pyodide](https://pyodide.org), y guarda los datos ahí mismo.

## Límites

- El informe es orientativo y no reemplaza una inspección. Los pesos son un criterio propio, no una norma.
- Depende de lo que haya en OpenStreetMap: lo que nadie mapeó no aparece, y conviene revisar los puntos antes de usar el informe.
- Tiene una sola clave de acceso para todos; no hay usuarios ni permisos.

## Créditos

- La metodología es de la **Mgr. Ing. Lourdes Peredo Quiroga**, docente de Seguridad de Sistemas (SIS 321) en la carrera de Ingeniería de Sistemas de la Universidad Católica Boliviana "San Pablo", La Paz.
- Nació en mayo de 2025 como el módulo 15 del proyecto final del Grupo Psico: Ignacio Garcia, Christian Mendoza, Jhulianna Tarqui y Cesar Vera.
- Los lugares y el mapa son de los [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), con licencia ODbL.

## Contacto

Cesar Vera: [LinkedIn](https://www.linkedin.com/in/cesar-mateo-vera) o [cesar.vera.andrade@gmail.com](mailto:cesar.vera.andrade@gmail.com).
