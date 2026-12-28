# Trailpad
Walking pad app for the UREVO Strol 2S Pro. Treadmill control is untested.

## Put it online
1. Create a GitHub repository and upload all these files.
2. Repository Settings > Pages > Deploy from a branch > main, root.

## Turn on sync and family
1. In the Firebase console create a project and add a Web app. Paste its config into config.js.
2. Authentication > Sign-in method: enable Google.
3. Authentication > Settings > Authorized domains: add YOURNAME.github.io
4. Create a Firestore database, then paste firestore.rules into its Rules tab and publish.

The Firebase web config is meant to be public; the rules protect the data. Never commit other secrets. Enter the YouTube key in the app.
