# Die Floles

Gemeinsames Journal und Rezeptbuch mit React, TypeScript, Vite und Supabase auf GitHub Pages.

## Start und Prüfung

Node 24 wird empfohlen. Im Ordner `floles-app`:

```sh
npm ci
npm run dev
npm test
npm run build
```

Ohne Backend-Konfiguration erscheint eine ausdrücklich gekennzeichnete Demo. Sie verwendet nur Beispieldaten im Arbeitsspeicher; Neuladen setzt Änderungen zurück. `npm run test:browser` prüft die Demo gegen den laufenden Entwicklungsserver, mit Chromium unter `/usr/bin/chromium` oder `CHROMIUM_PATH`. Der Screenshotordner `artifacts/` ist von Git ausgeschlossen.

Produktionsbuilds verwenden `public-client-config.json` mit Projekt-URL und öffentlichem Publishable-Key. Diese Browserkonfiguration enthält keinen privilegierten Zugang; RLS und der private Bucket schützen die Inhalte. Umgebungsvariablen können die Konfiguration überschreiben. Der Entwicklungsserver bleibt ohne `.env.local` im Demomodus.

## Bedienung

- Journal: Jahresauswahl, Monatsgruppen, Textsuche, Einträge anlegen/bearbeiten/löschen, mehrere Bilder hinzufügen, Galerie, Vergrößerung und einzelne Bilder löschen.
- Rezepte: alphabetische Liste, Titel-/Zutaten-/Tag-Suche, geordnete Zutaten und Schritte, optionale Zutaten-Sektionen (z. B. „Für die Soße“), Freitextmengen, Portionsanpassung, Tags und 24 Food-Icons.
- Die kcal-Angabe gilt für das gesamte Originalrezept. Angezeigt werden Gesamtwert und daraus berechneter Wert pro Portion.
- Einträge und Rezepte werden vollständig über UUID-Cursor geladen. Fehler brechen das Laden ab; es wird kein scheinbar vollständiger Teilbestand präsentiert.
- Bilder: JPEG/PNG/WebP, maximal 30 MB Original, WebP vor dem Upload, längste Kante höchstens 1600 px, kein Hochskalieren, maximal 350 KiB Ausgabe. EXIF/GPS werden durch Neucodierung entfernt. iPhone-Fotos lassen sich direkt aus der Mediathek wählen: iOS wandelt HEIC dabei selbst in JPEG um, weil das Dateifeld HEIC nicht als Format anbietet. Safari kann WebP anzeigen, aber nicht per Canvas erzeugen; dort lädt die App beim ersten Bild einen WebAssembly-Encoder (`@jsquash/webp`) nach. Dateien, die das Gerät nicht anzeigen kann (z. B. Videos), werden mit einem Hinweis abgelehnt.
- Fehlgeschlagene mehrteilige Uploads behalten gespeicherte Inhalte. Erneutes Speichern versucht nur die noch nicht hochgeladenen Dateien. Unsichere Netzwerkzustände können verwaiste Objekte erzeugen; offene Aufträge lassen sich mit dem Bereinigungswerkzeug prüfen.

## Supabase und Zugriff

Die App nutzt das Supabase-Projekt `Training` in Frankfurt. Das Initialschema aus `supabase/schema.sql` ist installiert. **Nicht erneut ausführen.**

`floles_members` enthält höchstens zwei administrativ gesetzte Mitglieder; Browsernutzer können ihre Mitgliedschaft weder anlegen noch ändern. RLS schützt sämtliche `floles_*`-Tabellen. Die interne Mitgliedschaftsfunktion liegt im nicht exponierten Schema `floles_private`, hat einen festen leeren Suchpfad und gewährt anonymen Nutzern keine Ausführung. Ein Trainingskonto allein erlaubt keinen Floles-Zugriff. Der private Bucket `floles-images` erlaubt nur WebP bis 350 KiB. Bildpfade sind eindeutig und werden nicht überschrieben; URLs sind 15 Minuten gültig und werden in einer geöffneten Galerie nach zehn Minuten erneuert.

Die App hat keine öffentliche Registrierung. Einladungen und Passwort-Wiederherstellung verwenden einen eigenen Floles-Redirect. Die Site-URL und die Redirects für Training müssen erhalten bleiben.

Separate lokale Auth-Speicherung `floles-auth-v1` und Abmeldung nur für die aktuelle Sitzung verhindern ein globales Abmelden anderer Training-Sitzungen. Ein Passwortwechsel betrifft bei Wiederverwendung desselben Kontos auch dessen Training-Anmeldung.

