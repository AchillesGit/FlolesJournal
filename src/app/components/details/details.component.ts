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
  public entry: DiaryEntry = {} as DiaryEntry;

  constructor(private route: ActivatedRoute, private _diaryService: DiaryService, private router: Router) { }

  ngOnInit() {
    const entryId = this.route.snapshot.paramMap.get('id');
    if (entryId) {
      this._diaryService.getEntry(entryId).subscribe((entry) => {
        console.log(entry);
        this.entry = entry || {} as DiaryEntry;
      });
    }
  }

  editEntry() {
    const entry = this.entry;
    this.router.navigate(['/form', this.entry.id]);
  }

  cancel() {
    this.router.navigate(['/calendar']);
  }
}
