import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';
import { ErrorService } from 'src/app/services/error.service';
import { LoadingService } from 'src/app/services/loading.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  /**
   * The user object that is used to store the user's email and password.
   */
  public user = {
    email: '',
    password: ''
  };

  constructor(
    private authService: AuthService,
    private _errorService: ErrorService,
    private _loadingService: LoadingService,
    private router: Router) { }

  /**
   * Logs in the user.
   * If the login is successful, the user is redirected to the calendar page.
   * If the login fails, an error message is displayed.
   */
  public async onSubmit(): Promise<void> {
    if (this.user.email && this.user.password) {
      try {
        this._loadingService.loading$.next(true);
        const logInData = await this.authService.login(this.user.email, this.user.password);
        if (logInData && logInData.name !== "" && logInData.uID !== "") {
          this.router.navigate(['calendar']);
        } else {
          throw new Error("Login failed");
        }
      } catch (error: Error | any) {
        console.error(error);
        this._errorService.setError(error);
      } finally {
        this._loadingService.loading$.next(false);
      }
    }
  }

}
