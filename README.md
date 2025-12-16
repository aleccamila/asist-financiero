# Asistente Financiero Inteligente — Manual Técnico

## 1. Descripción general

Este proyecto corresponde a un **prototipo de asistente financiero inteligente**, desarrollado con fines académicos y técnicos, que integra cálculo financiero estructurado con capacidades de razonamiento semántico mediante un **Modelo de Lenguaje de Gran Escala (LLM)**.

La solución se ejecuta completamente en **contenedores Docker**, utilizando una arquitectura modular que permite validar la viabilidad técnica de un asistente financiero basado en **FastAPI, LLM y RAG**, sin depender de servicios externos en la nube.

---

## 2. Arquitectura general

La arquitectura del sistema se organiza en los siguientes componentes:

```
[ Frontend ]
     |
     v
[ Backend / API ]
     |        \
     v         v
[ MariaDB ]  [ Ollama (LLM) ]
     |
     v
[ ChromaDB (embebido en API) ]
```

---

## 3. Descripción de contenedores

### 3.1 Frontend

**Rol**  
Provee la interfaz web del sistema, permitiendo al usuario ingresar información financiera, revisar resultados y realizar consultas al asistente.

**Tecnologías**
- React
- TypeScript
- TailwindCSS

**Ejecución**
- Se ejecuta exclusivamente como contenedor Docker
- Se comunica con el backend mediante HTTP sobre la red interna de Docker

---

### 3.2 Backend / API

**Rol**  
Constituye el núcleo funcional del sistema. Centraliza la lógica financiera, el razonamiento asistido por LLM y la gestión del contexto semántico.

**Tecnologías**
- Python 3.11
- FastAPI
- Pydantic
- SQLAlchemy
- ChromaDB (modo embebido y persistente)
- Cliente HTTP para Ollama

**Responsabilidades**
- Procesamiento y validación de datos financieros
- Ejecución de cálculos y proyecciones
- Orquestación de consultas al modelo de lenguaje
- Indexación y recuperación semántica de información financiera
- Persistencia de datos estructurados

**ChromaDB**
- Se ejecuta dentro del mismo contenedor del backend
- Utiliza almacenamiento persistente montado como volumen
- Gestiona embeddings y colecciones semánticas financieras

---

### 3.3 MariaDB

**Rol**  
Base de datos relacional utilizada para el almacenamiento de la información transaccional del sistema.

**Uso**
- Persistencia de usuarios
- Historial de consultas
- Datos financieros y resultados de análisis

---

### 3.4 Ollama (LLM)

**Rol**  
Ejecuta localmente el modelo de lenguaje que soporta el razonamiento del asistente financiero.

**Características**
- Modelo ejecutado en entorno local
- Acceso vía HTTP desde el backend
- Permite cambiar el modelo sin modificar la arquitectura

---

## 4. Requerimientos

### Requisitos mínimos

- Docker
- Docker Compose
- Git

### Recomendado

- 16 GB de memoria RAM
- CPU multinúcleo
- Espacio en disco suficiente para modelos LLM y embeddings

---

## 5. Ejecución del sistema

### Construcción de contenedores

Desde la raíz del proyecto:

```bash
docker compose build
```

### Levantar el sistema

```bash
docker compose up -d
```

Verificar estado:

```bash
docker compose ps
```

---

## 6. Inicialización del modelo de lenguaje

Una vez levantados los contenedores, se debe asegurar que el modelo LLM esté disponible en Ollama:

```bash
docker compose exec llm ollama pull gemma-2b-it
```

Verificación:

```bash
docker compose exec llm ollama list
```

---

## 7. Indexación semántica (ChromaDB)

El backend incluye un proceso de indexación de documentos financieros que permite poblar la base semántica utilizada por el asistente.

Ejecución manual del proceso de indexación:

```bash
docker compose exec api python app/index_docs.py
```

Este proceso:
- Lee documentos financieros fuente
- Genera embeddings
- Persiste la información vectorial para uso posterior

---

## 8. Gestión de contenedores

Detener el sistema:

```bash
docker compose down
```

Detener y eliminar datos persistentes (uso solo en desarrollo):

```bash
docker compose down -v
```

Acceso al contenedor backend:

```bash
docker compose exec api bash
```

---
