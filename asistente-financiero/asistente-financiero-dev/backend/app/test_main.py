import pytest
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
import httpx
import os
import json
import sys 
import logging 

print("-------------------------------------------------------")
print(f"✅ DEBUG CWD: Directorio de Trabajo Actual: {os.getcwd()}")
print(f"✅ DEBUG PATH: Rutas de búsqueda de módulos: {sys.path}")
print("-------------------------------------------------------")

from app.main import (
    app, 
    recuperar_contexto, 
    build_prompt, 
    generar_escenario_base, 
    generar_escenario_optimista, 
    generar_escenario_pesimista, 
    Prompt, 
    AnalisisRequest,
    SYSTEM_PROMPT
)
client = TestClient(app)


# =========================================================
# FIXTURES (MOCKS)
# =========================================================

@pytest.fixture
def mock_analisis_payload():
    return AnalisisRequest(
        financialKnowledge="Intermedio",
        rut="12345678-9",
        name="Tester",
        age="30",
        occupation="Ingeniero",
        monthlyIncome=1500.0,
        additionalIncome=500.0,
        housing=500.0,
        utilities=100.0,
        food=300.0,
        transportation=50.0,
        insurance=50.0,
        otherExpenses=100.0,
        hasDebts=True,
        debtTotalAmount=10000.0,
        debtMonthlyPayment=200.0,
        monthlySavingsGoal=300.0,
        projectionType="Default"
    )

@pytest.fixture(autouse=True)
def mock_chroma_setup():
    with (
        patch('app.main.chromadb.PersistentClient'),
        patch('app.main.embedding_functions.DefaultEmbeddingFunction'),
        patch('app.main.chroma_client'),
        patch('app.main.collection') as mock_collection,
    ):
        mock_collection.count.return_value = 10 
        yield mock_collection, None

@pytest.fixture
def mock_chroma_query(mock_chroma_setup):
    mock_collection, _ = mock_chroma_setup
    mock_collection.query.return_value = {
        "documents": [["Doc 1: El ahorro.", "Doc 2: Invierte."]],
        "metadatas": [[{"source": "Articulo A"}, {"source": "Articulo B"}]],
        "ids": [["id1", "id2"]]
    }
    return mock_collection.query

@pytest.fixture
def mock_chroma_query_empty(mock_chroma_setup):
    mock_collection, _ = mock_chroma_setup
    mock_collection.query.return_value = {
        "documents": [[]],
        "metadatas": [[]],
        "ids": [[]]
    }
    return mock_collection.query

@pytest.fixture
def mock_ollama_response():
    mock_response = MagicMock(spec=httpx.Response)
    mock_response.status_code = 200
    mock_response.json.return_value = {"response": "Este es el análisis del LLM."}
    return mock_response

# =========================================================
# TESTS DE FUNCIONES INTERNAS
# =========================================================

def test_recuperar_contexto_exitoso(mock_chroma_query):
    contexto = recuperar_contexto("Pregunta de prueba", k=2)
    mock_chroma_query.assert_called_once()
    assert "[Fuente: Articulo A]\nDoc 1: El ahorro.\n\n" in contexto

def test_recuperar_contexto_vacio(mock_chroma_query_empty):
    contexto = recuperar_contexto("Pregunta de prueba sin resultados", k=2)
    assert contexto == ""

@patch('app.main.collection')
def test_recuperar_contexto_manejo_excepcion(mock_collection):
    mock_collection.query.side_effect = Exception("Error Chroma")
    contexto = recuperar_contexto("Pregunta de prueba con error", k=2)
    assert contexto == ""

@patch('app.main.recuperar_contexto')
def test_build_prompt(mock_recuperar_contexto):
    mock_recuperar_contexto.return_value = "[Fuente: Test]\nContexto de prueba.\n\n"
    question = "¿Cómo ahorro?"
    prompt = build_prompt(question)
    mock_recuperar_contexto.assert_called_once_with(question)
    assert SYSTEM_PROMPT in prompt
    assert question in prompt

def test_generar_escenario_base_con_deuda(mock_analisis_payload):
    puntos = generar_escenario_base(mock_analisis_payload)
    assert len(puntos) == 37
    assert puntos[1]["ahorro"] == 1400.0 # 2000 - 1300
    assert puntos[1]["deuda"] == 9600.0
    assert puntos[36]["deuda"] == 2600.0

def test_generar_escenario_base_sin_deuda(mock_analisis_payload):
    mock_analisis_payload.hasDebts = False
    mock_analisis_payload.debtMonthlyPayment = 0.0
    puntos = generar_escenario_base(mock_analisis_payload)
    assert puntos[1]["ahorro"] == 1800.0 # 2000 - 1100
    assert puntos[1]["deuda"] == 0.0

