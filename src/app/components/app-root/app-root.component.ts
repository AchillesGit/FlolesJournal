import { Component, OnInit } from '@angular/core';
import { ErrorService } from 'src/app/services/error.service';
import { LoadingService } from 'src/app/services/loading.service';

@Component({
  selector: 'app-root', // Achten Sie darauf, dass es 'app-root' ist, nicht 'app-app-root'
  templateUrl: './app-root.component.html',
  styleUrls: ['./app-root.component.scss']
})
export class AppRootComponent {

  error$ = this._errorService.error$;
  loading$ = this._loadingService.loading$;

  constructor(
    private _errorService: ErrorService,
    private _loadingService: LoadingService
  ) { }

}
