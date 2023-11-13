import { Injectable } from '@angular/core';
import { Auth, signInWithEmailAndPassword, signOut } from '@angular/fire/auth';
import { uIds } from '../models/UserNameMapping';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  public user = {
    uID: '',
    name: ''
  };

  constructor(private auth: Auth) {
    this.getUser();
  }

  /**
   * logs the user in
   * @param email
   * @param password
   * @returns
   */
  public async login(email: string, password: string) {
    const logInData = await signInWithEmailAndPassword(this.auth, email, password);
    this.user.name = uIds[logInData.user?.uid as keyof typeof uIds || ""] || "";
    this.user.uID = logInData.user?.uid || "";
    return this.user;
  }

  /**
   * logs the user out
   */
  public logout() {
    return signOut(this.auth);
  }

  private async getUser() {
    const user = this.auth.currentUser;
    if (user) {
      this.user.name = uIds[user.uid as keyof typeof uIds || ""] || "";
      this.user.uID = user.uid;
    }
  }
}
