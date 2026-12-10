# kokos-wochenplan


Ein datenschutzfreundlicher Wochenplan als Web-App: kleine Lernschritte pro Tag planen, abhaken, verschieben, freie Tage und einen Aufholtag einplanen, am Wochenende kurz zurückblicken. Private Termine (Sport, Freunde …) lassen sich ebenfalls eintragen. Ansichten: **Tag**, **Woche**, **Monat**.

Die App funktioniert wahlweise rein lokal im Browser oder mit **Zero-Knowledge-Verschlüsselung** über ein isoliertes VM-Backend zur geräteübergreifenden Synchronisation.

---

## Inhaltsverzeichnis
1. [Dateien & Server-Pfade](#dateien--server-pfade)
2. [Datenschutz & Zero-Knowledge-Sicherheitskonzept](#datenschutz--zero-knowledge-sicherheitskonzept)
3. [Für Admins: Betrieb, Admin-Tool & Wartung](#für-admins-betrieb-admin-tool--wartung)
4. [Für Nutzer: Installation & Backups](#für-nutzer-installation--backups)
5. [Für Devs: Aufbau des Codes & Sync-Protokoll](#für-devs-aufbau-des-codes--sync-protokoll)
6. [Lizenz](#lizenz)

---

## Dateien & Server-Pfade

### Repository (`/var/www/kokos-wochenplan`)
| Datei | Zweck |
|---|---|
| `index.html` | Komplette App (HTML, CSS, Vanilla JS, Login-Overlay & E2EE-Krypto in einer Datei, ohne Abhängigkeiten) |
| `manifest.webmanifest` | Name, Farben und Icons für die PWA-Installation |
| `sw.js` | Service Worker: macht die App offline nutzbar (`/api/`-Aufrufe werden nicht gecacht) |
| `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | App-Icons (Android und iOS) |
| `README.md` | Dokumentation für Admins, Nutzer und Entwickler |
| `LICENSE.md` | Lizenzbedingungen |

### Backend auf der VM (außerhalb des Git-Repos)
| Pfad | Zweck |
|---|---|
| `/opt/wochenplan-api/server.py` | Leichtgewichtiger Python-API-Server (`127.0.0.1:8081`, Dienst `wochenplan-api`) |
| `/usr/local/bin/wochenplan-admin` | CLI-Admin-Tool zur Konten- und IP-Verwaltung |
| `/var/lib/wochenplan-data/users.json` | Kontenliste (nur Benutzername, verknüpfte IPs, `kdf_salt`, `auth_hash`) |
| `/var/lib/wochenplan-data/plans/<user>.json` | Ausschließlich clientseitig verschlüsselte Wochenpläne (`e2e-v1...`) |

---

## Datenschutz & Zero-Knowledge-Sicherheitskonzept

### 1. Client-seitige Ende-zu-Ende-Verschlüsselung (E2EE)
- **Schlüsselableitung auf dem Endgerät:** Aus Benutzerpasswort und einem zufälligen 16-Byte-Salt (`kdf_salt`) leitet der Browser lokal per `PBKDF2-HMAC-SHA256` (25.000 Iterationen) zwei getrennte 256-Bit-Schlüssel ab:
  1. **`encKey`:** Ver- und Entschlüsselungsschlüssel – verlässt das Gerät **niemals**.
  2. **`authVerifier`:** Anmelde-Verifier für den Server – dieser wird serverseitig nochmals gehasht (`PBKDF2-HMAC-SHA256`, 100.000 Iterationen).
- **Verschlüsselungsformat:** Alle Plandaten werden vor dem Senden im Browser per **`ChaCha20` + `HMAC-SHA256` (Encrypt-then-MAC)** verschlüsselt (`e2e-v1.<nonce>.<cipher>.<mac>`). Die Pure-JS-Implementierung arbeitet identisch über `http://` und `https://`.
- **Null Einsicht für Admins & Angreifer:** Auf der VM sind ausschließlich **Benutzername** und **IP-Adressen** einsehbar. Sämtliche Aufgaben, Fächer und Rückblicke liegen serverseitig nur als nicht entschlüsselbarer Ciphertext vor.

> **Wichtiger Hinweis zu vergessenen Passwörtern:**  
> Da der Server weder Passwort noch `encKey` kennt, kann ein Admin kein vergessenes Passwort zurücksetzen, ohne dass der Zugriff auf den verschlüsselten Plan verloren geht. Regelmäßige JSON-Sicherungen („Sicherung speichern“) dienen als persönliches Fallback.

### 2. Strenge Content-Security-Policy (CSP)
- Im `<head>` von `index.html` blockiert die CSP jede Verbindung nach außen (`default-src 'none'`, `form-action 'none'`).
- `connect-src 'self'` erlaubt ausschließlich Anfragen an die eigene Domain (`/api/*`). Es gibt keine externen Schriften, Tracker oder Fremd-Skripte.

### 3. Netzwerk- & VM-Isolation
- **VM:** Debian 13 („Trixie“) unter VirtualBox (Headless, 1 vCPU, 256–384 MB RAM, 512 MB Swap).
- **Webserver:** `nginx-light` liefert statische Dateien aus und leitet `/api/` per Reverse-Proxy (inkl. `X-Real-IP`) an `127.0.0.1:8081` weiter.
- **Firewall (`ufw`):** Port `80/tcp` ist **ausschließlich** über `tailscale0` erlaubt; SSH läuft nur lokal über Host-NAT (`127.0.0.1:2222 -> VM:22`) per Ed25519-Key.
- **Separates VPN:** Die VM hängt in einem eigenen Tailscale-Konto, vollständig getrennt von anderer Infrastruktur.

---


## Lizenz

Dieses Projekt steht unter der **PolyForm Noncommercial License 1.0.0** (nur nicht-kommerzielle Nutzung erlaubt) – siehe [LICENSE.md](LICENSE.md) bzw. https://polyformproject.org/licenses/noncommercial/1.0.0.

**Required Notice:** `Copyright (c) 2026 Jacob Glathe`


---


## Für Admins: Betrieb, Admin-Tool & Wartung

### Admin-CLI (`wochenplan-admin`)
Auf der VM steht das Tool `wochenplan-admin` bereit (ohne Argumente startet es ein interaktives Menü):

```bash
wochenplan-admin                          # Interaktives Admin-Menü öffnen
wochenplan-admin list                     # Nutzer, IPs, Version & E2EE-Status (ohne Planinhalte!)
wochenplan-admin ips <benutzer>           # Verknüpfte Geräte-IPs eines Nutzers anzeigen
wochenplan-admin kick <benutzer> [ip]     # Bestimmte IP oder alle Geräte sofort abmelden
wochenplan-admin allow-ip <benutzer> <ip> # IP manuell zuweisen (Gerät braucht weiterhin Passwort)
wochenplan-admin delete <benutzer>        # Konto + verschlüsselten Plan vollständig löschen
wochenplan-admin status                   # Status von wochenplan-api, nginx, tailscaled & RAM
wochenplan-admin logs                     # Letzte Logs des API-Dienstes anzeigen
ssh -i ~/.ssh/id_wochenplan_vm -p 2222 wochenplan@127.0.0.1

