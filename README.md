# Trailpad
A walking app for the UREVO Strol 2S Pro, as a website and an Android app.

## Update it
Upload changed files to this repository. The website updates in a few minutes, and the Android app shows the same pages, so it updates too.
`config.js` holds the Firebase settings. Keep it.

## Android app
GitHub builds the app whenever something in `android/` changes. Follow it under **Actions**.
Download: `https://github.com/cartoonchaser/treadmill-app/releases/latest/download/Trailpad.apk`

The app adds Bluetooth, Health Connect (saves walks, reads steps), speech, and walks that keep going with the screen off. Swiping the app away stops the belt. It is signed with the key in `android/app/trailpad.p12`, which is public here. That is fine for a personal app, so only install builds from this repository.

## Stream overlay
`overlay.html#CODE` is a browser source, 480 by 340. Copy the link in the app under Walk, Streaming. Use `overlay.html#demo` to position it. It needs the current `firestore.rules` published in Firebase.

## Sign-in
Firebase Authentication needs Email/Password enabled. Database rules are in `firestore.rules`.

## Treadmill control
`app.js` speaks two languages: UREVO's own (services FFF0 and FEE0) and the standard fitness one (1826). It picks by itself. The message format for UREVO was learned from the public research in qdomyos-zwift pull request 5643, and the code here is written separately.
