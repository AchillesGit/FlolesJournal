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

  /**
   * creates a new entry in the database
   * @param entry
   */
  public async createEntry(entry: DiaryEntry) {
    const entriesRef = dbRef(this.db, '/entries');
    await push(entriesRef, entry);
  }

  /**
   * uploads an image to the Firebase Storage and returns the URL
   * @param imageFile
   * @returns the URL of the uploaded image
   */
  public async uploadImage(imageFile: File): Promise<string> {
    const storage = getStorage();
    const imagesRef = ref(storage, 'images/' + imageFile.name);
    const snapshot = await uploadBytes(imagesRef, imageFile);
    return await getDownloadURL(snapshot.ref);
  }

  /**
   * loads all entries from the database
   * @returns an array of all entries
   */
  public async getEntries(): Promise<DiaryEntry[]> {
    const entriesRef = dbRef(this.db, '/entries');
    return new Promise((resolve, reject) => {
      onValue(query(entriesRef), snapshot => {
        const entries: DiaryEntry[] = [];
        snapshot.forEach(childSnapshot => {
          const entry = childSnapshot.val() as DiaryEntry;
          entry.id = childSnapshot.key;
          entry.images = entry.images ? entry.images : [];
          entry.date = new Date(entry.date);
          entries.push(entry);
          return false;
        });
        resolve(entries);
      }
        , (error) => {
          reject(error);
        });
    });
  }

  /**
   * loads a single entry from the database
   * @param id
   * @returns the entry with the given id
   */
  public async getEntry(id: string): Promise<DiaryEntry | null> {
    const entryRef = dbRef(this.db, `/entries/${id}`);

    return get(entryRef).then((snapshot) => {
      if (snapshot.exists()) {
        const entry = snapshot.val() as DiaryEntry;
        entry.id = snapshot.key || "";
        entry.date = new Date(entry.date);
        return entry;
      } else {
        return null;
      }
    }).catch((error) => {
      throw error;
    });
  }


  /**
   * updates an entry in the database
   * @param id
   * @param entryData
   */
  public async updateEntry(id: string, entryData: DiaryEntry): Promise<void> {
    const entryRef = dbRef(this.db, `/entries/${id}`);
    await update(entryRef, entryData);
  }

  /**
   * deletes an entry from the database and the storage
   * @param entryId
   * @param imageUrl
   */
  public async removeImage(entryId: string, imageUrl: string): Promise<void> {
    const storage = getStorage();

    // Die URL von der Realtime Database umwandeln, um den Storage-Pfad zu erhalten
    const imagePath = new URL(imageUrl).pathname.split('%2F').slice(1).join('/');

    // Erstellen Sie eine Referenz zum Bild im Storage
    const imageRef = ref(storage, `images/${imagePath}`);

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
  }
}




