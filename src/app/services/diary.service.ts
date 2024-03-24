import { Injectable } from '@angular/core';
import {
  Database,
  ref as dbRef,
  get,
  push,
  onValue,
  query,
  update,
  remove,
  endAt,
  orderByChild,
  startAt,
} from '@angular/fire/database';
import {
  ref,
  uploadBytes,
  getDownloadURL,
  getStorage,
  deleteObject,
  uploadBytesResumable,
  UploadTask,
} from 'firebase/storage';
import { DiaryEntry } from '../models/DiaryEntry';
import { AuthService } from './auth.service';
import { uIds } from '../models/UserNameMapping';

@Injectable({
  providedIn: 'root',
})
export class DiaryService {
  constructor(private db: Database, private _authService: AuthService) {}

  /**
   * creates a new entry in the database
   * @param entry
   */
  public async createEntry(entry: DiaryEntry): Promise<string> {
    entry.modifiedAt = new Date().toISOString().substring(0, 10);
    entry.modifiedBy = this._authService.user.uID;
    const entriesRef = dbRef(this.db, '/entries');
    const newEntryRef = await push(entriesRef, entry);
    return newEntryRef.key || '';
  }

  /**
   * uploads a file to the storage
   * @param uploadTask the upload task
   * @returns
   */
  private handleUploadState(uploadTask: UploadTask): Promise<string> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        uploadTask.cancel();
        reject(
          new Error('Der Upload hat zu lange gedauert und wurde abgebrochen.')
        );
      }, 30000);

      uploadTask.on(
        'state_changed',
        () => {
          // Upload wird bearbeitet
        },
        (error) => {
          clearTimeout(timeoutId);
          reject(error);
        },
        () => {
          clearTimeout(timeoutId);
          getDownloadURL(uploadTask.snapshot.ref).then(resolve, reject);
        }
      );
    });
  }

  /**
   * uploads an image to the storage
   * @param imageFile the image file to upload
   * @returns the URL of the uploaded image
   */
  public async uploadImage(imageFile: File): Promise<string> {
    const storage = getStorage();
    const imagesRef = ref(storage, 'images/' + imageFile.name);
    const uploadTask = uploadBytesResumable(imagesRef, imageFile);
    return this.handleUploadState(uploadTask);
  }

  /**
   * fetches all entries from the database for the given year
   * @param year the year for which the entries should be fetched
   * @returns an array of entries
   */
  public async getEntries(year: number): Promise<DiaryEntry[]> {
    const entriesRef = dbRef(this.db, '/entries');
    const startAtDate = new Date(year, 0, 1).toISOString();
    const endAtDate = new Date(year + 1, 0, 1).toISOString();

    return new Promise((resolve, reject) => {
      onValue(
        query(
          entriesRef,
          orderByChild('date'),
          startAt(startAtDate),
          endAt(endAtDate)
        ),
        (snapshot) => {
          const entries: DiaryEntry[] = [];
          snapshot.forEach((childSnapshot) => {
            const entry = childSnapshot.val() as DiaryEntry;
            entry.id = childSnapshot.key;
            entry.images = entry.images ? entry.images : [];
            entry.date = new Date(entry.date);
            entries.push(entry);
            return false;
          });
          resolve(entries);
        },
        (error) => {
          reject(error);
        }
      );
    });
  }

  /**
   * loads a single entry from the database
   * @param id
   * @returns the entry with the given id
   */
  public async getEntry(id: string): Promise<DiaryEntry | null> {
    const entryRef = dbRef(this.db, `/entries/${id}`);

    return get(entryRef)
      .then((snapshot) => {
        if (snapshot.exists()) {
          const entry = snapshot.val() as DiaryEntry;
          entry.id = snapshot.key || '';
          entry.date = new Date(entry.date);
          entry.modifiedBy =
            uIds[(entry.modifiedBy as keyof typeof uIds) || ''] || '';
          return entry;
        } else {
          return null;
        }
      })
      .catch((error) => {
        throw error;
      });
  }

  /**
   * updates an entry in the database
   * @param id
   * @param entryData
   */
  public async updateEntry(id: string, entryData: DiaryEntry): Promise<void> {
    entryData.modifiedBy = this._authService.user.uID;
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

    // extract the image path from the URL
    const imagePath = decodeURIComponent(
      new URL(imageUrl).pathname.split('/o/')[1]
    );

    // create a reference to the image in the storage
    const imageRef = ref(storage, imagePath);

    // delete the image from the storage
    await deleteObject(imageRef);

    // delete the image from the realtime database entry
    const entryRef = dbRef(this.db, `/entries/${entryId}`);
    get(entryRef).then((snapshot) => {
      if (snapshot.exists()) {
        const entry = snapshot.val() as DiaryEntry;
        const imageIndex = entry.images.indexOf(imageUrl);
        if (imageIndex > -1) {
          entry.images.splice(imageIndex, 1);
          update(entryRef, { images: entry.images });
        }
      }
    });
  }

  /**
   * deletes an entry and its images from the database and the storage
   * @param entryId
   */
  public async deleteEntryAndImages(entryId: string): Promise<void> {
    const entryRef = dbRef(this.db, `/entries/${entryId}`);
    const snapshot = await get(entryRef);

    if (snapshot.exists()) {
      const entry = snapshot.val() as DiaryEntry;
      const deletePromises = [];

      if (entry.images) {
        for (const imageUrl of entry.images) {
          const imagePath = new URL(imageUrl).pathname
            .split('%2F')
            .slice(1)
            .join('/');
          const imageRef = ref(getStorage(), `images/${imagePath}`);
          deletePromises.push(deleteObject(imageRef));
        }
      }

      // Deletes all images parallelly
      await Promise.all(deletePromises);
      await remove(entryRef);
    }
  }
}
