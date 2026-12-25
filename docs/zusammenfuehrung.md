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

Angewendet und danach geprüft: Migration `floles_initial_private_app`, fünf `floles_*`-Tabellen mit RLS, internes Mitgliedschaftsschema und privater WebP-Bucket `floles-images`. Nur Dennis ist bisher freigeschaltet; für Jule fehlt das App-Auth-Konto. Die übrigen Tabellen und globalen Auth-Einstellungen wurden nicht verändert. RLS-Fingerabdruck der fünf Trainingstabellen vorher/nachher: `4fbd25bca0ef372516b323a377e4daf7`. Die Supabase-Sicherheitsprüfung zeigte vor und nach der Installation dieselbe bestehende Warnung zur deaktivierten Prüfung kompromittierter Passwörter; keine neue Floles-bezogene Meldung.

## Tatsächlich gesicherter Export

Dennis hat den Firebase-Realtime-Database-Export bereitgestellt. Private Arbeitskopie liegt außerhalb des Repositorys unter `/workspace/private-migration/firebase/original.json`, SHA-256:

`89affd248d1983159dcc2cc22f54da5c9e609d8811c3b191273f680418aa078a`

Verifiziert: **135 Journaleinträge, 572 Bildreferenzen, 572 unterschiedliche URLs**. Alle Datumswerte und Pflichttexte bestehen die Strukturprüfung; längster Titel 62 Zeichen. Die Referenzen zeigen auf JPEG/JPG, zwei PNG und ein WebP. Es gibt zwei alte Bearbeiter-IDs. Keine mehrfach referenzierten aktuellen Bucket-/Objektpfade gefunden. Das schließt historische Überschreibungen gleicher Dateinamen nicht aus.

Die derzeitige Netzwerkregel blockiert `firebasestorage.googleapis.com`. Drei Testreferenzen endeten auf Netzwerkebene, die übrigen 569 bleiben ausdrücklich ungeprüft. Es wurde keine erfolgreiche Antwort von Firebase erhalten. **Bildverlust ist nicht nachgewiesen.** Die anschließende lokale Prüfung unter Windows lieferte für alle fünf getesteten Referenzen HTTP 402. Der bestätigte Spark-Tarif und die Storage-Meldung verlangen ein Upgrade zum Wiederherstellen des Zugriffs auf den vorhandenen Bucket. Dennis hat entschieden, die alten Bilder zunächst auszulassen und später gegebenenfalls neu hochzuladen. Eine Wiederherstellung ist kein Blocker für den ersten Umzug. Der private Originalexport samt allen Bildverweisen bleibt erhalten.

Vorläufige Benutzerzuordnung, noch vor endgültigem Import zu bestätigen:

- Alter Anzeigename „Flole 1“ → Dennis.
- Alter Anzeigename „Flole 2“ → Jule.

Die alte App enthält diese feste Flole-Zuordnung. Dennis’ Aussage zur persönlichen Zuordnung war ausdrücklich unsicher; es erfolgt keine automatische Übernahme als bestätigte Importentscheidung.

## Rezepte

Die bereitgestellte Verbindungsinformation identifiziert **Neon, Frankfurt** als PostgreSQL-Anbieter. Ein Passwort wurde im Chat offengelegt. Rotation in Neon und Aktualisierung von `DATABASE_URL` in Vercel wurden empfohlen. Das Passwort wurde weder im Repository noch in Dokumentation oder neuen Exportwerkzeugen gespeichert. Keine Datenbankverbindung und kein produktiver Rezept-Export wurden durchgeführt.

Der Exporter liest Recipe und Ingredient in einem konsistenten, schreibgeschützten Snapshot und erhält Quell-IDs, Inhalte, Datumswerte und Zutatenreihenfolge nach ID. Die bisherigen API-Abfragen legen keine ausdrückliche Zutatenreihenfolge fest; vorhandene IDs sind daher die dokumentierte stabile Reihenfolge. Prismas ursprüngliche `TIMESTAMP(3)`-Werte werden als UTC übernommen; der Rohwert bleibt im Export erhalten. Der Wochenplan wird nicht importiert.

kcal wird nach Dennis’ Erinnerung vorläufig als Gesamtwert des Originalrezepts behandelt. Rohwerte werden unverändert importiert; der endgültige Bedeutungsabgleich steht noch aus.

## Prüfung und verbleibende Schritte

Automatisiert geprüft: Domainvalidierung, vollständiges Laden trotz Servergrenzen, isolierte Demo, migrationsstabile IDs, Text-/Datums-/Bildreihenfolge, RLS für beide Mitglieder/Trainingsfremde/anonym sowie Storage und Löschwarteschlange mit PGlite. Browserprüfung: Journal-/Rezept-CRUD, Suche, Portionsanpassung, Browser-Bildkompression und mobile Layouts. Python-Bildprüfung: EXIF-Orientierung, Metadatenentfernung, Transparenz, kein Hochskalieren, Ablehnung animierter Bilder. Produktionsbuild funktioniert.

Noch erforderlich:

1. Ersten Umzug ausdrücklich mit `--defer-images` vorbereiten: alle 135 Journaleinträge und Rezepte übernehmen, die 572 alten Bildverweise separat privat erhalten. Kein Firebase-Upgrade für diese erste Version erforderlich.
2. Neon-Zugang rotieren und Recipe-/Ingredient-Export sichern; für eine vollständige Datenbanksicherung zusätzlich `pg_dump` beim Anbieter verwenden.
3. Jule als App-Benutzer anlegen, ihre UUID und Mitgliedschaft prüfen. Die bisherige Site URL/Training-Redirects bei Auth-Konfiguration erhalten.
4. Benutzerzuordnung und kcal-Bedeutung bestätigen; echte Bildqualität und Speicherkontingente prüfen.
5. Trockenlauf ohne offene Befunde, kurze Schreibpause abstimmen, Import ohne Altbilder ausführen und alle Text-, Datums-, Zuordnungs- und Rezeptfelder vergleichen; ausgesetzte Bilder im Bericht separat ausweisen.
6. Echte iPhone-PWA-Abnahme, Pages-Konfiguration und Veröffentlichung. Alte Systeme und Originale erhalten.