def test_generar_escenario_optimista_con_deuda(mock_analisis_payload):
    puntos = generar_escenario_optimista(mock_analisis_payload)
    assert puntos[1]["ahorro"] == 1890.0 # 2200 - 1255
    assert puntos[1]["deuda"] == 9540.0 # 10000 - 230
    assert puntos[36]["deuda"] == 1490.0

def test_generar_escenario_pesimista_ahorro_negativo(mock_analisis_payload):
    mock_analisis_payload.housing = 2500.0
    puntos = generar_escenario_pesimista(mock_analisis_payload)
    assert puntos[1]["ahorro"] == 0.0

# =========================================================
# TESTS DE ENDPOINTS
# =========================================================

def test_root_healthcheck():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

def test_debug_rag(mock_chroma_query):
    response = client.get("/debug/rag?question=debug test")
    assert response.status_code == 200
    mock_chroma_query.assert_called_once()
    assert "Doc 1: El ahorro." in response.json()["contexto_usado"]

@patch('app.main.chroma_client')
def test_debug_rag_info_exitoso(mock_chroma_client, mock_chroma_setup):
    mock_collection_obj = MagicMock()
    mock_collection_obj.name = "finanzas_cl"
    mock_chroma_client.list_collections.return_value = [mock_collection_obj]
    response = client.get("/debug/rag/info")
    assert response.status_code == 200
    assert response.json()["total_documentos_en_collection"] == 10

@pytest.mark.asyncio
@patch('app.main.httpx.AsyncClient')
@patch('app.main.build_prompt')
async def test_analisis_llm_exitoso(mock_build_prompt, mock_async_client, mock_ollama_response):
    mock_build_prompt.return_value = "Prompt construido"
    mock_async_client.return_value.__aenter__.return_value.post.return_value = mock_ollama_response
    response = client.post("/analisis/llm", json={"question": "¿Qué hago?"})
    assert response.status_code == 200
    assert response.json()["answer"] == "Este es el análisis del LLM."

@pytest.mark.asyncio
@patch('app.main.httpx.AsyncClient')
@patch('app.main.build_prompt')
async def test_analisis_llm_error_ollama(mock_build_prompt, mock_async_client):
    mock_async_client.return_value.__aenter__.side_effect = httpx.ConnectError("Error simulado")
    response = client.post("/analisis/llm", json={"question": "¿Qué hago?"})
    assert response.status_code == 200
    assert "Error llamando a Ollama" in response.json()["error"]

@patch('app.main.generar_escenario_pesimista')
@patch('app.main.generar_escenario_optimista')
@patch('app.main.generar_escenario_base')
def test_analisis_diagnostico_cumple_meta(mock_base, mock_optimista, mock_pesimista, mock_analisis_payload):
    mock_analisis_payload.monthlySavingsGoal = 300.0 
    mock_base.return_value = mock_optimista.return_value = mock_pesimista.return_value = []
    response = client.post("/analisis/diagnostico", json=mock_analisis_payload.model_dump())
    assert response.status_code == 200
    assert response.json()["totals"]["baseSavings"] == 700.0
    assert response.json()["savingsGoalEvaluation"]["status"] == "cumple"

@patch('app.main.generar_escenario_pesimista')
@patch('app.main.generar_escenario_optimista')
@patch('app.main.generar_escenario_base')
def test_analisis_diagnostico_no_cumple_meta(mock_base, mock_optimista, mock_pesimista, mock_analisis_payload):
    mock_analisis_payload.monthlySavingsGoal = 1000.0 
    mock_base.return_value = mock_optimista.return_value = mock_pesimista.return_value = []
    response = client.post("/analisis/diagnostico", json=mock_analisis_payload.model_dump())
    assert response.json()["savingsGoalEvaluation"]["status"] == "no_cumple"

@patch('app.main.generar_escenario_pesimista')
@patch('app.main.generar_escenario_optimista')
@patch('app.main.generar_escenario_base')
def test_analisis_diagnostico_sin_meta(mock_base, mock_optimista, mock_pesimista, mock_analisis_payload):
    mock_analisis_payload.monthlySavingsGoal = 0.0 
    mock_base.return_value = mock_optimista.return_value = mock_pesimista.return_value = []
    response = client.post("/analisis/diagnostico", json=mock_analisis_payload.model_dump())
    assert response.json()["savingsGoalEvaluation"]["status"] == "sin_meta"