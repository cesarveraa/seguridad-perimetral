import json
import sqlite3
from contextlib import contextmanager

from . import ajustes

ESQUEMA = """
CREATE TABLE IF NOT EXISTS oficina (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    direccion TEXT NOT NULL,
    departamento TEXT NOT NULL,
    ciudad TEXT NOT NULL,
    zona TEXT NOT NULL,
    aforo INTEGER NOT NULL CHECK (aforo >= 0),
    instalaciones TEXT NOT NULL,
    procesos TEXT NOT NULL,
    servicios TEXT NOT NULL,
    controles TEXT NOT NULL,
    foto TEXT,
    lat REAL,
    lng REAL,
    revisada TEXT
);
CREATE TABLE IF NOT EXISTS punto (
    oficina_id TEXT NOT NULL REFERENCES oficina (id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    orden INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    categoria TEXT NOT NULL,
    nombre TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    origen TEXT NOT NULL CHECK (origen IN ('osm', 'corregido', 'manual')),
    PRIMARY KEY (oficina_id, id)
);
"""

COLUMNAS = (
    "id", "nombre", "direccion", "departamento", "ciudad", "zona", "aforo", "instalaciones",
    "procesos", "servicios", "controles", "foto", "lat", "lng", "revisada",
)
LISTAS = ("procesos", "servicios", "controles")
COLUMNAS_PUNTO = ("id", "tipo", "categoria", "nombre", "lat", "lng", "origen")


@contextmanager
def conexion():
    """Una transacción: se confirma al salir y se deshace si algo falla."""
    base = sqlite3.connect(ajustes.BASE_DE_DATOS, isolation_level=None)
    base.row_factory = sqlite3.Row
    base.execute("PRAGMA foreign_keys = ON")
    base.execute("BEGIN IMMEDIATE")
    try:
        yield base
        base.execute("COMMIT")
    except BaseException:
        base.execute("ROLLBACK")
        raise
    finally:
        base.close()


def preparar():
    ajustes.BASE_DE_DATOS.parent.mkdir(parents=True, exist_ok=True)
    base = sqlite3.connect(ajustes.BASE_DE_DATOS)
    base.executescript(ESQUEMA)
    base.close()


def _armar(fila, puntos):
    oficina = dict(fila)
    for lista in LISTAS:
        oficina[lista] = json.loads(oficina[lista])
    return {**oficina, "puntos": puntos}


def todas(base):
    puntos = {}
    for fila in base.execute(f"SELECT oficina_id, {', '.join(COLUMNAS_PUNTO)} FROM punto ORDER BY orden"):
        punto = dict(fila)
        puntos.setdefault(punto.pop("oficina_id"), []).append(punto)
    return [_armar(fila, puntos.get(fila["id"], [])) for fila in base.execute("SELECT * FROM oficina ORDER BY rowid")]


def una(base, identificador):
    fila = base.execute("SELECT * FROM oficina WHERE id = ?", [identificador]).fetchone()
    if not fila:
        return None
    puntos = base.execute(
        f"SELECT {', '.join(COLUMNAS_PUNTO)} FROM punto WHERE oficina_id = ? ORDER BY orden", [identificador]
    )
    return _armar(fila, [dict(punto) for punto in puntos])


def guardar(base, oficina):
    valores = [
        json.dumps(oficina[columna], ensure_ascii=False) if columna in LISTAS else oficina[columna]
        for columna in COLUMNAS
    ]
    base.execute(
        f"INSERT INTO oficina ({', '.join(COLUMNAS)}) VALUES ({', '.join('?' * len(COLUMNAS))}) "
        f"ON CONFLICT (id) DO UPDATE SET {', '.join(f'{c} = excluded.{c}' for c in COLUMNAS[1:])}",
        valores,
    )
    base.execute("DELETE FROM punto WHERE oficina_id = ?", [oficina["id"]])
    base.executemany(
        f"INSERT INTO punto (oficina_id, orden, {', '.join(COLUMNAS_PUNTO)}) "
        f"VALUES (?, ?, {', '.join('?' * len(COLUMNAS_PUNTO))})",
        [
            [oficina["id"], orden, *(punto[columna] for columna in COLUMNAS_PUNTO)]
            for orden, punto in enumerate(oficina["puntos"])
        ],
    )


def eliminar(base, identificador):
    return base.execute("DELETE FROM oficina WHERE id = ?", [identificador]).rowcount > 0
