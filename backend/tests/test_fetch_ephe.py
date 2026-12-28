"""Descarga de efemérides: los fallos pasajeros se reintentan y los definitivos no."""
import hashlib
import io
import urllib.error

import pytest

from scripts import fetch_ephe as fe

DATA = b"efemerides"


def _http(code: int) -> urllib.error.HTTPError:
    return urllib.error.HTTPError("https://example.test/x", code, "error", None, None)


@pytest.fixture
def net(monkeypatch):
    """Red simulada: cada llamada consume una respuesta; las esperas solo se anotan."""
    state = {"replies": [], "calls": 0, "waits": []}

    def urlopen(url, timeout):
        state["calls"] += 1
        reply = state["replies"].pop(0)
        if isinstance(reply, Exception):
            raise reply
        return io.BytesIO(reply)

    monkeypatch.setattr(fe.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(fe.time, "sleep", state["waits"].append)
    monkeypatch.setattr(
        fe, "FILES", {"a.se1": {"sha256": hashlib.sha256(DATA).hexdigest(), "bytes": len(DATA)}}
    )
    return state


def test_reintenta_fallos_pasajeros(net, tmp_path):
    net["replies"] = [_http(503), _http(429), TimeoutError("lento"), DATA]
    fe.fetch_ephe(str(tmp_path))
    assert (tmp_path / "a.se1").read_bytes() == DATA
    assert net["waits"] == [2, 4, 8]


def test_no_reintenta_un_404(net, tmp_path):
    net["replies"] = [_http(404)]
    with pytest.raises(urllib.error.HTTPError):
        fe.fetch_ephe(str(tmp_path))
    assert net["calls"] == 1 and net["waits"] == []


def test_se_rinde_tras_el_ultimo_intento(net, tmp_path):
    net["replies"] = [_http(503) for _ in range(fe.ATTEMPTS)]
    with pytest.raises(urllib.error.HTTPError):
        fe.fetch_ephe(str(tmp_path))
    assert net["calls"] == fe.ATTEMPTS
    assert not (tmp_path / "a.se1").exists()


def test_rechaza_contenido_alterado(net, tmp_path):
    net["replies"] = [b"alterado!!"]
    with pytest.raises(SystemExit):
        fe.fetch_ephe(str(tmp_path))
    assert net["calls"] == 1
