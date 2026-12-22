---
tags: [concept]
status: experimental
---
# OAuth Login

Back to [[index]] · Code: `src/features/oauth/oauth.ts`, `desktop/oauthLoopback.cjs` (+ `setUpOAuth` in `desktop/main.cjs`, `preload.cjs`), `android/.../OAuthPlugin.java`, `public/oauth-callback.html` · Used by: extensions that log in to an online service, e.g. Bard ([[External Extensions]])

Extensions that log in to an online service use `beginOAuth(buildUrl)` of the host API. The app only provides the **browser capabilities**; everything about a provider (client ID, PKCE, scopes, token handling, which addresses to register) lives in the extension. Many providers accept only **https** redirect addresses and loopback ones with an IP (`http://127.0.0.1:PORT/path`, never `localhost`, no custom schemes), and the app's own address is neither in the desktop nor the Android app, so each platform brings the answer back differently:

| Where | Login page opens in | Redirect address to register | How the answer reaches the app |
| --- | --- | --- | --- |
| **Desktop app** | system browser | `http://127.0.0.1:43189/callback` | A listener on 127.0.0.1 (`startLoopback`, only while a login is open, 5 minutes at most) shows "You can close this tab" and hands the query to the page over IPC (`oauth:begin`, `open`, `wait`, `cancel`; only https pages are opened, only for our own page). When 43189 is busy another free port is used; providers following the loopback rules (RFC 8252) accept any port for a registered loopback address when the path matches (PKCE). |
| **Android app** | system browser (`OAuthPlugin.open`) | `https://jvonaesch.github.io/DungeonManager/oauth-callback.html` | That page of the web app (`public/oauth-callback.html`, deployed with the site) forwards `?code=…&state=…` to the app's deep link `io.github.jvonaesch.dungeonmanager://oauth` (intent filter in `AndroidManifest.xml`); `OAuthPlugin.handleOnNewIntent` sends it to the page as an `oauth` event. If the system closed the app while the browser was open, the login has to be started again. |
| **Web** (browser, PWA) | the same tab | the page's own address: `https://jvonaesch.github.io/DungeonManager/` (and `/latest/`), or `http://127.0.0.1:5173/` while developing | `beginOAuth` answers `null`; the extension sends the page to the provider and finishes the login when the app is opened again with `?code=…`. |

`oauthRedirectUri()` returns the fixed address of the platform (null on the web). The extension still builds the login URL itself (PKCE, `state`), so the API knows nothing about any provider.

`hostPlatform()` answers `'desktop'`, `'android'` or `'web'`, so an extension can adapt to where it runs (Bard plays music in the page only on the web, where DRM works) without looking for the app's own globals. An extension built for an older app finds it `undefined`.

Not tested on real devices when it was written: the Android deep link and the desktop listener need a try on a phone and in the packaged app.

## Related

[[Android App]] · [[Desktop App]] · [[Extension UI]]
