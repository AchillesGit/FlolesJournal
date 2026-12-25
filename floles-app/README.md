# Floles

Gemeinsames Journal und Rezeptbuch für Dennis und Jule. React, TypeScript, Vite und Supabase; statisch auf GitHub Pages betreibbar. Die alte Angular-App bleibt während der Migration erhalten. Kein Wochenessensplaner.

## Start und Prüfung

Node 24 wird empfohlen. Im Ordner `floles-app`:

```sh
npm ci
npm run dev
npm test
npm run build
```

Ohne Backend-Konfiguration erscheint eine ausdrücklich gekennzeichnete Demo. Sie verwendet nur Beispieldaten im Arbeitsspeicher; Neuladen setzt Änderungen zurück. `npm run test:browser` prüft die Demo gegen den laufenden Entwicklungsserver, mit Chromium unter `/usr/bin/chromium` oder `CHROMIUM_PATH`. Der Screenshotordner `artifacts/` ist von Git ausgeschlossen. `npm run test:images` benötigt Python 3 und Pillow.

Die lokale, ignorierte `.env.production.local` enthält bereits die öffentliche Konfiguration des bestätigten Projekts Training. Sie enthält keinen privilegierten Zugang. Ein Produktionsbuild verbindet sich deshalb mit dem echten Projekt; der Entwicklungsserver bleibt ohne `.env.local` im Demomodus. Für lokale Anmeldung `.env.example` nach `.env.local` kopieren und ausschließlich URL und Publishable-/Anon-Key eintragen.

## Bedienung

- Journal: Jahresauswahl, Monatsgruppen, Textsuche, Einträge anlegen/bearbeiten/löschen, mehrere Bilder hinzufügen, Galerie, Vergrößerung und einzelne Bilder löschen.
- Rezepte: alphabetische Liste, Titel-/Zutaten-/Tag-Suche, geordnete Zutaten und Schritte, Freitextmengen, Portionsanpassung, Tags und 16 Food-Icons.
- Dennis hat bestätigt: kcal ist der Gesamtwert des Originalrezepts. Angezeigt werden Gesamtwert und daraus berechneter Wert pro Portion.
- Einträge und Rezepte werden vollständig über UUID-Cursor geladen. Fehler brechen das Laden ab; es wird kein scheinbar vollständiger Teilbestand präsentiert.
- Bilder: JPEG/PNG/WebP, maximal 30 MB Original, WebP vor dem Upload, längste Kante höchstens 1600 px, kein Hochskalieren, maximal 350 KiB Ausgabe. EXIF/GPS werden durch Neucodierung entfernt. HEIC/GIF/Video werden ausdrücklich zurückgewiesen. Die Qualitätsentscheidung ist noch mit echten Bildern zu prüfen.
- Fehlgeschlagene mehrteilige Uploads behalten gespeicherte Inhalte. Erneutes Speichern versucht nur die noch nicht hochgeladenen Dateien. Unsichere Netzwerkzustände können verwaiste Objekte erzeugen; Bereinigungswerkzeug und Bericht vor Umschaltung prüfen.

## Supabase und Zugriff

Bestätigtes Ziel: `Training`, `htziqaxhhlcihknmjxzo`, Frankfurt. Das Initialschema aus `supabase/schema.sql` wurde in diesem Arbeitsschritt über die Supabase-Migration `floles_initial_private_app` angewendet. **Nicht erneut ausführen.**

`floles_members` enthält höchstens zwei administrativ gesetzte Mitglieder; Browsernutzer können ihre Mitgliedschaft weder anlegen noch ändern. RLS schützt sämtliche `floles_*`-Tabellen. Die interne Mitgliedschaftsfunktion liegt im nicht exponierten Schema `floles_private`, hat einen festen leeren Suchpfad und gewährt anonymen Nutzern keine Ausführung. Ein Trainingskonto allein erlaubt keinen Floles-Zugriff. Der private Bucket `floles-images` erlaubt nur WebP bis 350 KiB. Bildpfade sind eindeutig und werden nicht überschrieben; URLs sind 15 Minuten gültig und werden in einer geöffneten Galerie nach zehn Minuten erneuert.

