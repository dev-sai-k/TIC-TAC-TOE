# Tic Tac Toe Arcade

A lightweight, responsive Tic Tac Toe platform built with vanilla HTML, CSS and JavaScript. The original indigo, rose and sky-blue visual identity and animated SVG marks are retained.

## Game modes

- **VS Computer:** Easy random play, Medium mixed play, Hard tactical play, and Impossible minimax with alpha-beta pruning. Choose X or O.
- **Local Multiplayer:** Two people share a device, with optional names and a persistent scoreboard.
- **Online Multiplayer:** Private six-digit Firebase rooms, invitation links, anonymous player identity, turn-checked real-time moves, presence, saved scores, and mutual rematch requests.

Themes, sound preference, AI settings, names and local scores are saved in `localStorage`. The app shell is cached by a service worker for offline play after first load. Online play requires a network connection and Firebase configuration.

## Run locally

Computer and Local Multiplayer also work if you open `index.html` directly. For Firebase Online Multiplayer and service worker caching, serve the repository root over HTTP or deploy it to HTTPS:

```sh
python -m http.server 4173
```

Open <http://localhost:4173>. Computer and local multiplayer do not load or contact Firebase.

## Configure Firebase for online play

1. Create a Firebase project in the [Firebase console](https://console.firebase.google.com/) using the no-cost Spark plan.
2. In **Project settings → General**, register a Web app and copy its web configuration into `firebase-config.js` (replace each `YOUR_…` value). These are public client identifiers, not service credentials. Never put a service account key in this repository.
3. In **Authentication → Sign-in method**, enable **Anonymous** authentication.
4. Create a **Realtime Database** in a region of your choice. Copy its exact URL into `databaseURL` in `firebase-config.js` (the URL may end in `-default-rtdb.firebaseio.com` or use a regional host).
5. Publish the rules without using the console editor: install [Node.js LTS](https://nodejs.org/), open PowerShell in this repository folder, and run:

   ```powershell
   npm install --global firebase-tools
   firebase login
   firebase deploy --only database
   ```

   `firebase.json` points the CLI at [`database.rules.json`](database.rules.json), and `.firebaserc` selects project `tic-tac-toe-sai`. If your Firebase project has a different project ID, update `.firebaserc` first. The deploy command validates the rules before publishing; if it reports an error, do not replace them with public read/write rules.
6. In **Authentication → Settings → Authorized domains**, ensure the GitHub Pages hostname is listed (and `localhost` for local testing).
7. Commit the completed public web config and publish the repository root with **GitHub Pages → Deploy from a branch → main → /(root)**. Firebase's web config is designed to be public; Realtime Database security rules provide access control.

Online room records expire after six hours. Their expiry is enforced for joining and moves. Realtime Database does not provide automatic TTL deletion, so expired room records can be removed periodically from the Firebase console if storage cleanup is desired. No scheduled backend or paid service is required.

## GitHub Pages and offline use

The app is static and deploys from the repository root. `sw.js` caches the HTML, stylesheet, game script, config file and manifest. The first visit must load online to install the service worker; subsequent visits can play VS Computer and Local Multiplayer without a connection. Firebase online play remains network dependent.

## Security and online play notes

- Anonymous Auth assigns a silent Firebase UID; there is no player login or registration UI.
- Six-digit room codes are private invitations, not identity credentials. Share the room link only with the intended opponent.
- Rules bind each move to a room member, the correct X/O turn, the next move index, an empty square and a non-expired room. Room moves cannot be overwritten or deleted by clients.
- Scores and player names are writable by a room member so both clients can sync game results; a room member can therefore alter their own room's scoreboard. Never use this casual game scoreboard as a trusted ranking or prize system.
- The browser SDK config has no secrets. Restrict usage with Firebase rules and monitor quota in the console.

## Controls and accessibility

All controls are keyboard reachable. During a game, number keys **1–9** target the matching board cell. The board uses labeled buttons and live status text; reduced-motion preferences are respected. Fullscreen is enabled where the browser supports it.
