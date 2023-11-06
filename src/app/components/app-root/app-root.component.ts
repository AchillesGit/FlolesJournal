import { Component } from '@angular/core';

@Component({
  selector: 'app-root', // Achten Sie darauf, dass es 'app-root' ist, nicht 'app-app-root'
  template: `<router-outlet></router-outlet>`,
  styleUrls: ['./app-root.component.scss']
})
export class AppRootComponent {
  constructor() {
    console.log('AppRootComponent created');
  }
}
