"""Copia los anexos de la Ronda 3 a su lugar y comprueba su integridad.

  python docs/ronda3/anexos/instalar.py          copia y comprueba
  python docs/ronda3/anexos/instalar.py --check  solo comprueba (no debe haber cambios)
"""
import hashlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
FILES = {
    "docs/ronda3/anexos/test_ronda3_aceptacion.py": (
        "backend/tests/test_ronda3_aceptacion.py",
        "169be545eb8fc54f7411b7232923bce75b55832207eec16fbef8dc032a796d2a",
    ),
    "docs/consejo/casos-libros.json": (
        "backend/tests/data/casos-libros.json",
        "ee9174dcea1b4c822c1f0fb39f88941ee99910811287d1f540f976bc6b5ece34",
    ),
    "docs/consejo/tablas-bazi.json": (
        "backend/data/bazi.json",
        "e8d66a2b8aa17f6b3891b816adb42eae6300e1f0d84dfe595448a2e1b21beb04",
    ),
    "docs/ronda3/anexos/ronda3.aceptacion.test.ts": (
        "frontend/lib/ronda3.aceptacion.test.ts",
        "5916e6b31ddd95e9e45ad7fac86d19891161ce60a30806fe87a0b27c8b8ab256",
    ),
    "docs/ronda3/anexos/council-corpus.json": (
        "frontend/lib/council-corpus.json",
        "bcdda71b1d7bf1713b236426012297f417f4ccd0c632adadc58a818a5f9aebcd",
    ),
}


def content(path: Path) -> bytes:
    return path.read_bytes().replace(b"\r\n", b"\n")


bad = 0
for source, (target, sha) in FILES.items():
    if hashlib.sha256(content(ROOT / source)).hexdigest() != sha:
        raise SystemExit(f"ALTERADO  {source}")
    out = ROOT / target
    if "--check" not in sys.argv:
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(content(ROOT / source))
    same = out.is_file() and hashlib.sha256(content(out)).hexdigest() == sha
    bad += not same
    print("ok       " if same else "DISTINTO ", target)
sys.exit(1 if bad else 0)
