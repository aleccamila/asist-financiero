import pytest

from app import prompt_llm


def test_recuperar_contexto_happy_path_includes_sources():
    class Col:
        def query(self, query_texts, n_results):
            assert query_texts == ["hola"]
            assert n_results == 2
            return {
                "documents": [["A", "B"]],
                "metadatas": [[{"source": "s1"}, {"source": "s2"}]],
            }

    out = prompt_llm.recuperar_contexto(Col(), "hola", k=2)
    assert "[Fuente: s1]" in out
    assert "A" in out
    assert "[Fuente: s2]" in out
    assert "B" in out


def test_recuperar_contexto_missing_metadata_defaults_to_desconocido():
    class Col:
        def query(self, query_texts, n_results):
            return {
                "documents": [["A"]],
                "metadatas": [[{}]],
            }

    out = prompt_llm.recuperar_contexto(Col(), "x", k=1)
    assert "[Fuente: desconocido]" in out


def test_recuperar_contexto_handles_exception_returns_empty(capsys):
    class Col:
        def query(self, *args, **kwargs):
            raise RuntimeError("boom")

    out = prompt_llm.recuperar_contexto(Col(), "x")
    assert out == ""
    captured = capsys.readouterr().out
    assert "Error en consulta Chroma" in captured


def test_normalize_output_strips_markdown_and_formats_bullets():
    raw = """# Titulo\n\n**negrita** y *cursiva*\n\n- item1\n* item2\n\n\n\nfin"""
    norm = prompt_llm.normalize_output(raw)
    assert "#" not in norm
    assert "**" not in norm
    assert "*" not in norm  # asterisks removed as markdown
    assert "• item1" in norm
    assert "• item2" in norm
    assert "\n\n\n" not in norm


def test_build_prompt_currently_raises_typeerror_due_to_bug():
    # build_prompt calls recuperar_contexto(question) without providing collection.
    # We assert current behavior so tests match the real code in the zip.
    with pytest.raises(TypeError):
        prompt_llm.build_prompt("hola")
