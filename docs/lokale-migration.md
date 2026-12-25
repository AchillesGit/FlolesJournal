# Lokale Bildprüfung und Datenübernahme für Floles

Die Werkzeuge verändern die alten Firebase-/Neon-Daten nicht. Private Ausgaben und Originale gehören **außerhalb** des Git-Repositorys. Die Bildmanifeste enthalten tokenisierte URLs und dürfen nicht veröffentlicht werden. Der Cloud-Netzwerkblock belegt keine fehlenden Bilder.


## Bildübernahme nach wiederhergestelltem Firebase-Zugriff

Dennis hatte die Altbilder zunächst zurückgestellt, hat Firebase inzwischen aber auf Blaze umgestellt und sieht die Dateien wieder. Aktuell werden die Originale lokal gesichert, damit Bilder nach Prüfung wieder mit übernommen werden können. Neue Bilduploads sind ebenfalls möglich. Die folgenden Sicherungs-/Kompressionsschritte gelten wieder für die geplante Bildübernahme.

Falls später erneut ausdrücklich ein Umzug ohne Altbilder gewählt wird, bleibt folgender Trockenlauf verfügbar:

```sh
node scripts/migrate.mjs PFAD_ZU_PREPARED_JSON - PFAD_ZUM_BERICHT_JSON --defer-images
```

Das Flag ist ausdrücklich erforderlich; der normale Modus prüft weiterhin alle Bilder. Ohne Bildübernahme wird keine Kompressionsdatei benötigt. Der Bericht weist `image_policy: deferred` und die Anzahl `deferred_images` aus. Eine zusätzliche private Datei `<Bericht>.deferred-images.json` bewahrt alle alten URLs, Quell-IDs und Bildpositionen auf. Diese Datei enthält Zugriffstokens und gehört nicht ins Repository. Der ursprüngliche Firebase-Export bleibt zusätzlich erhalten.

Bei erfolgreichem endgültigem Import ist der Status `verified_without_images`. Damit wird nur die geprüfte Übernahme ohne Altbilder bestätigt. Es wird keine vollständige Bildmigration behauptet; bestehende Zielbilder werden dabei weder gelöscht noch als importiert gezählt. Alle übrigen Bedingungen wie Benutzerzuordnung, Schreibpause und Abschlussvergleich gelten weiterhin.

## 1. Bildverweise prüfen und Originale sichern

Benötigt: Python 3 (für Komprimierung mit Pillow 13: Python 3.11 oder neuer). Im Ordner `floles-app` arbeiten. Beispielsweise einen privaten Ordner neben dem Repository anlegen und den heruntergeladenen Firebase-Export dort als `journal.json` ablegen. Die Beispiele setzen voraus, dass das Repository unter `~/FlolesJournal` und der private Ordner unter `~/floles-private` liegt; Pfade an den eigenen Rechner anpassen.

macOS/Linux:

