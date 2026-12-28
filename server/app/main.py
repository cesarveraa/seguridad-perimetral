import hmac
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Annotated
from urllib.parse import unquote
from uuid import uuid4

from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints

from motor import oficinas
from motor.reglas import REGLAS

from . import ajustes, base, servicios

Corto = Annotated[str, StringConstraints(max_length=200)]
Lineas = Annotated[list[Corto], Field(max_length=20)]
Foto = Annotated[str, StringConstraints(max_length=2_000_000, pattern=r"^data:image/(jpeg|png|webp);base64,")]


class Oficina(BaseModel):
    nombre: Corto
    direccion: Corto = ""
    departamento: Corto = ""
    ciudad: Corto = ""
    zona: Corto = ""
    aforo: int = Field(0, ge=0, le=100_000)
    instalaciones: Annotated[str, StringConstraints(max_length=1000)] = ""
    procesos: Lineas = []
    servicios: Lineas = []
    controles: Lineas = []


class CambiosOficina(Oficina):
    nombre: Corto = ""
    foto: Foto | None = None


class Ubicacion(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class Punto(Ubicacion):
    nombre: Corto
    categoria: Corto


class CambiosPunto(BaseModel):
    nombre: Corto
    categoria: Corto


def con_clave(authorization: Annotated[str, Header()] = ""):
    # La página la manda codificada: una cabecera HTTP no admite cualquier letra.
    recibida = unquote(authorization.removeprefix("Bearer "))
    if ajustes.CLAVE_ACCESO and not hmac.compare_digest(recibida.encode(), ajustes.CLAVE_ACCESO.encode()):
        raise HTTPException(401, "Falta la clave de acceso o no es correcta.")


def buscar(conexion, identificador):
    oficina = base.una(conexion, identificador)
    if not oficina:
        raise HTTPException(404, "Esa oficina no existe.")
    return oficina


def modificar(identificador, cambio):
    """Lee, cambia y guarda en una sola transacción, para que dos pedidos a la vez no se pisen."""
    with base.conexion() as conexion:
        oficina = cambio(buscar(conexion, identificador))
        base.guardar(conexion, oficina)
    return oficinas.presentar(oficina)


@asynccontextmanager
async def al_arrancar(_):
    base.preparar()
    yield


app = FastAPI(title="Seguridad perimetral", version="2.0.0", lifespan=al_arrancar)
api = APIRouter(prefix="/api", dependencies=[Depends(con_clave)])


@app.exception_handler(oficinas.DatoInvalido)
def dato_invalido(_: Request, error: oficinas.DatoInvalido):
    return JSONResponse({"detail": str(error)}, 422)


@app.exception_handler(servicios.SinRespuesta)
def sin_respuesta(_: Request, error: servicios.SinRespuesta):
    return JSONResponse({"detail": str(error)}, 502)


@app.get("/api/estado")
def estado():
    return {"con_clave": bool(ajustes.CLAVE_ACCESO), "con_ia": servicios.ia_disponible()}


@api.get("/reglas")
def reglas():
    return REGLAS


@api.get("/oficinas")
def listar():
    with base.conexion() as conexion:
        guardadas = base.todas(conexion)
    # La foto puede pesar más de 1 MB y la lista no la muestra.
    return [{**oficinas.presentar(oficina), "foto": None} for oficina in guardadas]


@api.post("/oficinas", status_code=201)
def crear(datos: Oficina):
    oficina = oficinas.crear(uuid4().hex[:12], datos.model_dump())
    with base.conexion() as conexion:
        base.guardar(conexion, oficina)
    return oficinas.presentar(oficina)


@api.get("/oficinas/{identificador}")
def ver(identificador: str):
    with base.conexion() as conexion:
        return oficinas.presentar(buscar(conexion, identificador))


@api.patch("/oficinas/{identificador}")
def cambiar(identificador: str, datos: CambiosOficina):
    cambios = datos.model_dump(exclude_unset=True)
    return modificar(identificador, lambda oficina: oficinas.cambiar(oficina, cambios))


@api.delete("/oficinas/{identificador}", status_code=204)
def eliminar(identificador: str):
    with base.conexion() as conexion:
        if not base.eliminar(conexion, identificador):
            raise HTTPException(404, "Esa oficina no existe.")


@api.put("/oficinas/{identificador}/ubicacion")
def ubicar(identificador: str, lugar: Ubicacion):
    return modificar(identificador, lambda oficina: oficinas.mover(oficina, lugar.lat, lugar.lng))


@api.post("/oficinas/{identificador}/lugares")
def cargar_lugares(identificador: str):
    with base.conexion() as conexion:
        oficina = buscar(conexion, identificador)
    if oficina["lat"] is None:
        raise oficinas.DatoInvalido("Primero hay que ubicar la oficina en el mapa.")
    lugar = (oficina["lat"], oficina["lng"])
    respuesta = servicios.buscar_lugares(*lugar)
    ahora = datetime.now(UTC).isoformat(timespec="seconds")

    def recargar(actual):
        if (actual["lat"], actual["lng"]) != lugar:
            raise HTTPException(409, "La oficina cambió de lugar durante la búsqueda. Cargue los lugares otra vez.")
        return oficinas.recargar(actual, respuesta, ahora)

    return modificar(identificador, recargar)


@api.post("/oficinas/{identificador}/puntos", status_code=201)
def agregar_punto(identificador: str, punto: Punto):
    return modificar(
        identificador, lambda oficina: oficinas.agregar_punto(oficina, f"manual/{uuid4().hex[:12]}", punto.model_dump())
    )


def _con_punto(oficina, punto_id):
    if all(punto["id"] != punto_id for punto in oficina["puntos"]):
        raise HTTPException(404, "Ese punto no existe.")
    return oficina


@api.patch("/oficinas/{identificador}/puntos/{punto_id:path}")
def cambiar_punto(identificador: str, punto_id: str, datos: CambiosPunto):
    return modificar(
        identificador,
        lambda oficina: oficinas.cambiar_punto(_con_punto(oficina, punto_id), punto_id, datos.model_dump()),
    )


@api.delete("/oficinas/{identificador}/puntos/{punto_id:path}")
def quitar_punto(identificador: str, punto_id: str):
    return modificar(identificador, lambda oficina: oficinas.quitar_punto(_con_punto(oficina, punto_id), punto_id))


@api.post("/oficinas/{identificador}/redaccion")
def redactar(identificador: str):
    if not servicios.ia_disponible():
        raise HTTPException(404, "La IA no está configurada.")
    oficina = ver(identificador)
    if not oficina["evaluacion"]:
        raise oficinas.DatoInvalido("Primero hay que cargar los lugares cercanos.")
    return {"texto": servicios.redactar(oficina)}


app.include_router(api)
if ajustes.PAGINA.is_dir():
    app.mount("/", StaticFiles(directory=ajustes.PAGINA, html=True))
