# Browser storage

Every key laneway-ui keeps in `localStorage` or `sessionStorage`, and what happens to it when a session ends. A new key goes in this table in the same diff.

`endBrowserSession()` in `src/lib/auth/browser-state.ts` runs on every way a session ends in this browser: sign-out, ending this device's session, sign out everywhere, Leave Laneway, confirming a delete link, a password reset or email change undo, a sign-out heard from another tab, and a refresh 401. It calls `clearBrowserState()`, which removes the keys marked "cleared" and starts a new Faro session. Then it writes `lnw:kicked`, or removes it when this tab ended the session itself.

A new key joins `clearBrowserState()`, or its own file says why it survives sign-out.

| Key                      | Storage | Holds                                                                                  | At a session end                                                                                                                        |
| ------------------------ | ------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `laneway:last-workspace` | local   | the workspace id `/w/<id>` last loaded                                                 | cleared                                                                                                                                 |
| `laneway:copy-jobs-seen` | local   | ids of finished copies the user already saw                                            | cleared                                                                                                                                 |
| `lnw:pending-signup`     | session | the email a sign-up just used                                                          | cleared, and also on verification, any sign-in in the tab, and each signed-in page load                                                 |
| `lnw:invited-email`      | session | the address an invite went to, kept for the trip to Google                             | cleared, and also when a sign-up finishes, on any sign-in in the tab, on each signed-in page load, and on "Carry on without the invite" |
| `lnw:google-started`     | session | that the user went to Google to sign in                                                | cleared, and also on the sign-in page, on any sign-in in the tab, and on each signed-in page load                                       |
| `lnw:google-confirm-for` | session | which form asked to confirm with Google, never anything typed                          | cleared                                                                                                                                 |
| `lnw:refreshed-at`       | local   | when a refresh, password sign-in, verification, or Google sign-up last set the cookies | kept: a time only, and other tabs read it to skip a refresh they don't need                                                             |
| `lnw:kicked`             | session | why the tab was signed out                                                             | written last by `endBrowserSession()`, and removed by the sign-in notice or a signed-in page load                                       |
| `lnw:lost-changes`       | session | changes that didn't save, with their owner's user id                                   | kept, shown only if the same user signs back in within 10 minutes, dropped for anyone else                                              |

A Google sign-in comes back as a redirect, so the sign-in form never sees it succeed. `signedInPageLoaded()` in `src/lib/auth/session-ended.ts` runs when a signed-in page loads, and removes `lnw:pending-signup`, `lnw:invited-email`, `lnw:kicked`, and `lnw:google-started` there. If `lnw:google-started` was set, it also tells the other tabs to reload, as a password sign-in does.

Faro keeps its own random session id in `sessionStorage`. The UI holds no service worker, IndexedDB, or Cache Storage, and laneway-api sends `Cache-Control: no-store`, so no board data sits on disk. The query cache lives in memory, and every session end clears it.

Page state isn't storage, but it outlives a session too. Next hides a page the user leaves instead of unmounting it, so the page keeps what they typed. Sign-in and a sign-out in this tab call `location.replace()`, which loads a new document and drops those pages. A tab kicked out by a 401 or by another tab keeps its hidden pages until someone signs in, because writes still in flight record themselves in `lnw:lost-changes`.

laneway-api's [data protection records](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/security/data-protection.md) describe what the browser keeps. A change to this table that stores personal data goes there too.
