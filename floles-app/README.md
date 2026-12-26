# Die Floles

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

Produktionsbuilds verwenden `public-client-config.json` mit Projekt-URL und öffentlichem Publishable-Key. Diese Browserkonfiguration enthält keinen privilegierten Zugang; RLS und der private Bucket schützen die Inhalte. Umgebungsvariablen können die Konfiguration überschreiben. Der Entwicklungsserver bleibt ohne `.env.local` im Demomodus.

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

Bestehende Trainingstabellen und deren RLS-Regeln wurden nicht verändert; der Fingerabdruck der Regeln war vor und nach Installation identisch. Dennis hat die zusätzliche Floles-Redirect-URL eingerichtet; globale Provider und Training-URLs wurden durch diese Implementierung nicht geändert. Der vorhandene Datenbank-Trigger zur Kontoanlage wurde nach einem Einladungsfehler gezielt um Jules Adresse ergänzt; andere Adressen bleiben gesperrt. Das Projekt enthält die beiden vorgesehenen Konten; die vollständige globale Auth-Konfiguration ist über die vorhandenen Werkzeuge nicht verifiziert. Es gibt keine öffentliche Registrierung in Floles.

Separate lokale Auth-Speicherung `floles-auth-v1` und Abmeldung nur für die aktuelle Sitzung verhindern ein globales Abmelden anderer Training-Sitzungen. Ein Passwortwechsel betrifft bei Wiederverwendung desselben Kontos auch dessen Training-Anmeldung.

Löschvorgänge merken Bildpfade transaktional in `floles_storage_cleanup` vor. Die App bestätigt den Auftrag nach erfolgreichem Entfernen der Datei. Offene Aufträge lassen sich mit `node scripts/cleanup-storage.mjs` lesend prüfen und anschließend mit `--apply` bereinigen. Das Werkzeug verweigert die Löschung noch referenzierter Objekte. Privilegierte Zugänge nur lokal über Umgebungsvariablen bereitstellen.

## iPhone und PWA

Manifest, Icons einschließlich Apple-Touch-Icon, Standalone-Anzeige und Service Worker sind vorhanden. In Safari: **Teilen → Zum Home-Bildschirm**. Ein Apple-Developer-Account ist dafür nicht erforderlich. Internet ist für alle Daten erforderlich; der Service Worker speichert keine Tagebuchdaten, Bilder, API-Antworten oder Tokens in Caches und zeigt bei fehlender Verbindung einen Hinweis.

Die automatische Prüfung verwendet Chromium mit mobiler Bildschirmgröße. Ein echter Installations-/Anmeldetest in iOS Safari steht noch aus. Es gibt keine App-Store-Veröffentlichung und keine Offline-Bearbeitung.

## Kompakte Listen und Wischbedienung

Der feste Header mit dezentem Glaseffekt zeigt nur Icon, Namen und in Listen die **drei Punkte** für Aktionen. Untertitel, große Listenüberschriften, permanente Such-/Filterleisten und der Aufruftext in jeder Journal-Kachel entfallen. Die drei Punkte öffnen Suche, Jahresfilter, Zurücksetzen und **Neuer Eintrag / Neues Rezept** in einem Dialog. Monatslabels sind klein; Journal-Kacheln richten ihre Höhe am 80-px-Vorschaubild aus. Rezeptkacheln stehen auf dem iPhone in zwei Spalten.

Die untere App-Bar nutzt 44-px-Touchflächen mit reduziertem Abstand zum Home-Indikator. Beim Ziehen folgt die Markierung dem Finger; Loslassen wählt den Bereich. Auch Tastaturpfeile, Pos1 und Ende sind möglich. Auf den drei Hauptansichten lassen sich die Seiten horizontal mit dem Finger verschieben und rasten beim Loslassen ein. Jede Seite hat einen eigenen vertikalen Scrollbereich, sodass auch weit unten im Journal die benachbarte Seite vollständig im Sichtbereich liegt. Abgebrochene/kurze und vertikale Gesten wechseln keinen Bereich; die äußeren Bildschirmränder bleiben für Browsergesten frei. Formulare, Kontextdialoge und Detailgalerien wechseln nicht durch horizontales Wischen. Die Animation respektiert reduzierte Bewegung. Die Umsetzung verwendet Pointer Events und CSS-Transforms ohne zusätzliche Bibliothek und ohne React-Neurendern bei jeder Fingerbewegung.

