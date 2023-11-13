import { Component, Input } from '@angular/core';
import { ErrorService } from 'src/app/services/error.service';

@Component({
  selector: 'app-error',
  templateUrl: './error.component.html',
  styleUrls: ['./error.component.scss']
})
export class ErrorComponent {
  @Input() error: any;



  constructor(private _errorService: ErrorService) {
  }

  /**
   * Resets the error message.
   */
  public resetError(): void {
    this._errorService.setError(null);
  }
}
