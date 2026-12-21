// Firebase settings for optional accounts (email or username, plus a password; progress synced across devices).
// Paste the firebaseConfig object from the Firebase console here
// (Project settings > General > Your apps > Web app > SDK setup and configuration > Config).
// These values are not secrets: every Firebase web app ships them to the browser.
// Access is controlled by the Firestore security rules described in docs/accounts.html.
//
// While apiKey still starts with "PASTE", accounts stay switched off and the app
// works exactly as before, with progress kept in this browser only.
export const firebaseConfig = {
  apiKey: 'PASTE_API_KEY_HERE',
  authDomain: 'PASTE_PROJECT_ID.firebaseapp.com',
  projectId: 'PASTE_PROJECT_ID',
  storageBucket: 'PASTE_PROJECT_ID.appspot.com',
  messagingSenderId: 'PASTE_SENDER_ID',
  appId: 'PASTE_APP_ID',
};

// Each username becomes a private sign-in address that nobody ever sees or mails:
// "ferris" signs in to Firebase as "ferris@users.rust-ground-up.app".
// Changing this later would lock everyone out of existing accounts, so leave it be.
export const USERNAME_DOMAIN = 'users.rust-ground-up.app';

// The Firebase web SDK version, loaded from Google's official CDN.
export const FIREBASE_VERSION = '13.5.1';
