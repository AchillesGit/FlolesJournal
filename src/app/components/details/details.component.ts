import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DiaryEntry } from 'src/app/models/DiaryEntry';
import { DiaryService } from 'src/app/services/diary.service';

@Component({
  selector: 'app-details',
  templateUrl: './details.component.html',
  styleUrls: ['./details.component.scss']
})
export class DetailsComponent {
  /** The diary entry that is currently being displayed. */
  public entry: DiaryEntry = {} as DiaryEntry;

  constructor(
    private route: ActivatedRoute,
    private _diaryService: DiaryService,
    private router: Router) { }

  /**
   * Loads the diary entry from the database.
   */
  public async ngOnInit() {
    const entryId = this.route.snapshot.paramMap.get('id');
    if (entryId) {
      try {
        const entry = await this._diaryService.getEntry(entryId)
        this.entry = entry || {} as DiaryEntry;
      } catch (error) {
        // TODO: Show error message.
        console.error(error);
      }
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
}
