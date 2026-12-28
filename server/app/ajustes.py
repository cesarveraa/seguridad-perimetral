import os
from pathlib import Path

BASE_DE_DATOS = Path(os.getenv("BASE_DE_DATOS", "datos/seguridad.db"))
PAGINA = Path(os.getenv("PAGINA", "../client/out"))

# Vacía: entra cualquiera que llegue al puerto. compose.yml solo lo abre en esta máquina.
CLAVE_ACCESO = os.getenv("CLAVE_ACCESO", "")

OVERPASS = os.getenv(
    "OVERPASS", "https://overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter"
).split(",")

# Opcional. Sirve cualquier servicio compatible con la API de OpenAI, también uno local.
IA_URL = os.getenv("IA_URL", "").rstrip("/")
IA_MODELO = os.getenv("IA_MODELO", "")
IA_CLAVE = os.getenv("IA_CLAVE", "")