Löschvorgänge merken Bildpfade transaktional in `floles_storage_cleanup` vor. Die App bestätigt den Auftrag nach erfolgreichem Entfernen der Datei. Offene Aufträge lassen sich mit `node scripts/cleanup-storage.mjs` lesend prüfen und anschließend mit `--apply` bereinigen. Das Werkzeug verweigert die Löschung noch referenzierter Objekte. Privilegierte Zugänge nur lokal über Umgebungsvariablen bereitstellen.

## iPhone und PWA

Manifest, Icons einschließlich Apple-Touch-Icon, Standalone-Anzeige und Service Worker sind vorhanden. In Safari: **Teilen → Zum Home-Bildschirm**. Ein Apple-Developer-Account ist dafür nicht erforderlich. Internet ist für alle Daten erforderlich; der Service Worker speichert keine Tagebuchdaten, Bilder, API-Antworten oder Tokens in Caches und zeigt bei fehlender Verbindung einen Hinweis.

Die automatische Prüfung verwendet Chromium mit mobiler Bildschirmgröße. Ein echter Installations-/Anmeldetest in iOS Safari steht noch aus. Es gibt keine App-Store-Veröffentlichung und keine Offline-Bearbeitung.

## Rezeptliste

Die Rezeptsuche nach Titel, Zutat oder Tag steht dauerhaft über der Liste. Kleine Buchstabenlabels gruppieren die alphabetisch sortierten Rezepte im Stil der Journal-Monatslabels; Umlaute stehen unter ihrem Grundbuchstaben. Die Journalsuche bleibt im Aktionsdialog. Der Zusatz „UNSER LIEBLINGSREZEPT“ entfällt in Rezeptdetails.

Der Icon-Picker enthält 24 Icons (auf schmalen Bildschirmen sechs Zeilen mit je vier Icons). Die Migration `20261226201409_floles_recipe_icons_24.sql` erweitert die Datenbankgrenze auf Index 23 und erhält alle bisherigen Zuordnungen.

## Kompakte Listen und Wischbedienung

Der feste Header mit dezentem Glaseffekt zeigt nur Icon, Namen und die **drei Punkte** für Aktionen in Listen und Detailansichten. Untertitel, große Listenüberschriften, permanente Journal-Such-/Filterleisten und der Aufruftext in jeder Journal-Kachel entfallen. Im Journal öffnen die drei Punkte Suche, Jahresfilter, Zurücksetzen und **Neuer Eintrag** in einem Dialog. Bei Rezepten bleibt die Suche oberhalb der Liste sichtbar; die drei Punkte öffnen die übrigen Rezeptaktionen. Monatslabels sind klein; Journal-Kacheln richten ihre Höhe am 80-px-Vorschaubild aus. Rezeptkacheln stehen in einer einzigen Spalte als 68 px hohe, breite Zeilen mit kleinem Icon links, Titel sowie Portionen und Kalorien rechts. Tags bleiben in den Rezeptdetails und über die Suche verfügbar.

Die untere App-Bar nutzt 44-px-Touchflächen mit reduziertem Abstand zum Home-Indikator. Beim Ziehen folgt die Markierung dem Finger; Loslassen wählt den Bereich. Auch Tastaturpfeile, Pos1 und Ende sind möglich. Auf den drei Hauptansichten lassen sich die Seiten horizontal mit dem Finger verschieben und rasten beim Loslassen ein. Jede Seite hat einen eigenen vertikalen Scrollbereich, sodass auch weit unten im Journal die benachbarte Seite vollständig im Sichtbereich liegt. Abgebrochene/kurze und vertikale Gesten wechseln keinen Bereich; die äußeren Bildschirmränder bleiben für Browsergesten frei. In der Detailgalerie wechselt ein Wisch das Bild. Die Galerie läuft in beiden Richtungen im Kreis und zeigt beim Ziehen das Nachbarbild. Der Zähler steht neben „Zum Journal“. Antippen vergrößert das Bild. Die Pfeiltasten wechseln das Bild bei Tastaturfokus. Die Animation respektiert reduzierte Bewegung. Die Umsetzung verwendet Pointer Events und CSS-Transforms ohne zusätzliche Bibliothek und ohne React-Neurendern bei jeder Fingerbewegung.

