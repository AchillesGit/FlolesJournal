import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  user = {
    email: '',
    password: ''
  };

  constructor(private authService: AuthService, private router: Router) {
    console.log('LoginComponent created');

  }

  onSubmit(): void {
    if (this.user.email && this.user.password) {
      this.authService.login(this.user.email, this.user.password)
        .then(() => {
          console.log('Login successful');
          this.router.navigate(['calendar']); // Navigieren Sie zur Calendar-Seite
        })
        .catch((error) => {
          console.error('Login failed', error);
          // Handle errors here, such as displaying a notification
        });
    }
  }
}
