import { Component, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DiaryEntry } from 'src/app/models/DiaryEntry';
import { DiaryService } from 'src/app/services/diary.service';

@Component({
  selector: 'app-form',
  templateUrl: './form.component.html',
  styleUrls: ['./form.component.scss']
})
export class FormComponent implements OnInit {
  selectedFiles!: FileList | undefined;
  selectedFilesArray: File[] = [];
  fileObjectURLs: string[] = [];
  id: string | null = null;

  currentEntry: DiaryEntry | null = null;

  entryForm: FormGroup;

  constructor(private fb: FormBuilder, private _diaryService: DiaryService, private route: ActivatedRoute, private router: Router) {
    this.entryForm = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(100)]],
      date: ['', Validators.required],
      text: ['', [Validators.required, Validators.minLength(10)]]
    });
  }
  ngOnInit(): void {
    this.id = this.route.snapshot.paramMap.get('id');
    if (this.id) {
      this._diaryService.getEntry(this.id).subscribe((entry) => {
        if (entry) {
          this.currentEntry = entry;
          const entryDataForForm = {
            title: entry.title,
            date: entry.date.toISOString().substring(0, 10),
            text: entry.text
          };
          this.entryForm.patchValue(entryDataForForm);
        }
      });
    }
  }

  onSubmit() {
    if (this.entryForm.valid) {
      // Beginnen Sie mit dem Hochladen der Bilder, falls vorhanden
      const imageUploadPromises = this.selectedFiles ?
        Array.from(this.selectedFiles).map(file => this._diaryService.uploadImage(file)) :
        [];

      Promise.all(imageUploadPromises).then((imageUrls) => {
        // Konstruieren des Eintragsdaten-Objekts
        const entryData: any = {
          title: this.entryForm.value.title,
          date: this.entryForm.value.date, // Konvertierung in ein Date-Objekt
          text: this.entryForm.value.text,
          images: imageUrls // Hinzufügen der Bild-URLs zum Eintrag
        };

        // Wenn es vorhandene Bilder gibt, fügen Sie diese den neuen hinzu
        if (this.currentEntry?.images) {
          entryData.images = [...this.currentEntry.images, ...entryData.images];
        }

        if (this.id) {
          // Aktualisieren Sie den bestehenden Eintrag, wenn eine ID vorhanden ist
          this._diaryService.updateEntry(this.id, entryData).then(() => {
            console.log('Eintrag aktualisiert');
            // Weiterleitung oder Anzeigen einer Bestätigungsnachricht
            this.router.navigate(['/entries', this.id]); // Optional: Umleitung zur Detailansicht
          }).catch(error => {
            console.error('Fehler beim Aktualisieren des Eintrags', error);
          });
        } else {
          // Erstellen Sie einen neuen Eintrag, wenn keine ID vorhanden ist
          this._diaryService.createEntry(entryData).then((ref: any) => {
            // console.log('Eintrag erstellt', ref.key);
            // Weiterleitung oder Anzeigen einer Bestätigungsnachricht
            this.entryForm.reset();
            this.selectedFiles = undefined; // Setzen Sie die ausgewählten Dateien zurück
          }).catch(error => {
            console.error('Fehler beim Erstellen des Eintrags', error);
          });
        }
      }).catch(error => {
        console.error('Fehler beim Hochladen der Bilder', error);
      });
    }
  }



  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.selectedFiles = input.files;
      this.selectedFilesArray = Array.from(input.files);
      this.fileObjectURLs = this.selectedFilesArray.map(file => URL.createObjectURL(file));
    }
  }

  removeExistingImage(index: number): void {
    if (this.currentEntry?.images && this.currentEntry.id) {
      // Entfernen Sie das Bild aus dem Array
      const removedImage = this.currentEntry.images.splice(index, 1)[0];

      // Rufen Sie eine Methode auf dem Service auf, um das Bild in der Datenbank zu entfernen
      this._diaryService.removeImage(this.currentEntry.id, removedImage).then(() => {
        console.log('Bild erfolgreich entfernt');
        // Hier könnten Sie zusätzliche Aktionen durchführen, wie das Aktualisieren der Ansicht
      }).catch(error => {
        console.error('Fehler beim Entfernen des Bildes', error);
        // Fügen Sie das Bild wieder zum Array hinzu, wenn das Entfernen fehlschlägt
        if (this.currentEntry) {
          this.currentEntry.images.splice(index, 0, removedImage);
        }
      });
    }
  }


  removeSelectedImage(index: number): void {
    this.selectedFilesArray.splice(index, 1);
    this.fileObjectURLs.splice(index, 1);
    // Wenn Sie die FileList auch aktualisieren müssen, müssten Sie hier zusätzliche Logik einbauen.
  }

  cancel() {
    this.router.navigate(['/calendar']);
  }
}
