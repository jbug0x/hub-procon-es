#!/usr/bin/env python3
"""Situação do servidor para a página "Servidor" do painel (ADR 0012).

Roda como root pelo cron (ver README) e grava um resumo em JSON que a API lê por um
volume só de leitura. A API não tem acesso ao Docker nem ao sistema: tudo o que ela
mostra sai daqui. Só biblioteca padrão do Python (vem no Ubuntu).

Uso: ./status.py [pasta de saída] (padrão /var/lib/hub-procon-es/status)
Formato: packages/shared/src/schemas/server-status.ts (versão 1).
"""

import datetime as dt
import glob
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = sys.argv[1] if len(sys.argv) > 1 else "/var/lib/hub-procon-es/status"
BACKUP_DIR = os.environ.get("BACKUP_DIR", "/var/backups/hub-procon-es")
APT_CACHE = os.path.join(OUT_DIR, "apt.json")
APT_EVERY_SECONDS = 3600


def iso(ts):
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).isoformat().replace("+00:00", "Z")


def now_iso():
    return iso(dt.datetime.now(dt.timezone.utc).timestamp())


def run(args, timeout=60):
    return subprocess.run(args, cwd=HERE, capture_output=True, text=True, timeout=timeout)


def os_name():
    try:
        with open("/etc/os-release", encoding="utf-8") as f:
            for line in f:
                if line.startswith("PRETTY_NAME="):
                    return line.split("=", 1)[1].strip().strip('"')
    except OSError:
        pass
    return "desconhecido"


def memory():
    info = {}
    with open("/proc/meminfo", encoding="utf-8") as f:
        for line in f:
            key, value = line.split(":", 1)
            info[key] = int(value.split()[0]) * 1024
    return {"totalBytes": info["MemTotal"], "availableBytes": info["MemAvailable"]}


def disk():
    st = os.statvfs("/")
    return {"totalBytes": st.f_blocks * st.f_frsize, "freeBytes": st.f_bavail * st.f_frsize}


def uptime():
    with open("/proc/uptime", encoding="utf-8") as f:
        return float(f.read().split()[0])


def containers():
    try:
        res = run(["docker", "compose", "ps", "-a", "--format", "json"])
    except (OSError, subprocess.TimeoutExpired):
        return []
    items = []
    for line in res.stdout.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            c = json.loads(line)
        except ValueError:
            continue
        items.append(
            {
                "service": c.get("Service", ""),
                "state": c.get("State", ""),
                "health": c.get("Health") or None,
                "exitCode": c.get("ExitCode") if isinstance(c.get("ExitCode"), int) else None,
                "image": c.get("Image", ""),
            }
        )
    return sorted(items, key=lambda c: c["service"])


def backups():
    dumps = sorted(glob.glob(os.path.join(BACKUP_DIR, "banco_*.dump")), key=os.path.getmtime)
    files = glob.glob(os.path.join(BACKUP_DIR, "banco_*.dump")) + glob.glob(
        os.path.join(BACKUP_DIR, "imagens_*.tar.gz")
    )
    total = sum(os.path.getsize(f) for f in files)
    latest = None
    if dumps:
        last = dumps[-1]
        stamp = os.path.basename(last)[len("banco_") : -len(".dump")]
        images = os.path.join(BACKUP_DIR, f"imagens_{stamp}.tar.gz")
        latest = {
            "at": iso(os.path.getmtime(last)),
            "dbBytes": os.path.getsize(last),
            "imagesBytes": os.path.getsize(images) if os.path.exists(images) else 0,
        }
    return {"count": len(dumps), "totalBytes": total, "latest": latest}


def apt_updates():
    """Consulta o apt (simulação, sem baixar nada) no máximo de hora em hora."""
    try:
        with open(APT_CACHE, encoding="utf-8") as f:
            cached = json.load(f)
        age = dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(
            cached["checkedAt"].replace("Z", "+00:00")
        )
        if age.total_seconds() < APT_EVERY_SECONDS:
            return cached
    except (OSError, ValueError, KeyError):
        pass
    try:
        res = run(["apt-get", "-s", "-o", "Debug::NoLocking=1", "upgrade"], timeout=120)
        lines = [l for l in res.stdout.splitlines() if l.startswith("Inst ")]
        result = {
            "checkedAt": now_iso(),
            "security": sum(1 for l in lines if "-security" in l),
            "total": len(lines),
        }
    except (OSError, subprocess.TimeoutExpired):
        return {"checkedAt": None, "security": 0, "total": 0}
    write_json(APT_CACHE, result)
    return result


def write_json(path, data):
    tmp = f"{path}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    os.chmod(tmp, 0o644)
    os.replace(tmp, path)


def main():
    os.makedirs(OUT_DIR, mode=0o755, exist_ok=True)
    apt = apt_updates()
    status = {
        "version": 1,
        "collectedAt": now_iso(),
        "hostname": os.uname().nodename,
        "os": os_name(),
        "kernel": os.uname().release,
        "uptimeSeconds": uptime(),
        "cpus": os.cpu_count() or 1,
        "load": [round(x, 2) for x in os.getloadavg()],
        "memory": memory(),
        "disk": disk(),
        "containers": containers(),
        "backups": backups(),
        "updates": {
            "checkedAt": apt["checkedAt"],
            "security": apt["security"],
            "total": apt["total"],
            "rebootRequired": os.path.exists("/var/run/reboot-required"),
        },
    }
    write_json(os.path.join(OUT_DIR, "status.json"), status)


if __name__ == "__main__":
    main()
