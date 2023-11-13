import { Component, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DiaryEntry } from 'src/app/models/DiaryEntry';
import { DiaryService } from 'src/app/services/diary.service';
import { ErrorService } from 'src/app/services/error.service';

@Component({
  selector: 'app-form',
  templateUrl: './form.component.html',
  styleUrls: ['./form.component.scss']
})
export class FormComponent implements OnInit {

  // Holds the list of files selected by the user.
  selectedFiles!: FileList | undefined;
  // An array representation of the selected files for easier manipulation.
  selectedFilesArray: File[] = [];
  // Array of object URLs for displaying previews of the selected images.
  fileObjectURLs: string[] = [];
  // The ID of the current diary entry, if editing an existing one.
  id: string | null = null;
  // The diary entry currently being edited, if applicable.
  currentEntry: DiaryEntry | null = null;
  // FormGroup to manage the form controls and validation.
  entryForm: FormGroup;

  constructor(
    private _diaryService: DiaryService,
    private _errorService: ErrorService,
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router) {
    this.entryForm = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(100)]],
      date: ['', Validators.required],
      text: ['', [Validators.required, Validators.minLength(10)]]
    });
  }

  async ngOnInit(): Promise<void> {
    this.id = this.route.snapshot.paramMap.get('id');
    if (this.id) {
      await this.loadEntry(this.id);
    }
  }

  /**
   * Loads an entry from the database and sets the form values.
   * @param id The ID of the entry that should be loaded.
   */
  private async loadEntry(id: string): Promise<void> {
    try {
      const entry = await this._diaryService.getEntry(id);
      if (entry) {
        this.currentEntry = entry;
        const entryDataForForm = {
          title: entry.title,
          date: entry.date.toISOString().substring(0, 10),
          text: entry.text
        };
        this.entryForm.patchValue(entryDataForForm);
      }
    } catch (error) {
      console.error(error);
      this._errorService.setError(error);
    }
  }

  /**
   * Creates or updates an entry in the database.
   * If there are images, they are uploaded first.
   * After that, the entry is created or updated.
   * If the entry is updated, the images are merged with the existing ones.
   * Finally, the user is redirected to the details page.
   */
  public async onSubmit(): Promise<void> {
    if (this.entryForm.valid) {
      const entryData: any = {
        title: this.entryForm.value.title,
        date: this.entryForm.value.date,
        text: this.entryForm.value.text,
        images: this.currentEntry?.images || []
      };

      // update or create the entry
      let entryId: string;
      if (this.id) {
        await this._diaryService.updateEntry(this.id, entryData);
        entryId = this.id;
      } else {
        entryId = await this._diaryService.createEntry(entryData);
        this.entryForm.reset();
      }

      // upload the images if there are any
      if (this.selectedFiles && this.selectedFiles.length > 0 && entryId !== '') {
        try {
          const imageUploadPromises = Array.from(this.selectedFiles).map(file => this._diaryService.uploadImage(file));
          const imageUrls = await Promise.all(imageUploadPromises);

          // merge the existing images with the new ones
          entryData.images = [...entryData.images, ...imageUrls];

          // update the entry with the new images
          await this._diaryService.updateEntry(entryId, entryData);
        } catch (error) {
          console.error('Fehler beim Hochladen der Bilder', error);
          this._errorService.setError(error);

          // delete the entry or reset it to its previous state
          if (this.id && this.currentEntry) {
            await this._diaryService.updateEntry(this.id, this.currentEntry);
          } else {
            await this._diaryService.deleteEntryAndImages(entryId);
          }

          return;
        }
      }

      this.router.navigate(['/entries', entryId]);
    }
  }


  /**
   * Gets called when the user selects files in the file input.
   * Maps the files to an array of object URLs.
   * @param event
   */
  public onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.selectedFiles = input.files;
      this.selectedFilesArray = Array.from(input.files);
      this.fileObjectURLs = this.selectedFilesArray.map(file => URL.createObjectURL(file));
    }
  }

  /**
   * Triggers the file input to open the file selection dialog.
   */
  public triggerFileSelect(event: Event): void {
    event.preventDefault();
    const fileInput: HTMLElement = document.getElementById('newImages') as HTMLElement;
    fileInput.click();
  }

  /**
   * Removes an image from the current entry.
   * If the image could not be removed from the storage, it is added back to the array.
   * @param index The index of the image that should be removed.
   */
  public async removeExistingImage(index: number): Promise<void> {
    if (this.currentEntry?.images && this.currentEntry.id) {
      const removedImage = this.currentEntry.images.splice(index, 1)[0];
      try {
        await this._diaryService.removeImage(this.currentEntry.id, removedImage)
      } catch (error) {
        console.error('Fehler beim Löschen des Bildes', error);
        this._errorService.setError(error);
        // add the image back to the array if it could not be removed
        if (this.currentEntry) {
          this.currentEntry.images.splice(index, 0, removedImage);
        }
      }
    }
  }

  /**
   * removes an image from the selected files array
   * @param index
   */
  public removeSelectedImage(index: number): void {
    this.selectedFilesArray.splice(index, 1);
    this.fileObjectURLs.splice(index, 1);
  }

  /**
   * navigates back to the details page
   */
  public cancel(): void {
    this.router.navigate(['/calendar']);
  }
}
