"""Lo que se puede hacer con una oficina. La guardan el servidor (SQLite) y la demostración (navegador)."""

from . import lugares
from .evaluacion import evaluar
from .reglas import CATEGORIAS, CONTROLES

DATOS = {
    "nombre": "", "direccion": "", "departamento": "", "ciudad": "", "zona": "", "aforo": 0,
    "instalaciones": "", "procesos": [], "servicios": [], "controles": [], "foto": None,
}


class DatoInvalido(ValueError):
    pass


def crear(identificador, datos):
    vacia = {"id": identificador, **DATOS, "lat": None, "lng": None, "revisada": None, "puntos": []}
    return cambiar(vacia, datos)


def cambiar(oficina, datos):
    nueva = {**oficina, **{clave: valor for clave, valor in datos.items() if clave in DATOS}}
    nueva["nombre"] = nueva["nombre"].strip()
    if not nueva["nombre"]:
        raise DatoInvalido("La oficina necesita un nombre.")
    if nueva["aforo"] < 0:
        raise DatoInvalido("El aforo no puede ser negativo.")
    if not set(nueva["controles"]) <= CONTROLES.keys():
        raise DatoInvalido("Hay un control que no está en la lista.")
    return nueva


def mover(oficina, lat, lng):
    """Al cambiar de lugar, lo que trajo el mapa ya no corresponde; lo agregado a mano se conserva."""
    if (oficina["lat"], oficina["lng"]) == (lat, lng):
        return oficina
    a_mano = [punto for punto in oficina["puntos"] if punto["origen"] == "manual"]
    return {**oficina, "lat": lat, "lng": lng, "revisada": None, "puntos": a_mano}


def recargar(oficina, respuesta, fecha):
    """Trae otra vez los lugares del mapa sin pisar lo que se agregó o corrigió a mano."""
    propios = [punto for punto in oficina["puntos"] if punto["origen"] != "osm"]
    conocidos = {punto["id"] for punto in propios}
    nuevos = [p for p in lugares.leer(respuesta, oficina["lat"], oficina["lng"]) if p["id"] not in conocidos]
    return {**oficina, "revisada": fecha, "puntos": nuevos + propios}


def _punto(identificador, datos, origen):
    if not datos["nombre"].strip():
        raise DatoInvalido("El punto necesita un nombre.")
    if datos["categoria"] not in CATEGORIAS:
        raise DatoInvalido("Esa clase de punto no existe.")
    return {
        "id": identificador, "tipo": CATEGORIAS[datos["categoria"]]["tipo"], "categoria": datos["categoria"],
        "nombre": datos["nombre"].strip(), "lat": datos["lat"], "lng": datos["lng"], "origen": origen,
    }


def agregar_punto(oficina, identificador, datos):
    if oficina["lat"] is None:
        raise DatoInvalido("Primero hay que ubicar la oficina en el mapa.")
    return {**oficina, "puntos": [*oficina["puntos"], _punto(identificador, datos, "manual")]}


def cambiar_punto(oficina, identificador, datos):
    puntos = []
    for punto in oficina["puntos"]:
        if punto["id"] == identificador:
            origen = "manual" if punto["origen"] == "manual" else "corregido"
            punto = _punto(identificador, {**punto, **datos}, origen)
        puntos.append(punto)
    return {**oficina, "puntos": puntos}


def quitar_punto(oficina, identificador):
    return {**oficina, "puntos": [punto for punto in oficina["puntos"] if punto["id"] != identificador]}


def presentar(oficina):
    """La oficina con su evaluación, o sin ella mientras no se hayan cargado los lugares."""
    return {**oficina, "evaluacion": evaluar(oficina) if oficina["revisada"] else None}
