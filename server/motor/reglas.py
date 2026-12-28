import json
from pathlib import Path

REGLAS = json.loads(Path(__file__).with_name("reglas.json").read_text(encoding="utf-8"))

RADIO = REGLAS["radio"]
TIPOS = {tipo["codigo"]: tipo for tipo in REGLAS["tipos"]}
CATEGORIAS = {categoria["codigo"]: categoria for categoria in REGLAS["categorias"]}
CONTROLES = {control["codigo"]: control for control in REGLAS["controles"]}
