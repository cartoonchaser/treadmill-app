# Trailpad: native Android app

Build a native Android app (Kotlin, Jetpack Compose) for phone, tablet and Android TV / Google TV. It controls a UREVO Strol 2S Pro treadmill (URTM036). Use `index.html` in this folder as the reference for screens, workout plans, limits and Bluetooth commands.

## Features
- Connect over BLE using FTMS (service 0x1826, data 0x2ACD, control point 0x2AD9). FTMS support on this model is unconfirmed: first build a small test screen that lists the treadmill’s services. If FTMS is missing or ignores commands, stop and tell me.
- Start, pause, stop, speed and incline. Default speed limit 6.4 km/h (handlebar down).
- The five workout plans, voice coach, walk history, weekly goal, streak and the Vilnius to Klaipėda journey with a footprints marker.
- YouTube sceneries through the official embedded player (android-youtube-player library), preset list plus pasted links, playback speed following walking speed.

## Steps and health
- Use Health Connect. Read steps recorded by my phone or watch during the walk, and avoid double counting by using its aggregate API.
- Write each walk as an exercise session with distance. Do not write estimated steps.
- If no steps have synced yet, show “waiting for steps” and refresh later.
- Include the permission screens Health Connect requires.

## Layouts
- Phone: video on top, stats and controls below. Stop always visible.
- Tablet: video on the left, controls and plan on the right.
- TV: full-screen video with a stats overlay, everything usable with the remote’s D-pad, large focus highlights.
- TV has no Health Connect, so hide step features there. Check BLE at runtime and explain if the TV can’t connect.

## Safety
- The belt starts only after a button press. Stop sends immediately, ahead of queued commands.
- Never resume the belt automatically after a disconnect or app restart.

## Order of work
1. Bluetooth test screen, tested with me standing beside the belt.
2. Phone app.
3. Health Connect.
4. Tablet and TV layouts.

## Look (match index.html)
- Cute, clean, rounded and roomy. Soft blue background, peach and mint accents, Fredoka for headings and numbers, Nunito for text, light and dark modes.
- Easy to use: one main action per area, big touch targets, plain wording. No gradients, sparkles or generic dashboard look.
- Steps graph first on the home screen (last 7 days, today highlighted), using real Health Connect data only. The preview’s numbers are examples.

## Videos by location
- I pick or type a place and the app fetches long, embeddable 4K walking videos with YouTube Data API v3 (search.list). Cache results per place to save quota. The API key is entered in settings, not written into the code.

## Levels and natural incline (match index.html)
- Six trail levels that unlock in order, with the coaching tips.
- Hill recording: while a video plays, my incline presses are saved against the video time. Later plays repeat them. Recorded hills override the plan’s incline. Change incline only when the value changes.

## Sync and family
- Same Firebase project, data layout and rules as sync.js and firestore.rules.
