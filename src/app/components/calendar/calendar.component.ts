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
  entriesGroupedByMonth: { [key: string]: DiaryEntry[] } = {};

  constructor(private diaryService: DiaryService, private router: Router) { }

  ngOnInit() {
    this.diaryService.getEntries().subscribe((entries) => {
      this.entriesGroupedByMonth = this.groupEntriesByMonth(entries);
      console.log(entries);

    });
  }

  groupEntriesByMonth(entries: DiaryEntry[]): { [key: string]: DiaryEntry[] } {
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

  getMonths(): string[] {
    return Object.keys(this.entriesGroupedByMonth);
  }


  openDetails(entryId: string = "") {
    this.router.navigate(['/entries', entryId]);
  }
  newEntry() {
    this.router.navigate(['/form']);
  }
}