Die Scrollposition jeder Übersicht bleibt innerhalb der geöffneten App auch beim Öffnen und Schließen eines Details erhalten. Zurücklinks, Browser-Zurück und die App-Bar führen an dieselbe Listenposition zurück. `npm run test:scroll` prüft dies für Journal und Rezepte mit langen Listen in Mobil- und Desktopgröße.

`npm run test:mobile` prüft echte Chromium-Touch-Eingaben (einschließlich Abbruch, vertikalem Scrollen, App-Bar-Ziehen, Scrollstand und reduzierter Bewegung), kompakte Maße, einspaltige Rezeptzeilen und den weiterhin gezielten Bildabruf. Ein echter iPhone-Test des systemeigenen Statusleistenverhaltens bleibt geräteabhängig.

Die Seiten behalten beim horizontalen Wischen einen 12-px-Zwischenraum. Der Inhalt läuft beim vertikalen Scrollen hinter dem halbtransparenten Header weiter; am Seitenanfang hält ein gemessener Abstand den Inhalt frei von der Kopfzeile. Die aktive App-Bar-Markierung ist auf 78 px begrenzt und vollständig abgerundet. Die Markierung nutzt die komplette Höhe der 44 px großen Touchfläche. Eine dezente Linie kennzeichnet den Tastaturfokus auf Schaltflächen.

Pinch-, Doppeltipp- und Trackpad-Pinch-Zoom der App-Oberfläche werden durch Viewport-Angabe, Touch-Action und einen gezielten Gestenhandler unterbunden. Eingabefelder haben mindestens 16 px Schrift, damit iOS beim Fokussieren nicht automatisch hineinzoomt. Die explizite Bilder-Großansicht und **Bild öffnen** bleiben erhalten. Betriebssystemseitige Vergrößerungshilfen werden dadurch nicht ersetzt oder gesteuert.

Journal-Vorschaubilder und Galeriebilder zeigen ein Skeleton bis zum fertig geladenen und dekodierten Bild. Schon während der Metadatenanfrage bleibt der Platz stabil; bei Einträgen ohne Bild oder bei Fehlern erscheint stattdessen der ruhige Bildplatzhalter. Die geöffnete Galerie lädt die direkt benachbarten Bilder vor. Die Skeleton-Animation entfällt bei reduzierter Bewegung.

## App-Aufbau und Journal-Vorschaubilder

Die App startet direkt im Journal. Die feste App-Bar am unteren Bildschirmrand enthält **Journal**, **Rezepte** und **Einstellungen**; die frühere Startseite und der App-Footer entfallen. Die Einstellungen bündeln Kontoanzeige, Passwortänderung, Mitteilungen, Installationshinweise und Abmelden. Der Name lautet **Die Floles**, das Hunde-Icon wird auch für die installierte App verwendet. Manifest-ID, URL, Auth-Speicher und Inhalts-IDs bleiben stabil. iOS kann für das neue Home-Bildschirm-Symbol ein erneutes Hinzufügen der App verlangen.

Beim ersten unterstützten Start nach Anmeldung erscheint ein eigener Mitteilungshinweis. Erst das Antippen von **Mitteilungen erlauben** ruft die Systemberechtigung auf; **Später** merkt sich die Entscheidung für dieses Konto und Gerät. Bereits aktivierte oder systemseitig gesperrte Mitteilungen lösen keinen neuen Hinweis aus. Die Einstellung bleibt später erreichbar. Auf iPhones wird die Systemabfrage nur in der installierten Home-Bildschirm-App unterstützt.

Jede Journal-Karte lädt erst über `IntersectionObserver`, wenn sie sichtbar wird oder bis zu 100 px davor liegt. Dabei werden nur die Metadaten **eines** Bildes und dessen signierte URL geladen. Höchstens drei Vorschauanfragen laufen gleichzeitig; Ergebnisse und Einträge ohne Bild werden zehn Minuten im begrenzten Sitzungsspeicher gehalten, keine privaten Bilder im Service Worker gespeichert. Beim Wechseln des Kontos wird dieser Sitzungsspeicher verworfen. Das Öffnen des Journals lädt keine Galerien der Einträge.

Standard ist das erste Bild nach Position und ID. Der Eintragseditor zeigt gespeicherte und neu gewählte Bilder als Kacheln und kennzeichnet das erste mit **Vorschau**. ✕ entfernt ein Bild; gespeicherte Bilder werden erst beim Speichern gelöscht und lassen sich bis dahin zurückholen. Eine eigene Auswahl des Vorschaubilds gibt es nicht mehr: Speichern setzt eine früher getroffene Auswahl über die RPC `floles_set_cover` zurück.

