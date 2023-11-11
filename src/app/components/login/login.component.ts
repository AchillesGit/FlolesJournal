import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';
import { ErrorService } from 'src/app/services/error.service';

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
    private router: Router) { }

  /**
   * Logs in the user.
   * If the login is successful, the user is redirected to the calendar page.
   * If the login fails, an error message is displayed.
   */
  public onSubmit(): void {
    if (this.user.email && this.user.password) {
      this.authService.login(this.user.email, this.user.password)
        .then(() => {
          console.log('Login successful');
          this.toggleFullscreen();
          this.router.navigate(['calendar']);
        })
        .catch((error) => {
          this._errorService.setError(error);
          console.error('Login failed', error);
        });
    }
  }

  /**
   * Toggles the fullscreen mode.
   */
  public toggleFullscreen(): void {
    let elem = document.documentElement;
    if (!document.fullscreenElement) {
      if (elem.requestFullscreen) {
        elem.requestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  }
}
