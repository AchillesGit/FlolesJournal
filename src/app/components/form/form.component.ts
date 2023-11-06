import { Component, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { DiaryEntry } from 'src/app/models/DiaryEntry';
import { DiaryService } from 'src/app/services/diary.service';

@Component({
  selector: 'app-form',
  templateUrl: './form.component.html',
  styleUrls: ['./form.component.scss']
})
export class FormComponent implements OnInit {
  selectedFiles!: FileList;
  id: string | null = null;

  currentEntry: DiaryEntry | null = null;

  entryForm: FormGroup;

  constructor(private fb: FormBuilder, private _diaryService: DiaryService, private route: ActivatedRoute) {
    this.entryForm = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(100)]],
      date: ['', Validators.required],
      images: ['', Validators.required],
      text: ['', [Validators.required, Validators.minLength(10)]]
    });
  }
  ngOnInit(): void {
    this.id = this.route.snapshot.paramMap.get('id');
    if (this.id) {
      this._diaryService.getEntry(this.id).subscribe((entry) => {
        if (entry) {
          this.currentEntry = entry;
          this.entryForm.patchValue(entry);
        }
      });
    }
  }

  onSubmit() {
    if (this.entryForm.valid) {
      const imageUploadPromises = [];
      if (this.selectedFiles) {
        // Sammeln Sie alle Promises für das Hochladen von Bildern
        for (let i = 0; i < this.selectedFiles.length; i++) {
          const imageFile = this.selectedFiles[i];
          imageUploadPromises.push(this._diaryService.uploadImage(imageFile));
        }
      }

      Promise.all(imageUploadPromises).then((imageUrls) => {
        // Jetzt haben Sie alle URLs und können den Tagebucheintrag erstellen
        const entryData: DiaryEntry = {
          title: this.entryForm.value.title,
          date: this.entryForm.value.date, // Konvertierung in ein Date-Objekt
          images: imageUrls, // Verwenden Sie die gesammelten URLs
          text: this.entryForm.value.text
        };
        console.log(entryData);

        if (this.currentEntry?.id) {
          // Aktualisieren des bestehenden Eintrags
          this._diaryService.updateEntry(this.currentEntry.id, entryData).then(() => {
            console.log('Eintrag aktualisiert');
            // Weiterleitung oder Anzeigen einer Bestätigungsnachricht
          }).catch(console.error);
        } else {
          // Fügen Sie die neuen Bild-URLs hinzu
          entryData.images = entryData.images.concat(imageUrls);
          // Erstellen eines neuen Eintrags
          this._diaryService.createEntry(entryData).then(() => {
            console.log('Eintrag erstellt');
            // Weiterleitung oder Anzeigen einer Bestätigungsnachricht
          }).catch(console.error);
        }
      }).catch(console.error);
    }
  }

  onFileSelected(event: any) {
    this.selectedFiles = event.target.files;
  }
}
