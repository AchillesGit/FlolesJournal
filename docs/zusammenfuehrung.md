# Floles – verifizierter Arbeitsstand

Der Name ist **Floles**. Frühere abweichende Schreibweisen stammten aus der Spracheingabe. Oberfläche: Creme, Rosé, Salbei; gemeinsames Erinnerungsalbum. Dennis und Jule sehen und bearbeiten alle Floles-Inhalte gemeinsam. Kein Wochenessensplaner, keine persönlichen Unterbereiche.

## Repositories und neue App

- Journal: `AchillesGit/FlolesJournal`, bisher geprüfte Basis `25269fb5e1b4c7e9971f7e2cdaad74eb020a2bf9` auf `master`.
- Rezepte: `AchillesGit/floles-recipes`, geprüft bei `d5b4693941b59a8f11ad2f77d6a464b2b32727d8`.
- Neue App unter `floles-app/`; alte Angular-App und bestehende Designstudie bleiben erhalten.
- React-/TypeScript-/Vite-Oberfläche mit Journal, Rezepten, Anmeldung/Passwort-Wiederherstellung, mobilem Layout und PWA vorbereitet. Live-Anmeldung/Wiederherstellung ist noch nicht Ende-zu-Ende mit Benutzerpasswort und erlaubtem Redirect geprüft.
- GitHub-Pages-Workflow ist vorbereitet und ausschließlich manuell auslösbar. Kein Deployment ausgeführt. Dennis hat das Repository inzwischen auf öffentlich umgestellt; dies wurde über GitHub bestätigt. GitHub Free kann damit für Pages verwendet werden.

## Zielprojekt und ausgeführte Backendänderung

Dennis hat das Supabase-Projekt **Training** bestätigt: `htziqaxhhlcihknmjxzo`, Frankfurt, PostgreSQL 17.

Vor Installation lesend ermittelt:

- Bestehende Tabellen: `training_seed`, `training_state`, `push_subscriptions`, `rest_alarms`, `inactivity_alarms`, jeweils mit RLS.
- Datenbankgröße etwa 102,5 MB; keine vorhandenen Storage-Buckets oder -Objekte. Das ist keine bestätigte Aussage zum verbleibenden Tarifkontingent. Verfügbare Quoten und Transferbedarf sind vor Import im Dashboard zu prüfen.
- Ein bestätigter App-Benutzer mit E-Mail-/Passwort-Anmeldung. Vollständige Auth-Konfiguration und Tarif wurden nicht ausgelesen.

Angewendet und danach geprüft: Migration `floles_initial_private_app`, fünf `floles_*`-Tabellen mit RLS, internes Mitgliedschaftsschema und privater WebP-Bucket `floles-images`. Dennis und Jule sind als die beiden Floles-Mitglieder freigeschaltet. Jules Einladung wurde unter der korrigierten Adresse angelegt; sie ist beim letzten Abgleich noch nicht bestätigt. Die übrigen Tabellen und deren RLS-Regeln wurden nicht verändert. Nach dem späteren Einladungsfehler wurde die bestehende Datenbankfunktion `private.allow_personal_signup()` gezielt um Jules bestätigte Adresse ergänzt; alle anderen Adressen und NULL bleiben gesperrt. Globale Provider-/URL-Einstellungen wurden nicht geändert. RLS-Fingerabdruck der fünf Trainingstabellen vorher/nachher: `4fbd25bca0ef372516b323a377e4daf7`. Die Supabase-Sicherheitsprüfung zeigte vor und nach der Installation dieselbe bestehende Warnung zur deaktivierten Prüfung kompromittierter Passwörter; keine neue Floles-bezogene Meldung.

## Tatsächlich gesicherter Export

Dennis hat den Firebase-Realtime-Database-Export bereitgestellt. Private Arbeitskopie liegt außerhalb des Repositorys unter `/workspace/private-migration/firebase/original.json`, SHA-256:

`89affd248d1983159dcc2cc22f54da5c9e609d8811c3b191273f680418aa078a`

