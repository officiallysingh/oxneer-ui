/** The browser took the sign-in but sends no session back: it does not keep the API's cookie. */
export class SessionNotKept extends Error {
  constructor() {
    super('You signed in, but this browser did not keep the session. Allow cookies and try again.');
    this.name = 'SessionNotKept';
  }
}
