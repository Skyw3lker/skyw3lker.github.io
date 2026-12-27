# Mamdouh Ahmad · Senior SOC Engineer

[Portfolio](https://skyw3lker.github.io/) · [Synthetic sign-in lab](lab/) · [LinkedIn](https://www.linkedin.com/in/skyw3lker/)

Static GitHub Pages site deployed from the root of main. Run `python -m http.server 8000 --bind 127.0.0.1` here for a local preview. No build step, third-party scripts, tracking or external fonts. Manrope and IBM Plex Mono are bundled under the SIL Open Font License.

`rules.js` holds everything the page decides: its log, the test of the cable and the sign-in rule. The other scripts draw it. `tour.js` presses the buttons of the SOC Atlas demo, so a new button name there can stop the tour.

Run `node test.js` after a change to the page and `node soc-atlas/test.js` after a change to the demo. The product brief PDF prints the numbers which that second test checks, so print it again when they change. Raise the `?v=` numbers in `index.html` when `style.css`, `site.js` or the preview picture changes, and the one of `tour.js` in `site.js`.

Professional case studies describe working methods without customer artifacts. Only synthetic data belongs on the page and in the lab. Check the public CV for phone numbers, client identifiers and document metadata before replacing it.
