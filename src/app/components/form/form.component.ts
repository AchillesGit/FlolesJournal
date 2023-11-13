import { Component, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DiaryEntry } from 'src/app/models/DiaryEntry';
import { DiaryService } from 'src/app/services/diary.service';
import { ErrorService } from 'src/app/services/error.service';
import { LoadingService } from 'src/app/services/loading.service';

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
    private _loadingService: LoadingService,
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
      this._loadingService.show();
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
    } finally {
      this._loadingService.hide();
    }
  }

  /**
   * Creates or updates a diary entry.
   * @returns true if the form is valid, false otherwise
   */
  public async onSubmit(): Promise<void> {
    if (!this.entryForm.valid) return;

    let entryId = '';
    const entryData: any = this.getEntryData();

    try {
      this._loadingService.show();
      entryId = await this.createOrUpdateEntry(entryData);
    } catch (error) {
      console.error(error);
      this._errorService.setError(error);
      return;
    } finally {
      this._loadingService.hide();
    }

    if (!this.selectedFiles || !this.selectedFiles.length) {
      this.finalizeSubmission(entryId);
      return;
    }

    try {
      this._loadingService.show();
      await this.uploadImagesAndSaveEntry(entryId, entryData);
    } catch (error) {
      await this.handleImageUploadError(error, entryId);
    } finally {
      this.finalizeSubmission(entryId);
      this._loadingService.hide();
    }
  }

  /**
   * Gets the data from the form and returns it as an object.
   * @returns An object containing the data from the form.
   */
  private getEntryData(): any {
    return {
      title: this.entryForm.value.title,
      date: this.entryForm.value.date,
      text: this.entryForm.value.text,
      images: this.currentEntry?.images || []
    };
  }

  /**
   * Creates or updates a diary entry.
   * @param entryData
   * @returns The ID of the created or updated entry.
   */
  private async createOrUpdateEntry(entryData: any): Promise<string> {
    if (this.id) {
      await this._diaryService.updateEntry(this.id, entryData);
      return this.id;
    } else {
      this.entryForm.reset();
      return await this._diaryService.createEntry(entryData);
    }
  }

  /**
   * Uploads the selected images and saves the entry.
   * @param entryId
   * @param entryData
   */
  private async uploadImagesAndSaveEntry(entryId: string, entryData: any): Promise<void> {
    const imageUploadPromises = this.selectedFiles ? Array.from(this.selectedFiles).map(file => this._diaryService.uploadImage(file)) : [];
    const imageUrls = await Promise.all(imageUploadPromises);
    entryData.images = [...entryData.images, ...imageUrls];
    await this._diaryService.updateEntry(entryId, entryData);
  }

  /**
   * Handles errors that occur during image upload.
   * @param error
   * @param entryId
   */
  private async handleImageUploadError(error: any, entryId: string): Promise<void> {
    console.error('Fehler beim Hochladen der Bilder', error);
    this._errorService.setError(error);

    if (!this.id) {
      await this._diaryService.deleteEntryAndImages(entryId);
    }
  }

  /**
   * Resets the form and navigates to the details page of the created or updated entry.
   * @param entryId
   */
  private finalizeSubmission(entryId: string): void {
    this.entryForm.reset();
    this.router.navigate(['/entries', entryId]);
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
      } finally {
        this._loadingService.hide();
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
