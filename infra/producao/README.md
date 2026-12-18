# Implantação no servidor (Ubuntu Server)

Servidor sugerido: 2 vCPU, 4 GB de RAM, 40 GB de SSD, Ubuntu Server LTS (26.04 ou 24.04).

> **Servidor atual (2026-12-18):** `PROSRVPRAPP02`, IP **10.243.155.57**, Ubuntu 26.04.1,
> 1 vCPU, 3,3 GB, 37 GB. Instalado em `/opt/hub-procon-es/infra/producao`.
> **Ele não tem internet nem espelho do Docker Hub e não alcança o GitHub**: a imagem é
> montada numa máquina de desenvolvimento e copiada (seção "Sem internet no servidor").
> Pacotes do Ubuntu vêm do espelho da Prodest (`nexus-proxy.prodest.es.gov.br`).
> Tudo roda em containers: **Postgres 18**, a **API** (com o painel em `/painel`) e um passo
> de **migrations** que roda antes da API a cada subida.

## 1. Preparar o Ubuntu (uma vez)

Confira antes se o servidor tem **DNS** (`resolvectl dns`). O servidor atual veio da
automação da Prodest (Ansible) com a lista vazia; foram colocados `10.243.155.1` e
`10.243.155.2` em `/etc/netplan/99-ansible-network.yaml` (`netplan apply`). As atualizações
de segurança também foram apontadas para o espelho
(`/etc/apt/sources.list.d/ubuntu.sources`, repositório `ubuntu-security`). Cópias dos
originais em `/root/*.antes*`. **Se a Prodest rodar o Ansible de novo, isso pode voltar.**

```bash
sudo apt update && sudo apt full-upgrade -y
# Docker e Compose dos repositórios do próprio Ubuntu, git, atualizações de segurança automáticas
sudo apt install -y docker.io docker-compose-v2 docker-buildx git unattended-upgrades
sudo systemctl enable --now docker
docker compose version   # precisa responder v2.x
```

> O pacote do Ubuntu basta. Se a Prodest preferir o repositório oficial da Docker
> (`docker-ce`, `docker-compose-plugin`), também funciona.

Relógio certo é importante (sessões, estatísticas por dia): confira com `timedatectl`
que a sincronização NTP está ativa (servidor de horário da Prodest, se houver).

**Firewall.** Só duas portas precisam estar abertas, e só para a rede interna do Procon:
SSH (22) e a do Hub (80, ou 443 quando houver HTTPS). Atenção: porta publicada pelo Docker
**passa por cima do `ufw`**; o bloqueio de quem é de fora deve ficar no firewall da rede
(Prodest). O Postgres não publica porta nenhuma.

## 2. Código e configuração

```bash
sudo mkdir -p /opt/hub-procon-es && sudo chown "$USER" /opt/hub-procon-es
git clone https://github.com/jbug0x/hub-procon-es.git /opt/hub-procon-es
cd /opt/hub-procon-es/infra/producao
cp .env.example .env
chmod 600 .env
nano .env    # preencha POSTGRES_PASSWORD com o resultado de: openssl rand -hex 24
```

> Sem acesso ao GitHub no servidor? Monte a imagem em outra máquina e leve o arquivo:
> `docker save hub-procon-api:latest | gzip > hub.tar.gz` → copiar → `docker load < hub.tar.gz`.
> Nesse caso o servidor ainda precisa desta pasta `infra/producao` (compose, `.env`, backup).

## 3. Subir

```bash
cd /opt/hub-procon-es/infra/producao
sudo HUB_VERSION=$(git rev-parse --short HEAD) docker compose up -d --build
sudo docker compose ps          # postgres e api "healthy"; migrate "exited (0)"
curl http://localhost/health    # {"status":"ok",...}
```

A montagem da imagem leva alguns minutos e precisa de acesso ao Docker Hub (imagens
`node` e `postgres`) e ao registro do npm. Depois de montada, nada roda com rede externa.

## 4. Primeiro administrador

```bash
sudo docker compose exec api node --import tsx src/scripts/create-admin.ts seu.usuario
```