Verifiziert: **135 Journaleinträge, 572 Bildreferenzen, 572 unterschiedliche URLs**. Alle Datumswerte und Pflichttexte bestehen die Strukturprüfung; längster Titel 62 Zeichen. Die Referenzen zeigen auf JPEG/JPG, zwei PNG und ein WebP. Es gibt zwei alte Bearbeiter-IDs. Keine mehrfach referenzierten aktuellen Bucket-/Objektpfade gefunden. Das schließt historische Überschreibungen gleicher Dateinamen nicht aus.

Die derzeitige Netzwerkregel blockiert `firebasestorage.googleapis.com`. Drei Testreferenzen endeten auf Netzwerkebene, die übrigen 569 bleiben ausdrücklich ungeprüft. Es wurde keine erfolgreiche Antwort von Firebase erhalten. **Bildverlust ist nicht nachgewiesen.** Die anschließende lokale Prüfung unter Windows lieferte für alle fünf getesteten Referenzen HTTP 402. Der bestätigte Spark-Tarif und die Storage-Meldung verlangen ein Upgrade zum Wiederherstellen des Zugriffs auf den vorhandenen Bucket. Dennis hat entschieden, die alten Bilder zunächst auszulassen und später gegebenenfalls neu hochzuladen. Anschließend hat Dennis Firebase selbst auf Blaze umgestellt und bestätigt, dass die Bilder wieder sichtbar sind. Aktuell sollen die Originale lokal gesichert und die Bilder möglichst wieder mit übernommen werden. Noch ist nicht geprüft, ob alle 572 Referenzen abrufbar sind. Der private Originalexport samt allen Bildverweisen bleibt erhalten.

Von Dennis inzwischen ausdrücklich bestätigte Benutzerzuordnung:

- Alter Anzeigename „Flole 1“ → Dennis.
- Alter Anzeigename „Flole 2“ → Jule.

Die ursprünglich unsichere Vermutung wurde inzwischen ausdrücklich bestätigt. Die neue Zuordnung ist in der privaten Importvorbereitung hinterlegt.

## Rezepte

Die bereitgestellte Verbindungsinformation identifiziert **Neon, Frankfurt** als PostgreSQL-Anbieter. Ein Passwort wurde im Chat offengelegt. Rotation in Neon und Aktualisierung von `DATABASE_URL` in Vercel wurden empfohlen. Das Passwort wurde weder im Repository noch in Dokumentation oder neuen Exportwerkzeugen gespeichert. Keine Verbindung zur Neon-Datenbank aus der Cloud wurde aufgebaut. Dennis hat inzwischen einen vollständigen SQL-Ergebnisexport bereitgestellt: 41 Rezepte und 322 Zutaten stimmen mit den eingebetteten Kontrollzählungen überein; alle Zutaten sind zugeordnet. Die früheren 200 Zutaten waren ein Teilbestand. Drei vollständig leere Zutatenzeilen werden separat erhalten. Bei einem Rezept wurden sechs ausdrücklich in der Zubereitung genannte Zutaten ohne erfundene Mengen in die private Importfassung ergänzt; alle 41 Rezepte bleiben erhalten. Die Rotation des zuvor offengelegten Passworts ist weiterhin nicht bestätigt.

Der Exporter liest Recipe und Ingredient in einem konsistenten, schreibgeschützten Snapshot und erhält Quell-IDs, Inhalte, Datumswerte und Zutatenreihenfolge nach ID. Die bisherigen API-Abfragen legen keine ausdrückliche Zutatenreihenfolge fest; vorhandene IDs sind daher die dokumentierte stabile Reihenfolge. Prismas ursprüngliche `TIMESTAMP(3)`-Werte werden als UTC übernommen; der Rohwert bleibt im Export erhalten. Der Wochenplan wird nicht importiert.

Dennis hat ausdrücklich bestätigt, dass kcal den Gesamtwert des Originalrezepts bezeichnet. Rohwerte werden unverändert übernommen; die Anzeige pro Portion wird daraus berechnet.

## Prüfung und verbleibende Schritte