`npm run test:mobile` prüft echte Chromium-Touch-Eingaben (einschließlich Abbruch, vertikalem Scrollen, App-Bar-Ziehen, Scrollstand und reduzierter Bewegung), kompakte Maße, zwei Rezeptspalten und den weiterhin gezielten Bildabruf. Ein echter iPhone-Test des systemeigenen Statusleistenverhaltens bleibt geräteabhängig.

Die Seiten behalten beim horizontalen Wischen einen 12-px-Zwischenraum. Der Inhalt läuft beim vertikalen Scrollen hinter dem halbtransparenten Header weiter; am Seitenanfang hält ein gemessener Abstand den Inhalt frei von der Kopfzeile. Die aktive App-Bar-Markierung ist auf 78 px begrenzt und vollständig abgerundet. Der braune Fokusrahmen ist ausschließlich in der App-Bar entfernt; andere Bedienelemente behalten ihre Tastaturmarkierung.

Pinch-, Doppeltipp- und Trackpad-Pinch-Zoom der App-Oberfläche werden durch Viewport-Angabe, Touch-Action und einen gezielten Gestenhandler unterbunden. Eingabefelder haben mindestens 16 px Schrift, damit iOS beim Fokussieren nicht automatisch hineinzoomt. Die explizite Bilder-Großansicht und **Bild öffnen** bleiben erhalten. Betriebssystemseitige Vergrößerungshilfen werden dadurch nicht ersetzt oder gesteuert.

Journal-Vorschaubilder und Galeriekacheln zeigen ein Skeleton bis zum fertig geladenen und dekodierten Bild. Schon während der Metadatenanfrage bleibt der Platz stabil; bei Einträgen ohne Bild oder bei Fehlern erscheint stattdessen der ruhige Bildplatzhalter. Abseits des sichtbaren Bereichs werden weiterhin keine zusätzlichen Bildanfragen ausgelöst. Die Skeleton-Animation entfällt bei reduzierter Bewegung.

## App-Aufbau und Journal-Vorschaubilder

Die App startet direkt im Journal. Die feste App-Bar am unteren Bildschirmrand enthält **Journal**, **Rezepte** und **Einstellungen**; die frühere Startseite und der App-Footer entfallen. Die Einstellungen bündeln Kontoanzeige, Passwortänderung, Mitteilungen, Installationshinweise und Abmelden. Der Name lautet **Die Floles**, das neue Hunde-Icon basiert auf dem gewählten Entwurf A. Manifest-ID, URL, Auth-Speicher und Inhalts-IDs bleiben stabil. iOS kann für das neue Home-Bildschirm-Symbol ein erneutes Hinzufügen der App verlangen.

Beim ersten unterstützten Start nach Anmeldung erscheint ein eigener Mitteilungshinweis. Erst das Antippen von **Mitteilungen erlauben** ruft die Systemberechtigung auf; **Später** merkt sich die Entscheidung für dieses Konto und Gerät. Bereits aktivierte oder systemseitig gesperrte Mitteilungen lösen keinen neuen Hinweis aus. Die Einstellung bleibt später erreichbar. Auf iPhones wird die Systemabfrage nur in der installierten Home-Bildschirm-App unterstützt.

Jede Journal-Karte lädt erst über `IntersectionObserver`, wenn sie sichtbar wird oder bis zu 100 px davor liegt. Dabei werden nur die Metadaten **eines** Bildes und dessen signierte URL geladen. Höchstens drei Vorschauanfragen laufen gleichzeitig; Ergebnisse und Einträge ohne Bild werden zehn Minuten im begrenzten Sitzungsspeicher gehalten, keine privaten Bilder im Service Worker gespeichert. Beim Wechseln des Kontos wird dieser Sitzungsspeicher verworfen. Das Öffnen des Journals lädt keine Galerien der Einträge.

