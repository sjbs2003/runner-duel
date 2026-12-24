# Runner Duel (working name)

A 1v1 endless runner. Browser client now, Kotlin Spring Boot server later.

## Screenshots
| Menu | Race a friend | Barrier ahead | Boost pad |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/menu.png" width="200" alt="Main menu"> | <img src="docs/screenshots/race.png" width="200" alt="Two runners racing"> | <img src="docs/screenshots/barrier.png" width="200" alt="Runner facing a barrier and cars"> | <img src="docs/screenshots/boost-pad.png" width="200" alt="Green speed pad on the road"> |

## Run it
    cd server && ./gradlew bootRun
Open http://localhost:8080 on this Mac, or `http://<mac-ip>:8080` on a phone on the same Wi-Fi
(find the IP with `ipconfig getifaddr en0`). Server tests: `./gradlew test`.
Rule tests: /tests.html. Needs internet to load Three.js.

## Design
    main.js  ──> input.js   keys and swipes to actions
       │    ──> view.js    draws a run (only file that knows Three.js)
       └──> run.js         rules: move, jump, slide, crash
              └──> track.js    obstacles from a seed ──> config.js

    view.js ──> models/   runner, cars and plants, scenery, textures (all built in code)

- The same seed gives the same track, so the server only sends a seed.
- The rules run in fixed time steps and do not depend on drawing.

## Server
    GameSocket (WebSocket + JSON) ──> Lobby (rooms, quick match) ──> Match (one race, winner)
Only GameSocket knows about Spring's WebSockets. Lobby and Match take a clock, so tests control time.

## Next
1. Play on real phones and tune.
2. Reconnect after a short drop.
3. Put it online, so friends can play from anywhere.

Design guidance: `.claude/skills/interviewready-low-level-design` (a link to the folder on Desktop).