Neue Bilduploads erhalten neben der bisherigen komprimierten Datei (max. 1600 px, 350 KiB) eine zusätzliche WebP-Vorschau mit höchstens **320 px und 32 KiB** im eigenen privaten Bucket `floles-thumbnails`. Die Journal-Karte verwendet diese kleine Datei. Vorhandene Bilder werden nicht gesammelt heruntergeladen oder neu hochgeladen: Hier wird vorerst nur die eine vorhandene komprimierte Datei des sichtbaren Eintrags verwendet. Diese bestehenden Vorschauen können deshalb größer als 32 KiB sein. Die bestehende Löschwarteschlange und das Bereinigungswerkzeug entfernen Original und Vorschau zusammen.

Die Migration `20261226084219_floles_journal_covers.sql` ergänzt ausschließlich Floles-Bildmetadaten, Auswahl-RPC, Indizes und den privaten Vorschau-Bucket mit Mitgliedschaftsschutz. Die Scrollposition jeder Übersicht bleibt innerhalb der geöffneten App auch beim Öffnen und Schließen eines Details erhalten. Zurücklinks, Browser-Zurück und die App-Bar führen an dieselbe Listenposition zurück. `npm run test:scroll` prüft dies für Journal und Rezepte mit langen Listen in Mobil- und Desktopgröße.

`npm run test:mobile` prüft die untere Navigation, Einstellungen, gezieltes Nachladen beim Scrollen und die Bildkacheln im Editor mit gemocktem Backend. `npm run test:push` prüft den ersten Hinweis, **Später**, die explizite Systemabfrage und die spätere Aktivierung in den Einstellungen.

## Hunde-Icon je nach Anlass

Header und Einstellungen zeigen das Hunde-Icon passend zum lokalen Datum, sonst das normale. `src/dog-icon.tsx` enthält alle Zeiträume: Silvester (30.12.–2.1.), Valentinstag (12.–14.2.), Karneval (Weiberfastnacht bis Faschingsdienstag), Ostern (Palmsonntag bis Ostermontag), Hochsommer (15.7.–15.8.), Oktoberfest, Halloween (25.–31.10.) und Weihnachten (1.–27.12.). Bewegliche Termine werden berechnet.

Geburtstage, Hundegeburtstag und Jahrestag gelten ab dem Tag selbst für insgesamt vier Tage und haben Vorrang. Da dieses Repository öffentlich ist, stehen diese Daten ausschließlich in der nur für Mitglieder lesbaren Tabelle `floles_occasions` (`kind`, `month`, `day`) und werden administrativ eingetragen. Ohne Tabelle oder Einträge erscheinen nur die allgemeinen Anlässe.

Beim Öffnen der installierten App erscheint das aktuelle Icon etwa eine Sekunde groß und blendet dann aus; Antippen überspringt es. Die App lädt währenddessen im Hintergrund, im Browser-Tab entfällt die Anzeige. Damit auch persönliche Tage sofort stimmen, merkt sich das Gerät diese Daten bis zur Abmeldung im lokalen Speicher.

Die Bilder in `public/dog/` erzeugt `node scripts/build-dog-icons.mjs` aus `public/dog-icon.png`. App-Symbol, Favicon und Push-Mitteilungen behalten das normale Icon.

## Push-Mitteilungen

Beide Mitglieder können unter **Einstellungen → Mitteilungen** Push auf jedem Gerät aktivieren oder deaktivieren. Auf dem iPhone ist iOS 16.4+ erforderlich: Floles in Safari über **Teilen → Zum Home-Bildschirm** installieren, von dort öffnen und **Mitteilungen aktivieren** antippen. Die Systemabfrage muss erlaubt werden. Beim Abmelden werden die Mitteilungen dieses Geräts deaktiviert.

Neue und tatsächlich geänderte Journal-Einträge und Rezepte benachrichtigen ausschließlich das andere Mitglied auf dessen angemeldeten Geräten. Der Text nennt den Bearbeiter und den Titel; Antippen öffnet direkt die Detailansicht, gegebenenfalls nach Anmeldung. Auch Bildänderungen werden berücksichtigt; noch ausstehende Nachrichten für denselben Eintrag und Bearbeiter werden bei weiteren Bildern zusammengefasst. Ein unverändert gespeicherter Text löst keine Nachricht aus.