Standard ist das erste Bild nach Position und ID. Im Eintragseditor lässt sich ein bestehendes oder noch hochzuladendes Bild als **Vorschaubild im Journal** wählen oder die Auswahl auf automatisch zurücksetzen. Die RPC `floles_set_cover` prüft Mitgliedschaft und Bildzugehörigkeit und ändert die Auswahl atomar. Beim Löschen des ausgewählten Bildes greift wieder das erste verbliebene Bild.

Neue Bilduploads erhalten neben der bisherigen komprimierten Datei (max. 1600 px, 350 KiB) eine zusätzliche WebP-Vorschau mit höchstens **320 px und 32 KiB** im eigenen privaten Bucket `floles-thumbnails`. Die Journal-Karte verwendet diese kleine Datei. Vorhandene Bilder werden nicht gesammelt heruntergeladen oder neu hochgeladen: Hier wird vorerst nur die eine vorhandene komprimierte Datei des sichtbaren Eintrags verwendet. Diese bestehenden Vorschauen können deshalb größer als 32 KiB sein. Die bestehende Löschwarteschlange und das Bereinigungswerkzeug entfernen Original und Vorschau zusammen.

Migration: `20261226084219_floles_journal_covers.sql` vor der neuen Oberfläche anwenden. Sie ergänzt ausschließlich Floles-Bildmetadaten, Auswahl-RPC, Indizes und den privaten Vorschau-Bucket mit Mitgliedschaftsschutz. `npm run test:mobile` prüft die untere Navigation, Einstellungen, gezieltes Nachladen beim Scrollen und die Bildauswahl mit gemocktem Backend. `npm run test:push` prüft den ersten Hinweis, **Später**, die explizite Systemabfrage und die spätere Aktivierung in den Einstellungen.

## Push-Mitteilungen

Beide Mitglieder können unter **Einstellungen → Mitteilungen** Push auf jedem Gerät aktivieren oder deaktivieren. Auf dem iPhone ist iOS 16.4+ erforderlich: Floles in Safari über **Teilen → Zum Home-Bildschirm** installieren, von dort öffnen und **Mitteilungen aktivieren** antippen. Die Systemabfrage muss erlaubt werden. Beim Abmelden werden die Mitteilungen dieses Geräts deaktiviert.

Neue und tatsächlich geänderte Journal-Einträge und Rezepte benachrichtigen ausschließlich das andere Mitglied auf dessen angemeldeten Geräten. Der Text nennt den Bearbeiter und den Titel; Antippen öffnet direkt die Detailansicht, gegebenenfalls nach Anmeldung. Auch Bildänderungen werden berücksichtigt; noch ausstehende Nachrichten für denselben Eintrag und Bearbeiter werden bei weiteren Bildern zusammengefasst. Ein unverändert gespeicherter Text löst keine Nachricht aus.

Die gemeinsame Erinnerung läuft unabhängig von offenen Apps. Nach **168 Stunden ohne neu erstellten Journal-Eintrag** erhalten beide Mitglieder eine Erinnerung, danach alle **96 Stunden** (Tag 7, 11, 15, …). Bearbeitungen, Rezepte und das Löschen von Einträgen setzen die Frist nicht zurück. Ein neuer Eintrag setzt sie zurück und entfernt noch ausstehende Erinnerungen. Der Scheduler prüft jede Minute; Betriebssystem und Push-Anbieter können die Zustellung zusätzlich verzögern. Nach einer längeren Unterbrechung wird nur die aktuelle Erinnerung versendet. Da historische Journaleinträge keinen verlässlichen Erstellungszeitpunkt besitzen, beginnt die erste Frist mit Aktivierung des Versandplans.

