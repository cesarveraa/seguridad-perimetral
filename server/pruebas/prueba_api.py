import httpx
import pytest
from fastapi.testclient import TestClient

from app import ajustes, servicios
from app.main import app

LUGARES = {"elements": [
    {"type": "node", "id": 1, "lat": -16.5002, "lon": -68.13, "tags": {"amenity": "bank", "name": "Banco"}},
    {"type": "node", "id": 2, "lat": -16.5005, "lon": -68.13, "tags": {"amenity": "police", "name": "Módulo policial"}},
]}


@pytest.fixture
def cliente(tmp_path, monkeypatch):
    monkeypatch.setattr(ajustes, "BASE_DE_DATOS", tmp_path / "prueba.db")
    monkeypatch.setattr(ajustes, "CLAVE_ACCESO", "")
    monkeypatch.setattr(ajustes, "IA_URL", "")
    monkeypatch.setattr(servicios, "buscar_lugares", lambda lat, lng: LUGARES)
    with TestClient(app) as cliente:
        yield cliente


@pytest.fixture
def ruta(cliente):
    creada = cliente.post("/api/oficinas", json={"nombre": "Central", "aforo": 80, "procesos": ["Atención"]})
    assert creada.status_code == 201
    return f"/api/oficinas/{creada.json()['id']}"


def ubicar(cliente, ruta, lat=-16.5, lng=-68.13):
    return cliente.put(f"{ruta}/ubicacion", json={"lat": lat, "lng": lng})


def prueba_recorrido_completo(cliente, ruta):
    assert cliente.get(ruta).json()["evaluacion"] is None
    assert cliente.post(f"{ruta}/lugares").status_code == 422
    assert ubicar(cliente, ruta).status_code == 200
    evaluada = cliente.post(f"{ruta}/lugares").json()
    assert [p["nombre"] for p in evaluada["puntos"]] == ["Banco", "Módulo policial"]
    antes = evaluada["evaluacion"]["residual"]["puntaje"]

    cambiada = cliente.patch(ruta, json={"controles": ["cctv", "evacuacion"]}).json()
    assert cambiada["evaluacion"]["residual"]["puntaje"] < antes
    assert (cambiada["nombre"], cambiada["procesos"]) == ("Central", ["Atención"])

    cliente.patch(f"{ruta}/puntos/node/1", json={"nombre": "Cooperativa", "categoria": "neutro"})
    cliente.post(f"{ruta}/puntos", json={"nombre": "Lote", "categoria": "abandono", "lat": -16.5001, "lng": -68.13})
    cliente.delete(f"{ruta}/puntos/node/2")
    guardada = cliente.get(ruta).json()
    assert [(p["nombre"], p["tipo"], p["origen"]) for p in guardada["puntos"]] == [
        ("Cooperativa", "PN", "corregido"), ("Lote", "PR", "manual"),
    ]
    assert cliente.get("/api/oficinas").json() == [guardada]

    assert cliente.delete(ruta).status_code == 204
    assert cliente.get(ruta).status_code == 404
    assert cliente.get("/api/oficinas").json() == []


@pytest.mark.parametrize("cambios", [
    {"nombre": "  "}, {"aforo": -1}, {"controles": ["inventado"]}, {"foto": "https://otro.sitio/foto.jpg"},
])
def prueba_rechaza_datos_invalidos_sin_guardar(cliente, ruta, cambios):
    antes = cliente.get(ruta).json()
    assert cliente.patch(ruta, json=cambios).status_code == 422
    assert cliente.get(ruta).json() == antes


def prueba_rechaza_puntos_invalidos(cliente, ruta):
    punto = {"nombre": "Bar", "categoria": "alcohol", "lat": -16.5, "lng": -68.13}
    assert cliente.post(f"{ruta}/puntos", json=punto).status_code == 422
    ubicar(cliente, ruta)
    assert cliente.post(f"{ruta}/puntos", json={**punto, "categoria": "nada"}).status_code == 422
    assert cliente.post(f"{ruta}/puntos", json={**punto, "lat": 95}).status_code == 422
    assert cliente.patch(f"{ruta}/puntos/node/9", json={"nombre": "x", "categoria": "alcohol"}).status_code == 404
    assert cliente.post(f"{ruta}/puntos", json=punto).status_code == 201