Automatisiert geprüft: Domainvalidierung, vollständiges Laden trotz Servergrenzen, isolierte Demo, migrationsstabile IDs, Text-/Datums-/Bildreihenfolge, RLS für beide Mitglieder/Trainingsfremde/anonym sowie Storage und Löschwarteschlange mit PGlite. Browserprüfung: Journal-/Rezept-CRUD, Suche, Portionsanpassung, Browser-Bildkompression und mobile Layouts. Python-Bildprüfung: EXIF-Orientierung, Metadatenentfernung, Transparenz, kein Hochskalieren, Ablehnung animierter Bilder. Produktionsbuild funktioniert.

Noch erforderlich: Veröffentlichung über den vorbereiteten Pages-Workflow sowie persönliche Abnahme mit beiden Konten und auf iOS Safari. Originale, Exporte und alte Apps erhalten. Neue Änderungen nach Umschaltung ausschließlich in Floles vornehmen. Die frühere Empfehlung zur Neon-Passwortrotation ist noch nicht bestätigt.

## Einladungen und Passwort-Einrichtung

Die Auth-/Postgres-Logs belegten den Fehler `Registration is closed` als Ausnahme aus dem bestehenden Trigger `allow_personal_signup` auf `auth.users`. Ursache war eine feste Beschränkung auf Dennis' Adresse, kein belegtes Problem mit der allgemeinen Signup-Einstellung. Migration `floles_allow_second_account` erweitert ausschließlich diesen bestehenden Schutz um Jule. Beide erlaubten Adressen, eine fremde Adresse und NULL wurden über einen temporären Probe-Trigger in derselben Transaktion getestet. Keine Auth-Benutzer wurden dabei angelegt und keine E-Mail verschickt. Der Training-RLS-Fingerabdruck blieb identisch. Originaldefinition und Prüfbericht liegen privat außerhalb von Git.

Die App unterstützt nun auch den Supabase-Standard-Einladungslink und lässt das eingeladene Konto ein Passwort mit Bestätigung setzen. Dieser Weg wurde mit dem echten SDK und gemockten Auth-Antworten geprüft. Ein produktiver Versand-/Annahmetest steht noch aus. Vor dem Versand den gezielten Floles-Redirect freigeben und verwenden; die Trainings-Site-URL nicht ersetzen. In den bisherigen Logs war die Trainings-Adresse als Referer sichtbar. Die neue Floles-App ist noch nicht veröffentlicht.

Die zweite Adresse wurde nach Dennis' Korrektur mit Migration `floles_correct_second_account_email` ausgetauscht. Zugelassen bleiben ausschließlich Dennis und die korrigierte Jule-Adresse. Alte Adresse, fremde Adresse und NULL werden abgewiesen; beide vorgesehenen Adressen wurden erfolgreich getestet. Unter der alten Adresse bestand zum Prüfzeitpunkt kein Auth-Konto. Die konkreten privaten Adressen werden nicht in diesem öffentlichen Repository dokumentiert. Dennis meldet außerdem den erfolgreichen lokalen Download aller 572 Bildreferenzen; der detaillierte Bildbericht steht noch aus.

Der inzwischen hochgeladene lokale Bildbericht meldet 572 Downloads. Das private Manifest stimmt mit allen 572 Referenzen und der Prüfsumme des Original-Journalexports überein; alle Zuordnungen und aufgezeichneten Datei-Prüfsummen sind vorhanden. Aufgezeichnete Gesamtgröße der Originale: 554.949.920 Bytes. Die Bildinhalte liegen noch auf Dennis' Rechner und wurden in der Cloud bislang nicht gegen ihre Dateiinhalte geprüft. Der lokale Komprimierungs-/Paketierungsstarter ist vorbereitet; sechs automatisierte Bild-/Archivtests bestehen. Jules eingeladene Auth-UUID wurde lesend verifiziert und als zweites Mitglied mit Anzeigename Jule freigeschaltet; unter der alten Adresse bestand weiterhin kein Floles-Konto.