```sh
mkdir -p ~/floles-private
python3 scripts/check-images.py ~/floles-private/journal.json ~/floles-private/bilder --download
```

Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$HOME\floles-private"
py scripts/check-images.py "$HOME\floles-private\journal.json" "$HOME\floles-private\bilder" --download
```

Zum kurzen Test `--limit 5` ergänzen. Ohne `--download` werden nur Antworten geprüft. Für eine spätere Migration **mit Altbildern** ist die vollständige Ausführung **mit** `--download` erforderlich. Derselbe Befehl setzt nach Abbruch fort; zuvor gesicherte Dateien werden anhand ihrer Prüfsumme geprüft und wiederverwendet. Originale werden unter ihrem URL-Hash gespeichert, damit Dateinamen nicht kollidieren.

Ergebnis:

- `image-report.json`: kompakter Statusbericht ohne Bild-URLs; diesen kannst du im Chat anhängen.
- `image-manifest.json`: private Zuordnung aller Referenzen zu Originalen, Antworten und Prüfsummen.
- `originals/`: unverändert heruntergeladene Originaldateien.

`reachable` heißt abrufbar, aber noch nicht gesichert. `downloaded` heißt vollständig gesichert. `forbidden`/`unauthorized` sind Zugriffsprobleme; `network_error` bedeutet fehlende Verbindung. `not_found`/`gone` sind nicht erreichbare Objekte, aber für sich allein noch keine vollständige Erklärung, ob ein Bucket gesperrt, das Objekt gelöscht oder eine Referenz veraltet ist. `not_checked` ist ausdrücklich ungeprüft. Bei Netzwerkblock oder Anbieterbegrenzung stoppt das Werkzeug nach einer kleinen Gruppe statt alle Dateien irreführend als fehlend zu markieren.

Wenn die Konsole weiterhin nur Upgrade zeigt: zunächst den Bericht auswerten. Danach im richtigen Google-Cloud-Projekt den Bucket `floles-journal.appspot.com`, IAM-Zugriff, Billing-/Bucketstatus sowie verfügbare Soft-Delete-/Versionierungs-/Backupoptionen prüfen. Wiederherstellung hängt von tatsächlicher Aufbewahrung und Rechten ab. Ein kostenpflichtiges Upgrade wird hier weder ausgeführt noch als sichere Wiederherstellung behauptet. Keine Dateien oder alten Referenzen löschen.

## 2. Kopien komprimieren

Unter Windows kann `scripts/Bilder-komprimieren.cmd` verwendet werden, zusammen mit `compress-images.py` und `image_batches.py` im selben Ordner. Das bereitgestellte ZIP enthält diese Dateien. Der Starter legt unter `%USERPROFILE%\floles-private\bild-tools` eine separate Python-Umgebung an, installiert das geprüfte Pillow 13 und liest das vorhandene Manifest aus `bilder`. Keine Administratorrechte erforderlich. Ergebnisse liegen unter `%USERPROFILE%\floles-private\komprimiert`.

Mit `--pack` erstellt die Komprimierung bei fehlerfreiem Abschluss zusätzlich ZIP-Pakete bis jeweils 20 MiB im Unterordner `pakete`. Jedes Paket enthält portable Bildzuordnungen und Prüfsummen, jedoch keine Firebase-URLs oder Windows-Absolutpfade. `compression-report.json` nennt alle Pakete. Für die Weiterverarbeitung alle Pakete und diesen Bericht bereitstellen; die rund 555 MB Originalbilder bleiben separat lokal erhalten. Archivgröße, Dateiintegrität, Erhalt mehrfacher Referenzen und Erkennung nachträglich veränderter Dateien sind automatisiert geprüft.


Erst nach separater Sicherung der Originale. Pillow in einer lokalen virtuellen Python-Umgebung installieren; geprüft mit der im Cloud-Rechner vorhandenen Version. Die Originale bleiben unverändert:

```sh
python3 -m venv ~/floles-private/venv
~/floles-private/venv/bin/python -m pip install Pillow==13.0.0
~/floles-private/venv/bin/python scripts/compress-images.py ~/floles-private/bilder/image-manifest.json ~/floles-private/komprimiert
```

Unter Windows entsprechend den Interpreter `venv\Scripts\python.exe` verwenden. Ausgabe: WebP-Dateien und `compressed-manifest.json`. Orientierung wird berücksichtigt, EXIF/GPS/Kamera-/XMP-Daten werden nicht übernommen, Transparenz bleibt erhalten. Keine Animation/HEIC/Video-Konvertierung. Maximal 1600 px und 350 KiB; bei Problemen wird ein Fehler protokolliert. Der gewünschte Bereich von etwa 150–350 KB ist keine Mindestgröße oder Qualitätsgarantie. Echte Bilder danach visuell vergleichen.

### Wiederaufnahme und Mehrbild-JPEGs

Die Komprimierung verwendet bereits erfolgreiche Dateien aus `compressed-manifest.json` wieder, wenn Zuordnung, Prüfsumme, Größe, WebP-Format und Abmessungen passen. Original-Prüfsummen werden weiterhin geprüft. Der Zwischenstand erhält auch noch nicht erneut bearbeitete Erfolge, damit ein Abbruch keine fertigen Zuordnungen verliert. Berichte nennen `reused`, `newly_compressed`, Quellformate und die Anzahl von MPO-Anzeigekopien.

Die erste lokale Ausführung meldete 454 Erfolge und 118 Fehler mit `animated_image_not_supported`; alle betroffenen Dateien waren als JPEG übertragen worden. Diese Meldung stammte von einer zu pauschalen Mehrbildprüfung, beweist aber noch nicht das genaue Format aller betroffenen Originale. Die überarbeitete Version unterstützt MPO als Mehrbild-JPEG-Container: Das erste Foto wird für die WebP-Anzeige ausgewählt; sämtliche Zusatzbilder bleiben im unveränderten Original. Echte GIF-/WebP-/PNG-Animationen werden weiterhin nicht still auf ein Bild reduziert. Visuelle Stichproben sind vor endgültiger Abnahme erforderlich.

Die Wiederaufnahme aus einem alten Zwischenstand, MPO-Auswahl und -Orientierung sowie fortbestehende Ablehnung animierter WebPs sind zusätzlich getestet. Bei Fehlern vor Paketierung die neue `compressed-manifest.json` auswerten, statt Dateien zu überspringen.

## 3. Neon-Rezepte schreibgeschützt exportieren

Zuerst das im Chat offengelegte Neon-Passwort rotieren und die neue `DATABASE_URL` in Vercel setzen. Den neuen Zugang **nicht in den Chat** kopieren. Node 24, `npm ci` und den rotierten Zugang nur lokal verwenden. Dieser interaktive Befehl fragt die URL verdeckt ab und gibt sie als Prozessumgebung weiter, ohne sie in eine Datei oder den Shell-Verlauf zu schreiben:

macOS/Linux oder Windows mit Python (`python3` ggf. durch `py` ersetzen):

```sh
python3 -c "import getpass,os,subprocess; e=os.environ.copy(); e['NEON_DATABASE_URL']=getpass.getpass('Rotierte Neon-Verbindungs-URL: '); subprocess.run(['node','scripts/export-recipes.mjs',os.path.expanduser('~/floles-private/recipes.json')],env=e,check=True)"
```

Ausgabe: private `recipes.json` mit allen Recipe-/Ingredient-Feldern und eine Prüfsummendatei. Keine Wochenplandaten werden für Floles importiert. Das ist ein überprüfbarer Anwendungsdatenexport, kein vollständiger PostgreSQL-Dump. Für eine zusätzliche vollständige Quellsicherung den in Neon angebotenen `pg_dump`-Weg verwenden; Datenbankpasswort nur verdeckt eingeben oder über eine geschützte Passwortdatei bereitstellen, nicht im Befehl veröffentlichen.

## 4. Benutzerzuordnung und Trockenlauf

Jule benötigt ein App-Konto in **Authentication → Users** im Projekt Training, keinen Supabase-Entwickleraccount. Nach Anlage ihre tatsächliche Auth-UUID prüfen und als zweites Floles-Mitglied mit Anzeigename Jule aufnehmen. Dennis ist bereits Mitglied. Nicht global die Registrierung oder Training-Auth ändern.

Die private `authors.json` hat die Form `{ "ALTE_FIREBASE_UID": "NEUE_SUPABASE_UUID" }`. Beide alten IDs stehen im gesicherten Export und in `src/app/models/UserNameMapping.ts` der alten App. „Flole 1 = Dennis, Flole 2 = Jule“ ist noch ausdrücklich zu bestätigen. Keine unbekannten Bearbeiter automatisch zuweisen.

```sh
node scripts/audit-export.mjs ~/floles-private/journal.json ~/floles-private/pruefung ~/floles-private/authors.json ~/floles-private/recipes.json
node scripts/migrate.mjs ~/floles-private/pruefung/prepared.json ~/floles-private/komprimiert/compressed-manifest.json ~/floles-private/trockenlauf.json
```

**Node erweitert `~` unter Windows nicht automatisch.** In PowerShell vollständige Pfade bzw. `"$HOME\floles-private\..."` angeben. Offene Befunde stoppen den Import. Jede Bildreferenz muss genau einer gesicherten und erfolgreich komprimierten Datei zugeordnet sein. Die Skripte wurden mit synthetischen Testdaten geprüft; ein produktiver Trockenlauf ist mangels Bild-/Rezeptbestand noch nicht durchgeführt.

## 5. Endgültiger Umzug – erst nach gemeinsamer Prüfung

Vorher freien Datenbank-/Storageplatz und erwarteten Transfer im Supabase-Dashboard prüfen, kurzen Schreibstopp in beiden alten Apps abstimmen, frische Exporte sichern und den Trockenlauf wiederholen. Die vorbereitete Importausführung verlangt `--apply --confirm-cutover --confirm-author-mapping`. Privilegierte Supabase-Zugänge werden nur in der lokalen Prozessumgebung erwartet (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`); keine Speicherung im Frontend oder Repository.

