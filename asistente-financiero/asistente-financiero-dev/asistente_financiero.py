#!/usr/bin/env python3
"""
runner.py - Task runner para Docker Compose (stdlib only)

Ejemplos:
  python runner.py up
  python runner.py rebuild
  python runner.py logs api
  python runner.py index
"""

from __future__ import annotations

import argparse
import os
import shlex
import subprocess
import sys
from pathlib import Path


def die(msg: str, code: int = 1) -> None:
    print(f"Error: {msg}", file=sys.stderr)
    raise SystemExit(code)


def which_compose() -> list[str]:
    """
    Devuelve el comando base para compose como lista:
    - ["docker", "compose"] preferido
    - ["docker-compose"] fallback
    """
    # docker compose
    try:
        r = subprocess.run(
            ["docker", "compose", "version"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        if r.returncode == 0:
            return ["docker", "compose"]
    except FileNotFoundError:
        pass

    # docker-compose
    try:
        r = subprocess.run(
            ["docker-compose", "version"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        if r.returncode == 0:
            return ["docker-compose"]
    except FileNotFoundError:
        pass

    die('No se encontró "docker compose" ni "docker-compose" en PATH.')
    return []


def run(cmd: list[str], cwd: Path) -> int:
    # imprime comando para debug básico
    print("> " + " ".join(shlex.quote(c) for c in cmd))
    p = subprocess.run(cmd, cwd=str(cwd))
    return p.returncode


def compose_cmd(base: list[str], compose_file: str, extra_args: str) -> list[str]:
    args = base[:]
    if compose_file:
        args += ["-f", compose_file]
    if extra_args.strip():
        args += shlex.split(extra_args)
    return args


def main() -> int:
    parser = argparse.ArgumentParser(
        prog="runner.py",
        description="Task runner para tu app con Docker Compose (stdlib only).",
        formatter_class=argparse.RawTextHelpFormatter,
    )

    parser.add_argument(
        "--project-dir",
        default=os.environ.get("PROJECT_DIR", "."),
        help='Directorio del proyecto (default: "." o env PROJECT_DIR).',
    )
    parser.add_argument(
        "--compose-file",
        default=os.environ.get("COMPOSE_FILE", "docker-compose.yml"),
        help='Archivo compose (default: docker-compose.yml o env COMPOSE_FILE).',
    )
    parser.add_argument(
        "--compose-args",
        default=os.environ.get("COMPOSE_ARGS", ""),
        help='Args extra para compose (ej: "--profile dev") (o env COMPOSE_ARGS).',
    )
    parser.add_argument(
        "--api-service",
        default=os.environ.get("SERVICE_API", "api"),
        help='Servicio donde corre el indexador (default: api o env SERVICE_API).',
    )
    parser.add_argument(
        "--index-cmd",
        default=os.environ.get("INDEX_CMD", "python app/index_docs.py"),
        help='Comando de indexación dentro del contenedor (default: "python app/index_docs.py" o env INDEX_CMD).',
    )

    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("up", help="Levanta contenedores (detached).").add_argument(
        "extra", nargs=argparse.REMAINDER, help="Args extra para 'up' (opcional)."
    )
    sub.add_parser("down", help="Baja y elimina contenedores/redes.").add_argument(
        "extra", nargs=argparse.REMAINDER, help="Args extra para 'down' (opcional)."
    )
    sub.add_parser("restart", help="Restart (down + up).")
    sub.add_parser("build", help="Rearma imágenes.").add_argument(
        "extra", nargs=argparse.REMAINDER, help="Args extra para 'build' (opcional)."
    )
    sub.add_parser("rebuild", help="Build + up.").add_argument(
        "extra", nargs=argparse.REMAINDER, help="Args extra para 'build' (opcional)."
    )
    sub.add_parser("pull", help="Descarga imágenes.").add_argument(
        "extra", nargs=argparse.REMAINDER, help="Args extra para 'pull' (opcional)."
    )
    sub.add_parser("ps", help="Estado de contenedores.").add_argument(
        "extra", nargs=argparse.REMAINDER, help="Args extra para 'ps' (opcional)."
    )

    logs_p = sub.add_parser("logs", help="Logs (opcional servicio).")
    logs_p.add_argument("service", nargs="?", default=None, help="Servicio (opcional).")

    sub.add_parser("index", help="Ejecuta el indexador dentro del contenedor API.")

    args = parser.parse_args()

    project_dir = Path(args.project_dir).resolve()
    if not project_dir.exists():
        die(f"PROJECT_DIR no existe: {project_dir}")

    compose_file = args.compose_file
    base = which_compose()
    cbase = compose_cmd(base, compose_file, args.compose_args)

    def c(*more: str) -> list[str]:
        return cbase + list(more)

    cmd = args.command

    if cmd == "up":
        extra = args.extra
        # Si el usuario pone "--" al final, argparse lo deja. Lo limpiamos.
        extra = [x for x in extra if x != "--"]
        return run(c("up", "-d", *extra), cwd=project_dir)

    if cmd == "down":
        extra = [x for x in args.extra if x != "--"]
        return run(c("down", *extra), cwd=project_dir)

    if cmd == "restart":
        rc = run(c("down"), cwd=project_dir)
        if rc != 0:
            return rc
        return run(c("up", "-d"), cwd=project_dir)

    if cmd == "build":
        extra = [x for x in args.extra if x != "--"]
        return run(c("build", *extra), cwd=project_dir)

    if cmd == "rebuild":
        extra = [x for x in args.extra if x != "--"]
        rc = run(c("build", *extra), cwd=project_dir)
        if rc != 0:
            return rc
        return run(c("up", "-d"), cwd=project_dir)

    if cmd == "pull":
        extra = [x for x in args.extra if x != "--"]
        return run(c("pull", *extra), cwd=project_dir)

    if cmd == "ps":
        extra = [x for x in args.extra if x != "--"]
        return run(c("ps", *extra), cwd=project_dir)

    if cmd == "logs":
        if args.service:
            return run(c("logs", "-f", "--tail=200", args.service), cwd=project_dir)
        return run(c("logs", "-f", "--tail=200"), cwd=project_dir)

    if cmd == "index":
        # Asegurar up
        rc = run(c("up", "-d"), cwd=project_dir)
        if rc != 0:
            return rc

        # Ejecutar comando dentro del contenedor (asume que hay sh; bash también sirve)
        # Usamos 'sh -lc' por compatibilidad (Alpine/Debian).
        return run(
            c("exec", "-T", args.api_service, "sh", "-lc", args.index_cmd),
            cwd=project_dir,
        )

    die("Comando no implementado (esto no debería pasar).")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