Backend: `supabase/migrations/20261226074940_floles_web_push.sql` installiert eigene Floles-Abonnements mit Eigentümer-RLS, private Warteschlange, Frist und ausschließlich serverseitig aufrufbare Versand-RPCs. `supabase/functions/floles-push` verwendet gepinntes `web-push`, validiert Nutzer-JWT plus Floles-Mitgliedschaft oder den privaten Dispatch-Token. Die VAPID-Schlüssel werden einmalig im Server erzeugt und privat in der Datenbank gespeichert; nur der öffentliche Schlüssel wird an freigeschaltete Nutzer ausgegeben. Keine privaten Schlüssel im Frontend oder Repository. Die zweite Migration richtet ausschließlich `floles-push-dispatch` ein; bestehende Training-Tabellen, Abonnements und Jobs bleiben erhalten.

Bereitstellung: erst die Basis-Migration und `floles_push_private_policies` anwenden, dann die Edge Function mit ihren versionierten Dateien und `verify_jwt=false` veröffentlichen (Authentifizierung im Handler), nach Versandfreigabe die Scheduler-Migration anwenden und die Oberfläche veröffentlichen. Keine Schlüssel von Training wiederverwenden. Fehlgeschlagene Sendungen werden mit Wartezeit höchstens achtmal versucht und nach 24 Stunden verworfen, abgelaufene Abonnements bei HTTP 404/410 gelöscht. Kurzfristige doppelte Zustellversuche sind bei einem Abbruch nach erfolgreicher Annahme durch den Anbieter möglich; ein stabiler Provider-Topic und Notification-Tag fassen sie zusammen. Nicht zugestellte Push-Mitteilungen sind kein Ersatz für die in der App gespeicherten Inhalte.

Aktueller Bereitstellungsstand: Basis-Migration `floles_web_push`, explizite Client-Sperren `floles_push_private_policies`, Scheduler-Migration `floles_push_schedule` und die Edge Function sind im Zielprojekt installiert. **Der Versandplan ist aktiv und die Oberfläche unter https://achillesgit.github.io/FlolesJournal/ veröffentlicht.** Der Nutzer hat den Versand ausdrücklich freigegeben. Der authentifizierte Live-Funktionstest ohne registrierte Geräte ergab HTTP 200 mit `processed: 0, sent: 0`; der erste automatische Cronlauf war erfolgreich. Der Pages-Workflow hat Tests, Produktionsbuild, Veröffentlichung und die nachgelagerte Prüfung der veröffentlichten App erfolgreich abgeschlossen. Die erste 7-Tage-Frist läuft ab Scheduler-Aktivierung. Nachrichten enthalten Namen, Inhaltstitel und einen internen Link; die Nutzdaten werden per Web-Push verschlüsselt zum geräteabhängigen Anbieter (auf iPhones Apple) übertragen. Jedes Mitglied muss Mitteilungen auf seinem Gerät selbst aktivieren und erlauben; ein tatsächlicher Empfangstest auf beiden iPhones steht noch aus.

Prüfung: `npm test` prüft RLS, Empfänger, Änderungsfälle, Erinnerungsgrenzen, Zurücksetzen, Warteschlangen-Leases, Versandfehler und Service-Worker-Direktlinks. `npm run test:push` prüft am lokalen Produktionsbuild unter `/FlolesJournal/` die Oberfläche mit gemockter Anmeldung, Betriebssystemberechtigung und Push-Registrierung. `npm run test:pwa` und `npm run test:invitation` prüfen die bestehenden Abläufe. Ein echter Empfangstest auf beiden iPhones erfordert die persönliche Berechtigung und steht bis dahin aus.

## GitHub Pages (Veröffentlichung)

`.github/workflows/floles-pages.yml` veröffentlicht manuell per **Run workflow**. Pages Source steht auf **GitHub Actions**. Die öffentliche Browserkonfiguration ist versioniert; zusätzliche Actions-Variablen sind nicht erforderlich. Der Build prüft den Schlüsseltyp und das Zielprojekt, führt Tests aus und prüft nach Veröffentlichung HTML, Assets und PWA-Manifest.

