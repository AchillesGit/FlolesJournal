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
   * @example November 2020: [entry1, entry2, entry3]
   */
  private groupEntriesByMonth(entries: DiaryEntry[]): { [key: string]: DiaryEntry[] } {
    const sortedEntries = entries.sort((a, b) => b.date.getTime() - a.date.getTime());
    return sortedEntries.reduce((acc, entry) => {
      const month = entry.date.toLocaleString('default', { month: 'long', year: 'numeric' });
      if (!acc[month]) {
        acc[month] = [];
      }
      acc[month].push(entry);
      return acc;
    }, {} as { [key: string]: DiaryEntry[] });
  }

  /**
   * Gets the image path for a given month.
   * @param monthName The full name of the month (e.g., 'January').
   * @returns The path to the image.
   */
  public getImagePathForMonth(monthName: string): string {
    console.log(monthName + " 1");

    const monthNumber = new Date(monthName + " 1").getMonth() + 1;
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
