# Accès au Pi4 et à ses services

**Quand lire ce doc :** dès qu'une tâche touche au Pi4 (`RPI4`, 192.168.1.108) ou à un service qui tourne dessus.
**Docs liées :** [audit-ha/RAPPORT-AUDIT-HA.md](audit-ha/RAPPORT-AUDIT-HA.md) (audit + changements), [audit-ha/RESTAURATION.md](audit-ha/RESTAURATION.md) (procédure de restauration), [inventaire-verify.md](inventaire-verify.md) (inventaire système).

---

## 1. Se connecter au Pi4 en SSH

**Depuis le Mac, à la maison (LAN 192.168.1.0/24) :**

```bash
ssh pi4            # alias défini dans ~/.ssh/config (HostName 192.168.1.108, User rpi4)
ssh pi4 'hostname'  # critère de succès : affiche RPI4
```

- Authentification par clé (`~/.ssh/id_rsa`), `sudo -n` fonctionne sans mot de passe.
- **Depuis un agent/sandbox ou hors site :** activer d'abord le VPN WireGuard « Home » :
  ```bash
  scutil --nc start "Home"   # critères : scutil --nc list montre "Connected", et ping -c1 192.168.1.108 répond
  scutil --nc stop "Home"    # à la fin, le remettre sur Disconnected
  ```

## 2. Carte des services (tous en Docker, réseau macvlan, IP fixes)

| Service | IP:port | Protocole | Accès |
|---|---|---|---|
| Home Assistant | 192.168.1.212:80 | HTTP (LAN) | UI : `http://192.168.1.212` · API : `Authorization: Bearer <token>` (voir §3) |
| Zigbee2MQTT | 192.168.1.211:443 | **HTTPS** (certificat signé par la CA locale) | UI : `https://192.168.1.211/?token=<auth_token>` (token = ligne `auth_token:` de `~/docker/data/zigbee2mqtt/configuration.yaml`) |
| Mosquitto (MQTT) | 192.168.1.210 | 1883 clair / 8883 TLS | users + ACL dans `~/docker/data/mosquitto/config/` (`passwords`, `acl`) |
| Frigate (caméras) | 192.168.1.213:5000 | HTTP | UI : `http://192.168.1.213:5000` |
| ha-linky (Linky) | 192.168.1.215 | — | pas d'UI ; client websocket vers HA (token dans `~/docker/.env`) |
| vocab-trainer | 192.168.1.108:8443 | **HTTPS** (certificat auto-signé du pi, `~/certs`) | publié sur le Pi lui-même : `https://192.168.1.108:8443` (seul mode servi ; service worker actif = hors ligne) |
| debug_tools | réseau hôte | — | conteneur utilitaire, pas de port publié |

**Piège macvlan :** depuis le Pi lui-même, les IP des conteneurs (192.168.1.21x) ne répondent pas. Pour parler à un service depuis le Pi, passer par `docker exec <conteneur> ...`. Depuis le Mac (ou tout hôte du LAN), les IP directes fonctionnent.

## 3. API Home Assistant

Le token longue durée est dans `~/docker/.env` (fichier chmod 600, ligne `SUPERVISOR_TOKEN=`). Ne jamais l'afficher en clair.

```bash
TOKEN=$(ssh pi4 'grep -m1 "^SUPERVISOR_TOKEN=" ~/docker/.env | cut -d= -f2-')
curl -s -H "Authorization: Bearer $TOKEN" http://192.168.1.212/api/states | jq 'length'
# critère de succès : HTTP 200 + un nombre d'entités
```

- Websocket : `ws://192.168.1.212/api/websocket` (auth `{"type":"auth","access_token":...}`).
- **Depuis le Pi en localhost, l'API peut renvoyer 401 à cause du ban IP** (tentatives sans token) : tester l'API depuis le Mac, pas depuis `127.0.0.1` du conteneur.

## 4. Commandes Docker utiles

```bash
ssh pi4 'docker ps --format "{{.Names}}\t{{.Status}}"'   # état des conteneurs
ssh pi4 'docker logs homeassistant --since 10m'          # logs
ssh pi4 'docker exec homeassistant <cmd>'                 # exécuter dans le conteneur HA
ssh pi4 'cd ~/docker && docker compose config -q'         # valider le compose
```

- Fichiers : `~/docker/docker-compose.yml` (compose), `~/docker/.env` (secrets, 600), `~/docker/data/<service>/` (données persistantes).
- Redémarrer un service : `ssh pi4 'cd ~/docker && docker compose up -d <service>'`.

## 5. Certificat HTTPS de Zigbee2MQTT

Le frontend Z2M est signé par la CA locale du broker. Pour éviter l'avertissement navigateur :

```bash
ssh pi4 'sudo cat ~/docker/data/mosquitto/certs/ca.crt' > ~/Downloads/mqtt-ca.crt
sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain ~/Downloads/mqtt-ca.crt
# critère : curl --cacert ~/Downloads/mqtt-ca.crt https://192.168.1.211/ → HTTP 200, ssl_verify=0
```

## 6. Sauvegardes (ne pas toucher sans lire d'abord)

- Scripts : `~/scripts/` (`backupDaily.sh`, `backupWeekly.sh`, `backupMonthly.sh`, `ha-snapshot.sh`). **Cron en `bash`, pas `sh`** (dash casse backupDaily.sh).
- Staging : `/var/backups/rpi4-staging` (sur disque — `/tmp` est un tmpfs de 100 Mo, cause d'un incident le 14/12).
- Destination : NAS `/media/NAS/RPi4Backup/{daily,weekly,monthly}/YYYY-MM-DD` (NFS, root_squash → lire avec `sudo`).
- Snapshots HA natifs : `/config/backups/` dans le conteneur HA (4 derniers gardés), créés par `ha-snapshot.sh` (cron `0 2 * * 0`).
- Logs : `/var/log/custom/backup_*.log`, `ha_snapshot.log`.

## 7. Règles pour les secrets

- Jamais de secret en clair dans les sorties, logs ou commits : `~/docker/.env`, `~/docker/data/homeassistant/secrets.yaml`, `~/.pushover.conf`, `~/docker/data/mosquitto/certs/ca.key`, `auth_token` de Z2M.
- Pour lire une valeur sans l'afficher : `ssh pi4 'sudo grep -m1 "^CLE=" /chemin | cut -d= -f2-'` côté Pi, ou redaction `sed "s/:.*/: <REDACTED>/"`.