Die gemeinsame Erinnerung läuft unabhängig von offenen Apps. Nach **168 Stunden ohne neu erstellten Journal-Eintrag** erhalten beide Mitglieder eine Erinnerung, danach alle **96 Stunden** (Tag 7, 11, 15, …). Bearbeitungen, Rezepte und das Löschen von Einträgen setzen die Frist nicht zurück. Ein neuer Eintrag setzt sie zurück und entfernt noch ausstehende Erinnerungen. Der Scheduler prüft jede Minute; Betriebssystem und Push-Anbieter können die Zustellung zusätzlich verzögern. Nach einer längeren Unterbrechung wird nur die aktuelle Erinnerung versendet. Da historische Journaleinträge keinen verlässlichen Erstellungszeitpunkt besitzen, beginnt die erste Frist mit Aktivierung des Versandplans.

Backend: `supabase/migrations/20261226074940_floles_web_push.sql` installiert eigene Floles-Abonnements mit Eigentümer-RLS, private Warteschlange, Frist und ausschließlich serverseitig aufrufbare Versand-RPCs. `supabase/functions/floles-push` verwendet gepinntes `web-push`, validiert Nutzer-JWT plus Floles-Mitgliedschaft oder den privaten Dispatch-Token. Die VAPID-Schlüssel werden einmalig im Server erzeugt und privat in der Datenbank gespeichert; nur der öffentliche Schlüssel wird an freigeschaltete Nutzer ausgegeben. Keine privaten Schlüssel im Frontend oder Repository. Die zweite Migration richtet ausschließlich `floles-push-dispatch` ein; bestehende Training-Tabellen, Abonnements und Jobs bleiben erhalten.

Bereitstellung: erst die Basis-Migration und `floles_push_private_policies` anwenden, dann die Edge Function mit ihren versionierten Dateien und `verify_jwt=false` veröffentlichen (Authentifizierung im Handler), nach Versandfreigabe die Scheduler-Migration anwenden und die Oberfläche veröffentlichen. Keine Schlüssel von Training wiederverwenden. Fehlgeschlagene Sendungen werden mit Wartezeit höchstens achtmal versucht und nach 24 Stunden verworfen, abgelaufene Abonnements bei HTTP 404/410 gelöscht. Kurzfristige doppelte Zustellversuche sind bei einem Abbruch nach erfolgreicher Annahme durch den Anbieter möglich; ein stabiler Provider-Topic und Notification-Tag fassen sie zusammen. Nicht zugestellte Push-Mitteilungen sind kein Ersatz für die in der App gespeicherten Inhalte.

Nachrichten enthalten Namen, Inhaltstitel und einen internen Link; die Nutzdaten werden per Web-Push verschlüsselt zum geräteabhängigen Anbieter (auf iPhones Apple) übertragen. Jedes Mitglied muss Mitteilungen auf seinem Gerät selbst aktivieren und erlauben; ein tatsächlicher Empfangstest auf beiden iPhones steht noch aus.

Prüfung: `npm test` prüft RLS, Empfänger, Änderungsfälle, Erinnerungsgrenzen, Zurücksetzen, Warteschlangen-Leases, Versandfehler und Service-Worker-Direktlinks. `npm run test:push` prüft am lokalen Produktionsbuild unter `/FlolesJournal/` die Oberfläche mit gemockter Anmeldung, Betriebssystemberechtigung und Push-Registrierung. `npm run test:pwa` und `npm run test:invitation` prüfen die bestehenden Abläufe. Ein echter Empfangstest auf beiden iPhones erfordert die persönliche Berechtigung und steht bis dahin aus.

## GitHub Pages (Veröffentlichung)

`.github/workflows/floles-pages.yml` veröffentlicht manuell per **Run workflow**. Pages Source steht auf **GitHub Actions**. Die öffentliche Browserkonfiguration ist versioniert; zusätzliche Actions-Variablen sind nicht erforderlich. Der Build prüft den Schlüsseltyp und das Zielprojekt, führt Tests aus und prüft nach Veröffentlichung HTML, Assets und PWA-Manifest.

Zieladresse: **https://achillesgit.github.io/FlolesJournal/**.

Der Build-Basispfad wird aus dem Repositorynamen abgeleitet. Hash-Routen wie `/FlolesJournal/#/journal` funktionieren ohne Server-Rewrites. Bei einer eigenen Domain muss `APP_BASE_PATH` entsprechend angepasst werden.
