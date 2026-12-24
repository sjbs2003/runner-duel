# Runner Duel (working name)

A 1v1 endless runner. Browser client now, Kotlin Spring Boot server later.

## Run it
    cd server && ./gradlew bootRun
Open http://localhost:8080 on this Mac, or http://<mac-ip>:8080 on a phone on the same Wi-Fi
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