Zieladresse: **https://achillesgit.github.io/FlolesJournal/**. Dennis hat die zusätzliche Supabase-Redirect-URL bestätigt; die bisherige Site URL und Training-Redirects bleiben erhalten.

Der Build-Basispfad wird aus dem Repositorynamen abgeleitet. Hash-Routen wie `/FlolesJournal/#/journal` funktionieren ohne Server-Rewrites. Bei einer eigenen Domain muss `APP_BASE_PATH` entsprechend angepasst werden.

## Datenübernahme

Dennis hat den Firebase-Zugriff inzwischen durch ein Upgrade wiederhergestellt. Die Altbilder sollen nach lokaler Originalsicherung und Prüfung wieder mit übernommen werden. Der explizite Ausweichmodus `--defer-images` erhält die ursprünglichen Bildreferenzen privat für später, falls erneut bewusst auf Bilder verzichtet wird. Neue Bilduploads bleiben möglich.

Siehe [lokale Bildprüfung und Migration](../docs/lokale-migration.md) und [verifizierter Arbeitsstand](../docs/zusammenfuehrung.md). Quell-Apps, Originalbilder und Exporte werden nicht automatisch gelöscht. Der lokale Produktivimport ist abgeschlossen und unabhängig gegen die vorbereiteten Quellen geprüft: 135 Einträge, 41 Rezepte und 572 Bilder, ohne fehlende, zusätzliche oder abweichende Datensätze.


### Lokaler Windows-Import

Alle sechs hochgeladenen Bildpakete wurden gehasht, vollständig dekodiert und gegen den gesicherten Quellbestand geprüft: 572 WebPs, 112.823.388 Bytes, keine offenen Befunde. Der vollständige Trockenlauf enthält 135 Einträge, 41 Rezepte und 572 Bilder. Bearbeiterzuordnung und kcal-Basis sind vom Benutzer bestätigt. Der produktive Windows-Import wurde erfolgreich ausgeführt. Alle Inhalte, Datumswerte, Bearbeiter, Zutaten-/Schrittreihenfolgen, Bildzuordnungen und gespeicherten Bilddateien stimmen mit der geprüften Importfassung überein.

Die Cloud erlaubt derzeit keine direkte Verbindung zum Supabase-Dateispeicher (Proxy 403). Das private Importpaket wird deshalb außerhalb von Git erzeugt und lokal ausgeführt. Es enthält die geprüften Daten sowie den gepinnten JavaScript-Client; die Bilddateien werden anhand von `FLOLES_IMAGE_DIR` am bestehenden lokalen Ort geprüft. Der Starter führt vor jeder Schreiboperation einen vollständigen lokalen Trockenlauf aus, verlangt die Bestätigung unveränderter Exporte und einer Schreibpause und liest den privaten Projekt-API-Schlüssel verdeckt ein. Dieser wird ausschließlich im Prozessspeicher an den Importprozess übergeben. Er gehört weder ins Frontend noch in Git oder den Chat.

`scripts/run-local-import.py` verwendet eine vorhandene Node-Version ab 22 oder lädt die offizielle portable Node-24-Laufzeit in einen privaten Floles-Unterordner, prüft das Archiv gegen die veröffentlichten SHA-256-Summen und installiert nichts systemweit. `scripts/Floles-Import-starten.cmd` ist der Windows-Starter im erzeugten privaten Paket. Es wurden Linux-/SDK- und simulierte Windows-Bootstrap-/Interaktionstests ausgeführt; der reale Windows-Import ist erfolgreich abgeschlossen.

Neue Prüfungen: `python scripts/test-import-tools.py` testet Archivvalidierung, Pfadschutz, Geheimniseingabe, Abbruch vor Schreibfreigabe und Laufzeitprüfung. Der Vitest-Integrationstest führt den echten Importcode mit dem SDK gegen einen gemockten Transport aus und prüft Wiederholbarkeit und Konfliktstopp.