Dennis und Jule sind als die beiden Floles-Mitglieder freigeschaltet. Jules Konto ist unter der korrigierten Adresse eingeladen und beim letzten Abgleich noch nicht bestätigt. Dennis bevorzugt den Einladungsweg. Die Datenbanksperre ist für die beiden vorgesehenen Adressen behoben; vor einem erneuten Versand den gezielten Floles-Redirect und die veröffentlichte Passwort-Einrichtung prüfen. Die Training-Site-URL darf dabei nicht ersetzt werden. Die Annahme eines Standard-Einladungslinks mit bestätigter Passwort-Einrichtung wird von der neuen App unterstützt.

Bestehende Trainingstabellen und deren RLS-Regeln wurden nicht verändert; der Fingerabdruck der Regeln war vor und nach Installation identisch. Globale Provider-/URL-Einstellungen wurden nicht verändert. Der vorhandene Datenbank-Trigger zur Kontoanlage wurde nach einem Einladungsfehler gezielt um Jules Adresse ergänzt; andere Adressen bleiben gesperrt. Das Projekt hat aktuell einen bestehenden E-Mail-/Passwortbenutzer; die vollständige globale Auth-Konfiguration ist über die vorhandenen Werkzeuge nicht verifiziert. Es gibt keine öffentliche Registrierung in Floles.

Separate lokale Auth-Speicherung `floles-auth-v1` und Abmeldung nur für die aktuelle Sitzung verhindern ein globales Abmelden anderer Training-Sitzungen. Ein Passwortwechsel betrifft bei Wiederverwendung desselben Kontos auch dessen Training-Anmeldung.

Löschvorgänge merken Bildpfade transaktional in `floles_storage_cleanup` vor. Die App bestätigt den Auftrag nach erfolgreichem Entfernen der Datei. Offene Aufträge lassen sich mit `node scripts/cleanup-storage.mjs` lesend prüfen und anschließend mit `--apply` bereinigen. Das Werkzeug verweigert die Löschung noch referenzierter Objekte. Privilegierte Zugänge nur lokal über Umgebungsvariablen bereitstellen.

## iPhone und PWA

Manifest, Icons einschließlich Apple-Touch-Icon, Standalone-Anzeige und Service Worker sind vorhanden. In Safari: **Teilen → Zum Home-Bildschirm**. Ein Apple-Developer-Account ist dafür nicht erforderlich. Internet ist für alle Daten erforderlich; der Service Worker speichert keine Tagebuchdaten, Bilder, API-Antworten oder Tokens in Caches und zeigt bei fehlender Verbindung einen Hinweis.

Die automatische Prüfung verwendet Chromium mit mobiler Bildschirmgröße. Ein echter Installations-/Anmeldetest in iOS Safari steht vor Veröffentlichung noch aus. Es gibt keine App-Store-Veröffentlichung und keine Offline-Bearbeitung.

## GitHub Pages

`.github/workflows/floles-pages.yml` wird nur manuell per **Run workflow** ausgeführt. Er wurde vorbereitet, noch nicht ausgeführt. Das Repository ist inzwischen öffentlich; die Sichtbarkeit wurde über GitHub bestätigt. GitHub Pages kann mit Dennis’ Free-Tarif verwendet werden. Vor dem ersten Lauf:

