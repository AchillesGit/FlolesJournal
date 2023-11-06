import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { Auth } from '@angular/fire/auth';
import { map, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {
  constructor(private auth: Auth, private router: Router) { }

  canActivate(): Observable<boolean> {
    console.log('AuthGuard#canActivate called');

    return new Observable(subscriber => {
      const unsubscribe = this.auth.onAuthStateChanged(user => {
        unsubscribe(); // Unsubscribe once we get the user data to prevent memory leaks
        const isLoggedIn = !!user;
        console.log('AuthGuard#canActivate isLoggedIn', isLoggedIn);

        if (!isLoggedIn) {
          this.router.navigate(['/login']).then(() => {
            subscriber.next(false);
            subscriber.complete();
          });
        } else {
          subscriber.next(true);
          subscriber.complete();
        }
      });
    });
  }
}