A senha aparece **uma vez** no terminal: anote e troque no primeiro acesso ao painel
(`http://<servidor>/painel`). Não rode esse comando com a saída indo para um arquivo de log.

Outros comandos, no mesmo formato (`src/scripts/...`): `reset-password.ts <usuario>`,
`registration-code.ts "<nome do tablet>"` (o painel também gera o código, em Tablets).

## 5. Backup diário

```bash
sudo crontab -e
# acrescente:
30 2 * * * cd /opt/hub-procon-es/infra/producao && ./backup.sh >> /var/log/hub-backup.log 2>&1
```

Gera em `/var/backups/hub-procon-es` o banco (`banco_*.dump`) e as imagens
(`imagens_*.tar.gz`), guardando 14 dias (`KEEP_DAYS`). **Copie essa pasta para fora do
servidor** (combinar com a Prodest): backup na mesma máquina não protege de perda do disco.

## 5b. Página "Servidor" do painel

O painel mostra disco, memória, CPU, serviços, backups e atualizações (só para
administradores, ADR 0012). Quem coleta é o `status.py`, a cada 5 minutos, pelo cron do root:

```bash
sudo crontab -e
# acrescente:
*/5 * * * * /opt/hub-procon-es/infra/producao/status.py >> /var/log/hub-status.log 2>&1
```

Ele grava em `/var/lib/hub-procon-es/status/status.json`, que a API lê por um volume só de
leitura. Se a página disser que os dados estão parados, confira esse cron e o log.

### Restaurar

```bash
cd /opt/hub-procon-es/infra/producao
sudo docker compose stop api
sudo docker compose exec -T postgres pg_restore -U hub -d hub_procon --clean --if-exists < banco_AAAA-MM-DD_HHMM.dump
sudo docker compose run --rm --no-deps -T --user root --entrypoint tar \
  -v "$PWD:/backup" api -xzf /backup/imagens_AAAA-MM-DD_HHMM.tar.gz -C /data
sudo docker compose start api
```

Os tablets percebem o banco restaurado sozinhos (versão do conteúdo menor) e baixam tudo
de novo na próxima sincronização.

## Sem internet no servidor (caso do servidor atual)

Na máquina de desenvolvimento (Windows, Docker Desktop), na raiz do repositório:

```bash
V=$(git rev-parse --short HEAD)
docker build -f infra/producao/Dockerfile -t hub-procon-api:$V .
docker pull postgres:18-alpine
docker save hub-procon-api:$V postgres:18-alpine | gzip -1 > hub-imagens.tar.gz
scp infra/producao/{docker-compose.yml,.env.example,backup.sh,status.py,README.md} root@10.243.155.57:/opt/hub-procon-es/infra/producao/
scp hub-imagens.tar.gz root@10.243.155.57:/root/
```

No servidor:

```bash
gunzip -c /root/hub-imagens.tar.gz | docker load && rm /root/hub-imagens.tar.gz
cd /opt/hub-procon-es/infra/producao
./backup.sh
sed -i "s/^HUB_VERSION=.*/HUB_VERSION=<V>/" .env
docker compose up -d --no-build --pull never
```

## 6. Atualizar para uma versão nova

```bash
cd /opt/hub-procon-es
git pull
cd infra/producao
./backup.sh                       # antes de qualquer atualização
sudo HUB_VERSION=$(git rev-parse --short HEAD) docker compose up -d --build
```

As migrations novas rodam sozinhas antes de a API voltar.

## 7. Tablets

No registro de cada tablet, o endereço da API é `http://<nome-ou-IP-do-servidor>`
(porta 80). Quando houver HTTPS: `https://...`, `COOKIE_SECURE=true` no `.env` e
`docker compose up -d`.

## Logs

`sudo docker compose logs -f api`. Cada container guarda até `LOG_MAX_FILES` arquivos de
`LOG_MAX_SIZE` (padrão 10 × 20 MB). Os logs têm o IP de cada requisição: o prazo de guarda
ainda será combinado com a Prodest.
