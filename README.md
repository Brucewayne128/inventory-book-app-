# Inventory Book

Keep your inventory in your pocket as a photo book: cards, recipes, stamps, tools, anything you keep and want to show or check. Leave the real things at home and flip through the digital book at events.

It's a web app that runs in Safari on iPhone (and in any browser). Your books are saved on your phone.

## Features

- **Opens sideways.** On an upright iPhone the app turns itself, so it reads correctly when you hold the phone sideways, even with rotation lock on.
- **Home:** **New book**, **Saved books**, and **Keep going** for the book you had open last.
- **New book:** give it a name. It starts with **50 pages**. At the end is a page to add more (+2 or +10).
- **Add photos:** tap **＋** on any page, then **take a photo** or **choose from gallery**. Picking several photos fills the next empty pages.
- **Turn pages:** swipe, tap the arrows, or use the arrow keys. Pages turn with a flip animation.
- **Delete a photo:** tap the **✕** in a page's outer top corner and confirm. The page is empty again.
- **View a photo:** tap it to see it full screen. Pinch to zoom, drag to move, double-tap to zoom in or out, tap to close.
- **Jump to a page:** tap the **▦** button to see every page as a thumbnail.
- **Rename or delete a book:** from the title page (tap the name), or from **Saved books**.
- **Share a book:** creates a link to a frozen copy of that one book. Anyone with the link can flip through it in their browser, view only. Later changes don't change their copy, and the link doesn't expire. This needs the one-time setup below.
- **Works offline for your own books:** photos are stored on the phone, so you can open your books without a connection. Sharing needs a connection.

## Run it on iPhone

1. In this repo, go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose branch **main** and folder **/ (root)**, then click **Save**.
3. After a minute, GitHub shows the address of your site, for example `https://YOUR-USERNAME.github.io/inventory-book-app-/`.
4. Open that address in **Safari** on your iPhone.
5. Tap **Share → Add to Home Screen** (leave "Open as Web App" on). The app now opens full screen from your home screen.

To run it on a computer without GitHub Pages, open `index.html` in a browser. Sharing only works from a web address (step 3), not from a file.

## Turning on sharing (one time)

Sharing uses a free Firebase project. Your books are never uploaded unless you tap **Share**.

1. Go to https://console.firebase.google.com and create a project (any name).
2. **Build → Realtime Database → Create database.** Pick a location and choose **Start in locked mode**.
3. **Build → Authentication → Get started**, then turn on the **Anonymous** sign-in provider.
4. **Project settings (gear icon) → Your apps → Add app → Web (</>)**. Register the app, and copy the config values (`apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`).
5. Paste those values into `firebase-config.js` in this repo, replacing the `PASTE_…` placeholders. Commit and push.
6. In the Firebase console, open **Realtime Database → Rules**, replace everything with the contents of `database.rules.json` from this repo, and click **Publish**.

Firebase web config values are not secret. The rules are what protect the data.

## Files

- `index.html`, `style.css`: the screens and look.
- `app.js`: the book, page turning, photos, sharing screens.
- `db.js`: saves books and photos on the phone (IndexedDB).
- `share.js`: uploads and opens shared copies (Firebase).
- `firebase-config.js`: your Firebase settings (see above).
- `database.rules.json`: the Firebase security rules for shared copies.
- `manifest.json`, `icon-180.png`, `icon-512.png`: home screen icon and app details.
