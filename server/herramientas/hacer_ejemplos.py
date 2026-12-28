"""Arma las oficinas de muestra de la demostración: inventadas, con los alrededores reales de OpenStreetMap.

Desde server/: python -m herramientas.hacer_ejemplos
"""

import json
from datetime import UTC, datetime
from pathlib import Path

from app.servicios import buscar_lugares
from motor import oficinas

DESTINO = Path(__file__).parents[2] / "client/public/ejemplos.json"

PROCESOS = ["Atención al cliente", "Gestión de documentos", "Operaciones financieras", "Seguridad de la información"]
SERVICIOS = ["Asesoría financiera", "Gestión de cuentas", "Préstamos y créditos", "Servicios digitales"]

MUESTRAS = [
    ((-16.5040, -68.1310), {
        "nombre": "Oficina Central", "direccion": "Av. Villazón", "departamento": "La Paz", "ciudad": "La Paz",
        "zona": "Centro", "aforo": 80, "instalaciones": "Cajas, archivo y sala de reuniones",
        "procesos": PROCESOS, "servicios": SERVICIOS, "controles": ["cctv", "guardias"],
    }),
    ((-16.5395, -68.0780), {
        "nombre": "Agencia Sur", "direccion": "Av. Ballivián", "departamento": "La Paz", "ciudad": "La Paz",
        "zona": "Calacoto", "aforo": 160, "instalaciones": "Dos plantas, cajas y estacionamiento",
        "procesos": PROCESOS[:2], "servicios": SERVICIOS[:3], "controles": ["cctv"],
    }),
    ((-16.5040, -68.1625), {
        "nombre": "Agencia El Alto", "direccion": "Ceja", "departamento": "La Paz", "ciudad": "El Alto",
        "zona": "12 de Octubre", "aforo": 25, "instalaciones": "Una planta con dos cajas",
        "procesos": PROCESOS[:3], "servicios": SERVICIOS[1:], "controles": ["acceso"],
    }),
]


def main():
    ahora = datetime.now(UTC).isoformat(timespec="seconds")
    ejemplos = []
    for numero, (lugar, datos) in enumerate(MUESTRAS, 1):
        oficina = oficinas.mover(oficinas.crear(f"ejemplo-{numero}", datos), *lugar)
        oficina = oficinas.recargar(oficina, buscar_lugares(*lugar), ahora)
        ejemplos.append(oficinas.presentar(oficina))
        print(datos["nombre"], len(oficina["puntos"]), "puntos")
    DESTINO.write_text(json.dumps(ejemplos, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