Die erste lokale Bildkomprimierung meldete 454 fertige Kopien und 118 identische Fehler (`animated_image_not_supported`). Alle 118 Fehlerreferenzen gehören laut Downloadmanifest zu JPEG-Antworten. Die ursprüngliche Mehrbildprüfung war zu pauschal. Die neue Version unterstützt MPO-Fotocontainer durch eine explizite erste Anzeigekopie und erhält den vollständigen Inhalt im Original; echte Animationen bleiben gemeldet. Fertige Kopien werden nach Integritätsprüfung wiederverwendet. Neun Bild-/Archivtests sowie ein CLI-Test mit altem Zwischenstand, MPO und wiederholtem Lauf ohne Neukomprimierung bestehen. Die 118 echten Originaldateien selbst wurden in der Cloud weiterhin nicht gelesen; der nächste lokale Lauf liefert deren genaue Formate und Ergebnis.

Alle sechs Bildarchive und der erfolgreiche Bericht sind inzwischen gesichert. Archiv-/Bild-Prüfsummen, 572 eindeutige Referenzen, Dekodierbarkeit, Metadatenentfernung und Abmessungen wurden geprüft: keine Fehler, maximale Kante 1600 px, insgesamt 112.823.388 Bytes. Die vollständige Importvorbereitung und der Trockenlauf (135 Einträge, 41 Rezepte, 572 Bilder) enthalten keine offenen Befunde. Der Benutzer hat Flole 1 = Dennis, Flole 2 = Jule sowie kcal pro Gesamtmenge bestätigt. Exportfrische und Schreibpause wurden im lokalen Import bestätigt; der anschließende Produktivimport ist abgeschlossen.

Die Organisation ist im Free-Tarif. In beiden vorhandenen Projekten sind aktuell keine Storage-Objekte gespeichert; die Ziel-Datenbank belegt rund 104,5 MB. Die offizielle Quotenübersicht nennt 500 MB Datenbank pro Free-Projekt und 1 GB Storage. Der vorbereitete Datenumfang liegt darunter; diese Prüfung ersetzt keine laufende Beobachtung zukünftiger gemeinsamer Nutzung.

Der Supabase-Konnektor ermöglicht Datenbankoperationen, aber keinen Datei-Upload. Der direkte HTTPS-Zugriff zum Zielprojekt wird aus der Cloud weiterhin mit Proxy 403 blockiert. Ein privates lokales Importpaket ist deshalb vorbereitet. Es fragt den Projekt-API-Schlüssel nur im lokalen Fenster ab, verlangt frische unveränderte Quellen und eine Schreibpause, lädt bei Bedarf eine geprüfte portable Node-Laufzeit und verwendet den offiziellen, gepinnten SDK. Private Daten und installierte Laufzeitbestandteile liegen außerhalb von Git. Tests decken unter anderem den vollständigen SDK-Import, Wiederholung ohne Duplikate, Konfliktabbruch, sichere Archive und geheimnisfreie Berichte ab.

## Verifizierter Produktivimport und Veröffentlichung

Der hochgeladene lokale Importbericht meldet `verified`, 135 Einträge, 41 Rezepte, 572 Bilder und keine Probleme. Die unabhängige SQL-Prüfung vergleicht jeden Datensatz anhand seiner vollständigen Inhaltsfingerabdrücke mit der geprüften Importfassung. Alle vier Gruppen (Einträge, Rezepte, Bildmetadaten, gespeicherte Bilddateien) stimmen vollständig überein; keine fehlenden, zusätzlichen oder abweichenden Werte. Storage-Größe: 112.823.388 Bytes. Die Dateiprüfung vergleicht Objektpfad, Größe, MIME-Typ und Prüfsumme; zusätzlich hat der lokale Import jede Datei zurückgelesen und per SHA-256 geprüft.

Der Live-RLS-Test zeigt für einen fremden angemeldeten Nutzer null sichtbare Mitglieder, Einträge, Rezepte, Bilder und Storage-Objekte. Dennis sieht beide Mitglieder und sämtliche importierten Daten. Training-RLS blieb unverändert. Dennis hat Pages Source **GitHub Actions** und die zusätzliche Floles-Redirect-URL bestätigt. Die versionierte öffentliche Clientkonfiguration ersetzt die mangels Connector-Berechtigung nicht beschreibbaren Actions-Variablen. Sie enthält ausschließlich Projekt-URL und Publishable-Key. Alte Apps und private Originale bleiben erhalten.
