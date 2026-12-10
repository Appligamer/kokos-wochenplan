# kokos-wochenplan
# Mein Wochenplan (`kokos-wochenplan`)

Ein datenschutzfreundlicher, offlinefähiger Wochen- und Lernplaner als schlanke Web-App (**Single-File HTML/CSS/JS + PWA**) ohne externe Abhängigkeiten oder Tracking.  
Alle Planungsdaten bleiben ausschließlich lokal im Browser des jeweiligen Endgeräts (`localStorage`). Die Auslieferung erfolgt abgeschottet über ein separates **Tailscale-VPN** auf einer eigenen **Debian-13-VM**.

---

## Inhaltsverzeichnis
1. [Funktionen im Überblick](#funktionen-im-überblick)
2. [Für Admins: Hosting, Sicherheit & Wartung](#für-admins-hosting-sicherheit--wartung)
3. [Für Devs: Code-Architektur & Weiterentwicklung](#für-devs-code-architektur--weiterentwicklung)
4. [Lizenz](#lizenz)

---

## Funktionen im Überblick

- **Drei Ansichten:** `Tag` (Standard auf Mobilgeräten `< 600 px`), `Woche` (Standard auf Desktop) und `Monat` (klickbare Tageskacheln).
- **Tagesmodi:** `Lernen`, `Frei` (sperrt Schulfächer, erlaubt nur private Pläne) und `Aufholtag` (Standard: Sa = Aufholtag, So = Frei).
- **Fokus- & Fortschritts-Hero:** Zeigt automatisch den *nächsten offenen Lernschritt* („Geschafft ✓“) sowie die Anzahl erledigter Lernschritte im aktuellen Zeitraum.
- **Aufgaben-Management:**
  - 12 vordefinierte Schulfächer mit Farbcodes, plus `Privat` (zählt nicht als Lernschritt) und `Sonstiges`.
  - Geschätzte Dauer (`10`–`120` Min.), Inline-Textbearbeitung per Klick, Verschieben auf den nächsten Nicht-Frei-Tag (`→`), Überlastungshinweis bei `> 3` offenen Lernschritten/Tag.
  - Undo-Toast (`Rückgängig`) beim Löschen von Einträgen und beim Import von Sicherungen.
- **Wochenrückblick:** 3 Reflexionsfelder inkl. Button zum Mitnehmen aller offenen Schritte in die nächste Woche.
- **Datensicherung (JSON):** Export & Import (`wochenplan-sicherung-YYYY-MM-DD.json`), auf Mobilgeräten bevorzugt über das native Teilen-Menü (`navigator.share`).
- **Druckansicht (`@media print`):** Optimiertes 4-Spalten-Layout ohne Steuerelemente.
- **PWA & Offline-Modus:** Einbindung von `manifest.webmanifest` und Service Worker (`sw.js`).

---

## Für Admins: Hosting, Sicherheit & Wartung

### Sicherheits- & Netzwerkarchitektur
Die Anwendung ist doppelt gegen unerwünschte Zugriffe und Datenabfluss abgesichert:

1. **Client-seitig (Content-Security-Policy in `index.html`):**
   - `default-src 'none'`, `connect-src 'none'`, `form-action 'none'`
   - Der Browser blockiert jegliche ausgehende Netzwerkverbindung und lädt ausschließlich App-Assets (`self`) vom eigenen Server.
2. **Server-seitig (VM + separates Tailscale-VPN):**
   - **VM:** Isolierte **Debian 13 („Trixie“)** VirtualBox-VM (Headless, 1 vCPU, 256–384 MB RAM, 512 MB Swap).
   - **Webserver:** `nginx-light` (1 Worker, `server_tokens off`, statische Auslieferung aus `/var/www/kokos-wochenplan`).
   - **Firewall (`ufw`):** Port `80/tcp` ist **ausschließlich** über das Interface `tailscale0` erlaubt. Kein öffentlicher Port.
   - **SSH-Zugang:** Ausschließlich lokal über Host-NAT (`127.0.0.1:2222 -> VM:22`) mit Ed25519-Key (`Passwort-Login` und `root` deaktiviert).
   - **VPN-Trennung:** Läuft in einem eigenen Tailscale-Konto, komplett getrennt von der restlichen Host-Infrastruktur.

### Erstinstallation (Kurzübersicht)
1. Auf dem VirtualBox-Host `01_setup_vm.sh` ausführen (erstellt Debian-13-VM `wochenplan-vm`, NAT-Portweiterleitung `127.0.0.1:2222`, Swap und SSH-Key `~/.ssh/id_wochenplan_vm`).
2. In der VM `02_setup_tailscale_site.sh` ausführen (installiert `nginx-light`, `git`, `ufw`, `tailscale`, klont das Repo nach `/var/www/kokos-wochenplan` und bindet die VM im **separaten** Tailscale-Konto ein).
3. Im Tailscale Admin-Dashboard des neuen Kontos bei `wochenplan` unter `...` → **Disable key expiry** aktivieren.

### Zugriff für Endnutzer
1. Tailscale-App auf dem Endgerät installieren und mit dem dedizierten Tailscale-Konto verbinden.
2. Im Browser öffnen: `http://wochenplan` (MagicDNS) oder `http://<TAILSCALE-IP>`.

> **Hinweis zu PWA / Service Worker (`sw.js`) über HTTP:**  
> Browser aktivieren Service Worker (`navigator.serviceWorker`) aus Sicherheitsgründen nur unter `https://` oder `http://localhost`. Über unverschlüsseltes `http://wochenplan` funktioniert die App inklusive `localStorage` und JSON-Backup vollständig – für echte PWA-Installation & Offline-Cache über das VPN sollte optional HTTPS aktiviert werden (z. B. via `tailscale serve` / `tailscale cert` mit einem Nginx-HTTPS-Block).

### Wichtige Admin-Befehle

**Auf dem Host-Server:**
```bash
# VM-Status prüfen
VBoxManage list runningvms

# VM starten / sauber herunterfahren
VBoxManage startvm wochenplan-vm --type headless
VBoxManage controlvm wochenplan-vm acpipowerbutton

# Per SSH in die VM verbinden
ssh -i ~/.ssh/id_wochenplan_vm -p 2222 wochenplan@127.0.0.1