def prueba_la_foto_se_guarda_y_no_viaja_en_la_lista(cliente, ruta):
    foto = "data:image/jpeg;base64,AAAA"
    assert cliente.patch(ruta, json={"foto": foto}).json()["foto"] == foto
    assert cliente.get("/api/oficinas").json()[0]["foto"] is None
    assert cliente.patch(ruta, json={"foto": None}).json()["foto"] is None


def prueba_si_se_mueve_durante_la_busqueda_no_mezcla_lugares(cliente, ruta, monkeypatch):
    ubicar(cliente, ruta)

    def buscar_y_mover(lat, lng):
        ubicar(cliente, ruta, lat=-17.0)
        return LUGARES

    monkeypatch.setattr(servicios, "buscar_lugares", buscar_y_mover)
    assert cliente.post(f"{ruta}/lugares").status_code == 409
    assert cliente.get(ruta).json()["puntos"] == []


def prueba_con_clave_no_entra_cualquiera(cliente, ruta, monkeypatch):
    monkeypatch.setattr(ajustes, "CLAVE_ACCESO", "contraseña")
    assert cliente.get("/api/estado").json()["con_clave"] is True
    for pedido in (cliente.get(ruta), cliente.get("/api/reglas"), cliente.delete(ruta)):
        assert pedido.status_code == 401
    assert cliente.get(ruta, headers={"Authorization": "Bearer otra"}).status_code == 401
    assert cliente.get(ruta, headers={"Authorization": "Bearer contrase%C3%B1a"}).status_code == 200


def prueba_si_openstreetmap_falla_prueba_el_segundo(monkeypatch):
    pedidos = []

    def responder(pedido):
        pedidos.append(pedido.url.host)
        if pedido.url.host == "uno":
            return httpx.Response(504)
        return httpx.Response(200, json={"remark": "runtime error"} if pedido.url.host == "dos" else LUGARES)

    original = httpx.Client
    monkeypatch.setattr(httpx, "Client", lambda **k: original(transport=httpx.MockTransport(responder), **k))
    monkeypatch.setattr(ajustes, "OVERPASS", ["http://uno", "http://dos", "http://tres"])
    assert servicios.buscar_lugares(-16.5, -68.13) == LUGARES
    assert pedidos == ["uno", "dos", "tres"]
    monkeypatch.setattr(ajustes, "OVERPASS", ["http://uno"])
    with pytest.raises(servicios.SinRespuesta):
        servicios.buscar_lugares(-16.5, -68.13)


def prueba_la_ia_es_opcional_y_recibe_la_foto(cliente, ruta, monkeypatch):
    ubicar(cliente, ruta)
    cliente.post(f"{ruta}/lugares")
    assert cliente.post(f"{ruta}/redaccion").status_code == 404

    enviados = []

    def publicar(url, **opciones):
        enviados.append(opciones["json"]["messages"][0]["content"])
        texto = {"choices": [{"message": {"content": " Texto. "}}]}
        return httpx.Response(200, json=texto, request=httpx.Request("POST", url))

    monkeypatch.setattr(ajustes, "IA_URL", "http://ia/v1")
    monkeypatch.setattr(ajustes, "IA_MODELO", "modelo")
    monkeypatch.setattr(httpx, "post", publicar)
    assert cliente.post(f"{ruta}/redaccion").json() == {"texto": "Texto."}
    assert "Banco a 22 m" in enviados[0]
    cliente.patch(ruta, json={"foto": "data:image/png;base64,AAAA"})
    cliente.post(f"{ruta}/redaccion")
    assert enviados[1][1]["image_url"]["url"].startswith("data:image/png")
