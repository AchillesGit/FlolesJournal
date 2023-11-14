import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DiaryEntry } from 'src/app/models/DiaryEntry';
import { DiaryService } from 'src/app/services/diary.service';
import { ErrorService } from 'src/app/services/error.service';
import { LoadingService } from 'src/app/services/loading.service';

@Component({
  selector: 'app-details',
  templateUrl: './details.component.html',
  styleUrls: ['./details.component.scss']
})
export class DetailsComponent implements OnInit {
  /** The diary entry that is currently being displayed. */
  public entry: DiaryEntry = {} as DiaryEntry;

  /** The index of the currently displayed image. */
  public currentIndex: number = 0;

  constructor(
    private _diaryService: DiaryService,
    private _errorService: ErrorService,
    private _loadingService: LoadingService,
    private route: ActivatedRoute,
    private router: Router) { }

  /**
   * Loads the diary entry from the database.
   */
  public async ngOnInit() {
    const entryId = this.route.snapshot.paramMap.get('id');
    if (entryId) {
      try {
        this._loadingService.loading$.next(true);
        const entry = await this._diaryService.getEntry(entryId);
        this.entry = entry || {} as DiaryEntry;
      } catch (error) {
        console.error(error);
        this._errorService.setError(error);
      } finally {
        this._loadingService.loading$.next(false);
      }
    }
  }

  /**
   * Shows the next image in the image gallery.
   * If the last image is currently displayed, the first image will be shown.
   */
  public showNext(): void {
    if (this.entry.images && this.currentIndex < this.entry.images.length - 1) {
      this.currentIndex++;
    } else {
      this.currentIndex = 0;
    }
  }

  /**
   * Shows the previous image in the image gallery.
   * If the first image is currently displayed, the last image will be shown.
   */
  public showPrevious(): void {
    if (this.entry.images && this.currentIndex > 0) {
      this.currentIndex--;
    } else {
      this.currentIndex = this.entry.images ? this.entry.images.length - 1 : 0;
    }
  }

  /**
   * Navigates to the edit form.
   */
  public editEntry(): void {
    this.router.navigate(['/form', this.entry.id]);
  }

  /**
   * Navigate back to the calendar.
   */
  public cancel(): void {
    this.router.navigate(['/calendar']);
  }

  /**
   * Transforms the given text to HTML.
   */
  public transformTextToHtml(text: string): string {
    if (!text) return text;
    return text.replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br>');
  }

  /**
   * Deletes the currently displayed entry from the database.
   */
  public async deleteEntry(): Promise<void> {
    if (confirm('Are you sure you want to delete this entry?') && this.entry.id) {
      try {
        this._loadingService.loading$.next(true);
        await this._diaryService.deleteEntryAndImages(this.entry.id);
        this.router.navigate(['/calendar']);
      } catch (error) {
        console.error(error);
        this._errorService.setError(error);
      } finally {
        this._loadingService.loading$.next(false);
      }
    }
  }

}
