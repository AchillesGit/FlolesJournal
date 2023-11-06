import { Injectable } from '@angular/core';
import { Database, ref as dbRef, get, push, onValue, query, DatabaseReference, update, getDatabase } from '@angular/fire/database';
import { ref, uploadBytes, getDownloadURL, getStorage, deleteObject } from 'firebase/storage';
import { Observable } from 'rxjs';
import { DiaryEntry } from '../models/DiaryEntry';

@Injectable({
  providedIn: 'root'
})
export class DiaryService {
  constructor(private db: Database) { }

  async createEntry(entry: DiaryEntry) {
    const entriesRef = dbRef(this.db, '/entries');
    console.log(entry);

    try {
      await push(entriesRef, entry);
    } catch (error) {
      console.error("Error writing to Firebase", error);
    }
  }

  async uploadImage(imageFile: File): Promise<string> {
    const storage = getStorage();
    const imagesRef = ref(storage, 'images/' + imageFile.name);
    const snapshot = await uploadBytes(imagesRef, imageFile);
    return await getDownloadURL(snapshot.ref);
  }

  getEntries(): Observable<DiaryEntry[]> {
    const entriesRef = dbRef(this.db, '/entries');
    return new Observable<DiaryEntry[]>(observer => {
      onValue(query(entriesRef), snapshot => {
        const entries: DiaryEntry[] = [];
        snapshot.forEach(childSnapshot => {
          const entry = childSnapshot.val() as DiaryEntry;
          entry.id = childSnapshot.key; // Hinzufügen der ID zu jedem Tagebucheintrag
          entry.images = entry.images ? entry.images : [];
          entry.date = new Date(entry.date); // Konvertieren des gespeicherten Zeitstempels zurück in ein Date-Objekt
          entries.push(entry);
          return false; // false zurückgeben, um die Schleife fortzusetzen
        });
        observer.next(entries);
        observer.complete();
      }, {
        onlyOnce: true // Sie könnten diese Option entfernen, wenn Sie Änderungen in Echtzeit überwachen möchten
      });
    });
  }

  getEntry(id: string): Observable<DiaryEntry | null> {
    const entryRef = dbRef(this.db, `/entries/${id}`);

    return new Observable<DiaryEntry | null>(observer => {
      get(entryRef).then((snapshot) => {
        if (snapshot.exists()) {
          const entry = snapshot.val() as DiaryEntry;
          entry.id = snapshot.key || ""; // Setzen Sie die ID
          entry.date = new Date(entry.date); // Konvertieren Sie den Timestamp zurück in ein Date-Objekt
          observer.next(entry);
        } else {
          observer.next(null);
        }
        observer.complete();
      }).catch((error) => {
        observer.error(error);
      });
    });
  }

  async updateEntry(id: string, entryData: DiaryEntry) {
    const entryRef = dbRef(this.db, `/entries/${id}`);
    await update(entryRef, entryData);
  }

  async removeImage(entryId: string, imageUrl: string): Promise<void> {
    const storage = getStorage();

    // Die URL von der Realtime Database umwandeln, um den Storage-Pfad zu erhalten
    const imagePath = new URL(imageUrl).pathname.split('%2F').slice(1).join('/');

    // Erstellen Sie eine Referenz zum Bild im Storage
    const imageRef = ref(storage, `images/${imagePath}`);

    try {
      // Löschen Sie das Bild aus dem Storage
      await deleteObject(imageRef);
      console.log('Bild erfolgreich aus dem Firebase Storage gelöscht');

      // Nun müssen Sie die Bilder-URL aus der Eintrag-Daten in der Realtime Database entfernen
      const entryRef = dbRef(this.db, `/entries/${entryId}`);
      get(entryRef).then((snapshot) => {
        if (snapshot.exists()) {
          const entry = snapshot.val() as DiaryEntry;
          const imageIndex = entry.images.indexOf(imageUrl);
          if (imageIndex > -1) {
            // Entfernen Sie das Bild aus dem Array
            entry.images.splice(imageIndex, 1);
            // Aktualisieren Sie den Eintrag in der Realtime Database
            update(entryRef, { images: entry.images });
          }
        }
      });

    } catch (error) {
      console.error('Fehler beim Löschen des Bildes: ', error);
      throw error;
    }
  }


}




