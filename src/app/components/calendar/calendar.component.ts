import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { DiaryEntry } from 'src/app/models/DiaryEntry';
import { DiaryService } from 'src/app/services/diary.service';
import { ErrorService } from 'src/app/services/error.service';
import { LoadingService } from 'src/app/services/loading.service';
import { YearViewService } from 'src/app/services/year-view.service';

@Component({
  selector: 'app-calendar',
  templateUrl: './calendar.component.html',
  styleUrls: ['./calendar.component.scss'],
})
export class CalendarComponent implements OnInit {
  public years: number[] = this._yearViewService.years;
  public selectedYear!: number;

  /**
   * contains the entries grouped by month
   */
  public entriesGroupedByMonth: { [key: string]: DiaryEntry[] } = {};

  constructor(
    private _diaryService: DiaryService,
    private _errorService: ErrorService,
    private _loadingService: LoadingService,
    private _yearViewService: YearViewService,
    private router: Router
  ) {
    this._yearViewService.selectedYear$.subscribe((year) => {
      this.selectedYear = year;
    });
  }

  async ngOnInit() {
    await this.loadEntries(this.selectedYear);
  }

  public async selectYear(year: number): Promise<void> {
    this._yearViewService.setSelectedYear(year);
    await this.loadEntries(this.selectedYear);
  }

  /**
   * loads the entries from the database and groups them by month
   */
  private async loadEntries(year: number) {
    try {
      this._loadingService.loading$.next(true);
      const entries = await this._diaryService.getEntries(year);
      this.entriesGroupedByMonth = this.groupEntriesByMonth(entries);
    } catch (error: Error | any) {
      this._errorService.setError(error);
      console.error(error);
    } finally {
      this._loadingService.loading$.next(false);
    }
  }

  /**
   * @returns an array of all months in which entries exist
   */
  public getMonths(): string[] {
    return Object.keys(this.entriesGroupedByMonth);
  }

  /**
   * groups the entries by month
   * @param entries
   * @returns
   * @example 'YYYY-MM': [entry1, entry2, entry3]
   */
  private groupEntriesByMonth(entries: DiaryEntry[]): {
    [key: string]: DiaryEntry[];
  } {
    // sort entries by date reverse
    entries.sort((a, b) => b.date.getTime() - a.date.getTime());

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
   * Gets the image path for a given month.
   * @param monthKey 'YYYY-MM'
   * @returns The path to the image.
   */
  public getImagePathForMonth(monthKey: string): string {
    const monthNumber = monthKey.split('-')[1]; // 'YYYY-MM' -> ['YYYY', 'MM']
    return `assets/${monthNumber}.PNG`;
  }

  /**
   * opens the details page for the given entry
   * @param entryId
   */
  public openDetails(entryId: string = '') {
    this.router.navigate(['/entries', entryId]);
  }

  /**
   * navigates to the form page
   */
  public newEntry() {
    this.router.navigate(['/form']);
  }

  /**
   * returns the name of the given month in german
   * @param month 'YYYY-MM'
   * @returns the name of the given month in german
   */
  public getMonthName(month: string): string {
    const monthNumber = month.split('-')[1];
    const monthName = new Date(2000, Number(monthNumber) - 1, 1).toLocaleString(
      'de-DE',
      { month: 'long' }
    );
    return monthName;
  }
}
