#!/usr/bin/env bash
# Backup do banco e das imagens do Hub Procon-ES.
# Uso (como root, na pasta infra/producao):  ./backup.sh [pasta-de-destino]
# Agendamento diário sugerido (crontab -e do root):
#   30 2 * * * cd /opt/hub-procon-es/infra/producao && ./backup.sh >> /var/log/hub-backup.log 2>&1
set -euo pipefail

DEST="${1:-/var/backups/hub-procon-es}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y-%m-%d_%H%M)"
cd "$(dirname "$0")"

set -a
# shellcheck disable=SC1091
source .env
set +a

mkdir -p "$DEST"
chmod 700 "$DEST"

# Banco: formato próprio do pg_dump (restaura com pg_restore).
docker compose exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom \
  > "$DEST/banco_$STAMP.dump"

# Imagens: o volume inteiro, lido por um container temporário da própria imagem da API.
docker compose run --rm --no-deps -T --user root --entrypoint tar -v "$DEST:/backup" api \
  -czf "/backup/imagens_$STAMP.tar.gz" -C /data assets

# Apaga backups mais velhos que KEEP_DAYS dias.
find "$DEST" -maxdepth 1 -type f \( -name 'banco_*.dump' -o -name 'imagens_*.tar.gz' \) \
  -mtime +"$KEEP_DAYS" -delete

echo "$(date -Is) backup ok em $DEST ($STAMP)"
