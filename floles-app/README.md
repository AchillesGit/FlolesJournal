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
- kcal wird vorläufig als Gesamtwert des Originalrezepts behandelt; angezeigt werden Gesamtwert und Wert pro Portion. Dennis hat diese frühere Bedeutung noch nicht abschließend bestätigt.
- Einträge und Rezepte werden vollständig über UUID-Cursor geladen. Fehler brechen das Laden ab; es wird kein scheinbar vollständiger Teilbestand präsentiert.
- Bilder: JPEG/PNG/WebP, maximal 30 MB Original, WebP vor dem Upload, längste Kante höchstens 1600 px, kein Hochskalieren, maximal 350 KiB Ausgabe. EXIF/GPS werden durch Neucodierung entfernt. HEIC/GIF/Video werden ausdrücklich zurückgewiesen. Die Qualitätsentscheidung ist noch mit echten Bildern zu prüfen.
- Fehlgeschlagene mehrteilige Uploads behalten gespeicherte Inhalte. Erneutes Speichern versucht nur die noch nicht hochgeladenen Dateien. Unsichere Netzwerkzustände können verwaiste Objekte erzeugen; Bereinigungswerkzeug und Bericht vor Umschaltung prüfen.

## Supabase und Zugriff

Bestätigtes Ziel: `Training`, `htziqaxhhlcihknmjxzo`, Frankfurt. Das Initialschema aus `supabase/schema.sql` wurde in diesem Arbeitsschritt über die Supabase-Migration `floles_initial_private_app` angewendet. **Nicht erneut ausführen.**

`floles_members` enthält höchstens zwei administrativ gesetzte Mitglieder; Browsernutzer können ihre Mitgliedschaft weder anlegen noch ändern. RLS schützt sämtliche `floles_*`-Tabellen. Die interne Mitgliedschaftsfunktion liegt im nicht exponierten Schema `floles_private`, hat einen festen leeren Suchpfad und gewährt anonymen Nutzern keine Ausführung. Ein Trainingskonto allein erlaubt keinen Floles-Zugriff. Der private Bucket `floles-images` erlaubt nur WebP bis 350 KiB. Bildpfade sind eindeutig und werden nicht überschrieben; URLs sind 15 Minuten gültig und werden in einer geöffneten Galerie nach zehn Minuten erneuert.

Dennis’ vorhandenes Konto ist als Mitglied freigeschaltet. Für Jule muss zunächst im Supabase-Dashboard unter **Authentication → Users → Add user** ein App-Konto angelegt werden. Dennis bevorzugt eine Einladung. Die Datenbanksperre ist für Jule behoben; vor einem erneuten Versand den gezielten Floles-Redirect und die veröffentlichte Passwort-Einrichtung prüfen. Der Training-Site-URL darf dabei nicht ersetzt werden. Danach ihre Auth-UUID prüfen und als zweites Mitglied aufnehmen; sie benötigt keinen Supabase-Entwickleraccount. Kein direktes SQL in `auth.users` verwenden.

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
