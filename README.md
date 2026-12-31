# Foggy Window

Write on a foggy window with your finger and send the link. On the other side the note appears stroke by stroke, in your own handwriting. Then they wipe the glass and see the town, the snow and the fireworks behind it.

- The note travels inside the link, after the `#`. It is never sent to a server and there is no account.
- On 1 January the show is bigger and writes the new year into the sky. An open page starts it at midnight by itself.
- The bright stars stand where they are right now, worked out from the clock and time zone of the device for 40 degrees north. If Orion is up, the window looks at it.
- No libraries, images or models. Everything is drawn with WebGL 2 and Canvas.

The interface is English or Turkish, depending on the browser. `?lang=tr` or `?lang=en` picks one.

## Run it

There is no build step. Serve the folder with any web server:

    python3 -m http.server 8413

`?at=2027-01-01T00:00` shows the window as it will be at that time. `npm test` checks that notes survive the trip through a link and that broken links are refused.

## Put it on a server

`npm run package` makes `foggy-window.zip`. Unpack it on the server. The address in the `og:` tags of `index.html` must be the public one, otherwise chats show no preview picture.

## Files

- `js/note.js`: strokes to link text and back
- `js/city.js`, `js/sky.js`: the town, the stars, the fireworks
- `js/glass.js`, `js/shaders.js`: mist, water and drawing
- `js/app.js`: writing, sending and opening a note