Deterministische IDs und erhaltene Quell-IDs machen Wiederholungen ohne Duplikate möglich. Vorhandene abweichende Zielinhalte werden als Konflikt gestoppt und nicht still überschrieben. Storage und PostgreSQL sind keine gemeinsame Transaktion: Der Bericht hält Teilfortschritt fest; bei einem Fehler bleibt die Migration ausdrücklich unvollständig. Alte Systeme bleiben die Quelle, bis die Abnahme erfolgt.

Der Abschlussvergleich prüft für jeden Datensatz Inhalte, Datumswerte, Bearbeiter, Zutaten-/Schritt-/Tag-Reihenfolge und sämtliche Bildzuordnungen. Jede hochgeladene Bilddatei wird wieder heruntergeladen und anhand ihrer Prüfsumme verglichen. Ein Abschlussbericht mit `status: verified` (mit Altbildern) oder `status: verified_without_images` (bewusst ohne Altbilder) sowie visuelle Stichproben auf euren iPhones sind Voraussetzung zur Umschaltung. Originale und alte Apps werden nicht automatisch gelöscht.


## Lokaler Windows-Endlauf

Der freigegebene Importbestand kann im privaten Windows-Paket mit `Floles-Import-starten.cmd` gestartet werden. Das Paket enthält private Daten und wird deshalb nicht im Repository gespeichert. Der Starter liest die vorhandenen WebPs aus `%USERPROFILE%\floles-private\komprimiert` und erzeugt zunächst `%USERPROFILE%\floles-private\import-dry-run.json`. Fehlen lokale Dateien oder weichen ihre Prüfsummen ab, endet der Vorgang vor der Schlüsseleingabe.

Vor `--apply` sind ausdrücklich unveränderte Quellen seit dem Export und eine Schreibpause zu bestätigen. Wurden die alten Apps inzwischen bearbeitet, muss zuerst neu exportiert werden. Der Secret-/service_role-Key wird verdeckt im lokalen Fenster eingegeben und nicht gespeichert. Supabase-Publishable-/Anon-Keys sowie Schlüssel eines anderen Legacy-Projekts werden als ungeeignet zurückgewiesen. Die Ziel-URL ist fest auf das bestätigte Training-Projekt beschränkt.

Der Endbericht liegt unter `%USERPROFILE%\floles-private\import-report.json`. Er wird hier zur unabhängigen Nachprüfung bereitgestellt. Die alten Systeme und Originaldateien bleiben erhalten; die Schreibpause gilt bis zum Abschlussabgleich. Ein unvollständiger Lauf kann ohne Überschreiben bereits gleicher Datensätze wieder aufgenommen werden. Abweichende Zielinhalte werden als Konflikt gestoppt.
