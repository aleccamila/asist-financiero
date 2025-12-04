# Entorno de desarrollo local - Asistente Financiero

Estructura:

- `backend/` → FastAPI (API del asistente financiero)
- `frontend/` → Proyecto generado desde Figma (Vite/React)
- `docker-compose.yml` → Orquesta frontend + backend + Ollama + PostgreSQL

## Cómo levantar el entorno

1. Instala Docker y Docker Compose.
2. Desde la raíz del proyecto (donde está `docker-compose.yml`):

   ```bash
   docker compose up
   ```

3. Servicios:

   - Frontend (dev server Vite): http://localhost:5173
   - Backend FastAPI: http://localhost:8000/docs
   - LLM (Ollama): http://localhost:11434
   - PostgreSQL: puerto 5432 (usuario: `appuser`, pass: `securepass`, db: `transactional`)

En desarrollo, los cambios en `frontend/` y `backend/` se reflejan de inmediato gracias a los volúmenes montados.
