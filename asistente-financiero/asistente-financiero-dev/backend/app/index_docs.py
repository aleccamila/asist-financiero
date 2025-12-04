"""
index_docs.py

Script para indexar documentos (PDF) en ChromaDB y dejarlos listos
para ser usados por el asistente financiero como contexto (RAG).

- Lee todos los PDFs en ./docs_fuente
- Extrae el texto
- Lo trocea en chunks solapados
- Los guarda en una colección persistente de Chroma

Se ejecuta desde la carpeta backend con:
    python -m app.index_docs
"""

import os
import uuid

import chromadb
from pypdf import PdfReader

from chromadb.utils import embedding_functions

BASE_DIR = os.path.dirname(__file__)
CHROMA_PATH = os.path.join(BASE_DIR, "chroma_db")
COLLECTION_NAME = "finanzas_cl"

embedder = embedding_functions.DefaultEmbeddingFunction()

client = chromadb.PersistentClient(path=CHROMA_PATH)
collection = client.get_or_create_collection(
    name=COLLECTION_NAME,
    metadata={"hnsw:space": "cosine"},
    embedding_function=embedder,
)

def load_pdf_text(path: str) -> str:
    """Extrae todo el texto de un PDF usando pypdf."""
    reader = PdfReader(path)
    text_parts = []
    for page in reader.pages:
        page_text = page.extract_text() or ""
        text_parts.append(page_text)
    return "\n".join(text_parts)


def split_text(text: str, chunk_size: int = 800, overlap: int = 200):
    """
    Divide el texto en chunks solapados.
    chunk_size: tamaño de cada fragmento
    overlap: cantidad de texto que se repite entre chunks
    """
    chunks = []
    start = 0
    text_length = len(text)

    while start < text_length:
        end = start + chunk_size
        chunk = text[start:end]
        chunks.append(chunk)
        start = max(end - overlap, 0)

        if start >= text_length:
            break

    return chunks


def main():
    # Crear cliente persistente de Chroma (API nueva)
    client = chromadb.PersistentClient(path=CHROMA_PATH)

    # Crear u obtener la colección
    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},  # métrica de similitud recomendada
    )

    docs_dir = os.path.join(os.path.dirname(__file__), "docs_fuente")

    if not os.path.isdir(docs_dir):
        raise FileNotFoundError(
            f"No se encontró la carpeta docs_fuente en: {docs_dir}\n"
            "Crea esa carpeta y coloca ahí tus PDFs (CMF, SP, bancos, etc.)."
        )

    for filename in os.listdir(docs_dir):
        if not filename.lower().endswith(".pdf"):
            continue

        path = os.path.join(docs_dir, filename)
        print(f"Indexando {path}...")

        text = load_pdf_text(path)
        if not text.strip():
            print(f"  ⚠ El archivo {filename} no tiene texto extraíble. Saltando.")
            continue

        chunks = split_text(text)

        ids = []
        metadatas = []
        documents = []

        for i, chunk in enumerate(chunks):
            chunk_id = str(uuid.uuid4())
            ids.append(chunk_id)
            metadatas.append({"source": filename, "chunk": i})
            documents.append(chunk)

        if ids:
            collection.add(ids=ids, metadatas=metadatas, documents=documents)
            print(f"  ✓ Se agregaron {len(ids)} chunks.")
        else:
            print(f"  ⚠ No se generaron chunks para {filename}.")

    print("Indexación completa.")


if __name__ == "__main__":
    main()
