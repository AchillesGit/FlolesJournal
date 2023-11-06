import { Injectable } from '@angular/core';
import { Database, ref as dbRef, get, push, onValue, query, DatabaseReference, update } from '@angular/fire/database';
import { ref, uploadBytes, getDownloadURL, getStorage } from 'firebase/storage';
import { Observable } from 'rxjs';
import { DiaryEntry } from '../models/DiaryEntry';

@Injectable({
  providedIn: 'root'
})
export class DiaryService {
  constructor(private db: Database) { }

  async createEntry(entry: DiaryEntry) {
    const entriesRef = dbRef(this.db, '/entries');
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

}




