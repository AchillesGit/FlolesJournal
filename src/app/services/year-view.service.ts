import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, from } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class YearViewService {
  // the selected year as a BehaviorSubject
  private selectedYear = new BehaviorSubject<number>(new Date().getFullYear());
  // the selected year
  public selectedYear$ = this.selectedYear.asObservable();
  // the year the calendar starts with
  private startYear = 2023;
  // contains the years from the start year to the current year
  public years: number[];

  constructor() {
    this.years = new Array(new Date().getFullYear() - this.startYear + 1)
      .fill(0)
      .map((_, i) => this.startYear + i)
      .reverse();
  }
  /**
   * sets the selected year
   * @param year the year to set as the selected year
   */
  setSelectedYear(year: number): void {
    this.selectedYear.next(year);
  }
}
