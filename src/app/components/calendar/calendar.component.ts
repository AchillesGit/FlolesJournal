import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { DiaryEntry } from 'src/app/models/DiaryEntry';
import { DiaryService } from 'src/app/services/diary.service';

@Component({
  selector: 'app-calendar',
  templateUrl: './calendar.component.html',
  styleUrls: ['./calendar.component.scss']
})
export class CalendarComponent implements OnInit {
  /**
   * contains the entries grouped by month
   */
  entriesGroupedByMonth: { [key: string]: DiaryEntry[] } = {};

  constructor(
    private _diaryService: DiaryService,
    private router: Router
  ) { }

  async ngOnInit() {
    await this.loadEntries();
  }

  /**
   * loads the entries from the database and groups them by month
   */
  private async loadEntries() {
    try {
      const entries = await this._diaryService.getEntries();
      this.entriesGroupedByMonth = this.groupEntriesByMonth(entries);
    } catch (error) {
      // TODO: show error message
      console.error(error);
    }
  }

  /**
  * @returns an array of all months in which entries exist
  */
  public getMonths(): string[] {
    console.log(Object.keys(this.entriesGroupedByMonth));

    return Object.keys(this.entriesGroupedByMonth);
  }

  /**
   * groups the entries by month
   * @param entries
   * @returns
   * @example 'YYYY-MM': [entry1, entry2, entry3]
   */
  private groupEntriesByMonth(entries: DiaryEntry[]): { [key: string]: DiaryEntry[] } {
    return entries.reduce((acc, entry) => {
      // Wir formatieren das Datum in einen String "YYYY-MM"
      const monthKey = entry.date.toISOString().substring(0, 7);
      if (!acc[monthKey]) {
        acc[monthKey] = [];
      }
      acc[monthKey].push(entry);
      return acc;
    }, {} as { [key: string]: DiaryEntry[] });
  }

  /**
   * Turns "YYYY-MM" into "Month YYYY
   * @param dateString 'YYYY-MM'
   */
  public formatMonthYear(dateString: string): string {
    const date = new Date(dateString);
    const month = date.toLocaleString('de-DE', { month: 'long' });
    return `${month} ${date.getFullYear()}`;
  }

  /**
   * Gets the image path for a given month.
   * @param monthKey 'YYYY-MM'
   * @returns The path to the image.
   */
  public getImagePathForMonth(monthKey: string): string {
    const monthNumber = monthKey.split('-')[1]; // 'YYYY-MM' -> ['YYYY', 'MM']
    return `assets/${monthNumber}.png`;
  }

  /**
   * opens the details page for the given entry
   * @param entryId
   */
  public openDetails(entryId: string = "") {
    this.router.navigate(['/entries', entryId]);
  }

  /**
   * navigates to the form page
   */
  public newEntry() {
    this.router.navigate(['/form']);
  }
}
