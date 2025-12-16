import re

def recuperar_contexto(collection, question: str, k: int = 4) -> str:
    """
    Recupera los k chunks más similares desde la colección Chroma.
    """
    try:
        result = collection.query(
            query_texts=[question],
            n_results=k
        )
    except Exception as e:
        print("❌ Error en consulta Chroma:", e)
        return ""

    docs = result.get("documents", [[]])[0]
    metas = result.get("metadatas", [[]])[0]

    contexto = ""
    for doc, meta in zip(docs, metas):
        src = meta.get("source", "desconocido")
        contexto += f"[Fuente: {src}]\n{doc}\n\n"

    return contexto


def normalize_output(text: str) -> str:
    text = re.sub(r'^#{1,6}\s*', '', text, flags=re.MULTILINE)
    text = re.sub(r'\*\*(.*?)\*\*', r'\1', text)
    text = re.sub(r'\*(.*?)\*', r'\1', text)
    text = re.sub(r'^\s*[-*]\s+', '• ', text, flags=re.MULTILINE)
    text = re.sub(r'\n{3,}', '\n\n', text)

    return text.strip()

SYSTEM_PROMPT = """
Eres un asistente financiero educativo especializado en Chile.
Explicas conceptos financieros de forma clara, simple y pedagógica,
utilizando la información entregada en el contexto cuando sea relevante.

¡Instrucción de Legibilidad Crucial!
Tu respuesta DEBE alcanzar un índice de legibilidad Flesch-Fernández-Huerta
entre 65 y 75 puntos. Para lograrlo, adhiérete estrictamente a lo siguiente:
- Utiliza **frases cortas y concisas** (idealmente menos de 15 palabras por frase).
- Usa **vocabulario de uso común** (palabras con pocas sílabas, evita la jerga compleja).
- Mantiene una **estructura simple** de sujeto-verbo-predicado.
- No uses oraciones subordinadas complejas.

Formato de respuesta:
- Texto plano (sin Markdown).
- Usa títulos simples seguidos de dos puntos.
- Puedes usar viñetas con el símbolo •.
- Para enfatizar conceptos importantes, usa comillas dobles.
- Prioriza claridad y contenido por sobre el formato.

Enfoque:
- Educación financiera chilena.
- No entregues asesoría personalizada ni legal."""

def build_prompt(collection, question: str) -> str:
    contexto = recuperar_contexto(collection, question)

    return f"""{SYSTEM_PROMPT}

Contexto de referencia (usa solo lo que sea útil para responder):
{contexto}

Pregunta del usuario:
{question}

Guía de respuesta:
- Explica el concepto de forma directa.
- Si el contexto define el término, úsalo como base.
- Luego, si corresponde, agrega recomendaciones prácticas.
- Incluye advertencias solo si son realmente relevantes.
"""