1. Repository **Settings → Pages → Source: GitHub Actions** wählen.
2. Unter **Settings → Secrets and variables → Actions → Variables** `FLOLES_SUPABASE_URL` und `FLOLES_SUPABASE_PUBLISHABLE_KEY` setzen. Werte aus der lokalen `.env.production.local` oder aus Supabase **Connect/API keys** übernehmen. Nur der Publishable-/Anon-Key ist zulässig; der Workflow stoppt bei einem falschen Schlüsseltyp.
3. Unter Supabase **Authentication → URL Configuration → Redirect URLs** die zusätzliche URL `https://achillesgit.github.io/FlolesJournal/` eintragen. Die bestehende Site URL und Training-Redirects erhalten. Dies ist insbesondere für Passwort-Wiederherstellung nötig. Vor Änderungen den aktuellen Zustand prüfen.
4. Datenmigration und Abnahme abschließen, danach den Workflow manuell starten.

Der Build-Basispfad wird aus dem Repositorynamen abgeleitet. Hash-Routen wie `/FlolesJournal/#/journal` funktionieren ohne Server-Rewrites. Bei einer eigenen Domain muss `APP_BASE_PATH` entsprechend angepasst werden.

## Datenübernahme

Dennis hat den Firebase-Zugriff inzwischen durch ein Upgrade wiederhergestellt. Die Altbilder sollen nach lokaler Originalsicherung und Prüfung wieder mit übernommen werden. Der explizite Ausweichmodus `--defer-images` erhält die ursprünglichen Bildreferenzen privat für später, falls erneut bewusst auf Bilder verzichtet wird. Neue Bilduploads bleiben möglich.

Siehe [lokale Bildprüfung und Migration](../docs/lokale-migration.md) und [verifizierter Arbeitsstand](../docs/zusammenfuehrung.md). Quell-Apps, Originalbilder und Exporte werden nicht automatisch gelöscht. Es wurden noch keine echten Journaleinträge, Bilder oder Rezepte ins Ziel importiert.


### Lokaler Windows-Import

Alle sechs hochgeladenen Bildpakete wurden gehasht, vollständig dekodiert und gegen den gesicherten Quellbestand geprüft: 572 WebPs, 112.823.388 Bytes, keine offenen Befunde. Der vollständige Trockenlauf enthält 135 Einträge, 41 Rezepte und 572 Bilder. Bearbeiterzuordnung und kcal-Basis sind vom Benutzer bestätigt. Ein produktiver Import wurde noch nicht ausgeführt.

Die Cloud erlaubt derzeit keine direkte Verbindung zum Supabase-Dateispeicher (Proxy 403). Das private Importpaket wird deshalb außerhalb von Git erzeugt und lokal ausgeführt. Es enthält die geprüften Daten sowie den gepinnten JavaScript-Client; die Bilddateien werden anhand von `FLOLES_IMAGE_DIR` am bestehenden lokalen Ort geprüft. Der Starter führt vor jeder Schreiboperation einen vollständigen lokalen Trockenlauf aus, verlangt die Bestätigung unveränderter Exporte und einer Schreibpause und liest den privaten Projekt-API-Schlüssel verdeckt ein. Dieser wird ausschließlich im Prozessspeicher an den Importprozess übergeben. Er gehört weder ins Frontend noch in Git oder den Chat.

`scripts/run-local-import.py` verwendet eine vorhandene Node-Version ab 22 oder lädt die offizielle portable Node-24-Laufzeit in einen privaten Floles-Unterordner, prüft das Archiv gegen die veröffentlichten SHA-256-Summen und installiert nichts systemweit. `scripts/Floles-Import-starten.cmd` ist der Windows-Starter im erzeugten privaten Paket. Es wurden Linux-/SDK- und simulierte Windows-Bootstrap-/Interaktionstests ausgeführt; ein realer Windows-Import ist noch ausstehend.

Neue Prüfungen: `python scripts/test-import-tools.py` testet Archivvalidierung, Pfadschutz, Geheimniseingabe, Abbruch vor Schreibfreigabe und Laufzeitprüfung. Der Vitest-Integrationstest führt den echten Importcode mit dem SDK gegen einen gemockten Transport aus und prüft Wiederholbarkeit und Konfliktstopp.
