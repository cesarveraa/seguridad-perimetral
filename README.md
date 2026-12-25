# Seguridad perimetral

Aplicación web para analizar qué hay alrededor de una oficina y estimar sus riesgos. Se marca la ubicación en el mapa, se reúnen los lugares en un radio de 200 metros y se genera un informe con ayuda de un modelo de lenguaje.

## Estado

Es un **trabajo de un curso**, de mayo de 2025. Está terminado como ejercicio y no tiene desarrollo activo.

## Qué hace

1. Registra oficinas con su dirección, aforo e instalaciones.
2. Ubica cada oficina en Google Maps y busca los lugares cercanos.
3. Permite agregar puntos a mano con su tipo: riesgo, neutro, apoyo, acceso o salida. Los que trae Google Maps entran como neutros.
4. Genera un informe con el riesgo total, residual y geográfico, un resumen y controles recomendados.

## Cómo está hecho

```mermaid
flowchart LR
    Web["client/<br>Next.js"] --> Maps["Google Maps<br>mapa y lugares"]
    Web --> API["server/<br>FastAPI"]
    API --> Llama["Llama 4 Maverick<br>SambaNova"]
    Web --> Nav["Datos en<br>el navegador"]
```

| Ruta de la API | Qué devuelve |
| --- | --- |
| `POST /classify` | El tipo de cada lugar; la página todavía no la usa |
| `POST /analyze-risk` | Los niveles de riesgo |
| `POST /general-analysis` | Un resumen escrito |
| `POST /controls-analysis` | Controles recomendados |

## Ejecutarlo

Necesita una clave de Google Maps y otra de [SambaNova](https://cloud.sambanova.ai).

```bash
# API
cd server
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
echo "SAMBANOVA_API_KEY=tu-clave" > .env
uvicorn app.main:app --port 8000

# Página, en otra terminal
cd client
npm install
echo "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=tu-clave" > .env.local
npm run dev
```

La dirección de la API está escrita en `client/components/informe-seguridad.tsx`. Para usar la tuya, cámbiala por `http://localhost:8000`.

## Límites

- El informe es orientativo: lo escribe un modelo de lenguaje a partir de los lugares del mapa y no reemplaza una inspección.
- Si el modelo no responde, los riesgos se calculan con una regla simple y los «controles existentes» son **datos de ejemplo**, no los de la oficina.
- La API no tiene autenticación. No debe publicarse sin agregarla, porque cualquiera podría gastar el saldo de la clave.

## Contacto

Cesar Vera: [LinkedIn](https://www.linkedin.com/in/cesar-mateo-vera) o [cesar.vera.andrade@gmail.com](mailto:cesar.vera.andrade@gmail.com).
