# Spirited Away AR poster — v1.3

Scan the framed poster → a short "grand reveal" plays → the poster becomes the back wall of a 3D room.
Left wall = Kamaji's boiler room (helpers), right wall = the palace bridge (opponents), top = Haku loop, bottom = floor.
After ~4.5 s six soot sprites run across the floor from the corners, stand in the middle holding boards: carrying boards: **Click on · Director · Spirited Away · Ghibli Studio · Voice Actors · for more info**.
The four middle boards open the info pages. The ℹ button (bottom-left) calls the sprites back.

## Upload
Copy everything in this zip into your repo root (replace files). **Keep** your existing `videos/` folder and `targets.mind`.

Needed in `videos/`: `behind_the_scenes.mp4`, `trailer.mp4`, `miyazaki.mp4`, `voice_acting.mp4`, `studio_ghibli.mp4`, and `haku_loop.mp4` (top wall; if missing the top wall shows a still image).
`targets.mind` must be compiled from `assets/poster_target.jpg` (the new flat scan).

## Files you can edit
- `layout.json` – walls, characters (position/size/dialogue), music, voice paths.
- `assets/info/data.json` – text of the info pages. Posters/YouTube links are in `info.js` (FILMS).
- Optional `assets/voice/<name>.mp3` clips (tap a character).

## URL switches
`?preview` no camera · `?lite` no shaders/video on walls (auto on weak phones) · `?full` force full effects · `?noreveal` skip reveal · `?nogyro` · `?gyroflip`

## Music
Always With Me loops everywhere; it fades out only while a video with sound plays, and returns when it pauses/ends/Back. ♪ mutes.

Artwork belongs to Studio Ghibli: fine for a class/demo; get permission before publishing publicly.

## Translate button (eye)
Only in the poster view (hidden on the start screen, during the reveal and on the info pages). It fades an English version of ALL the poster's Japanese lettering over the poster: studio line, tagline, cast names, director banner, title and credits. The artwork is `assets/poster_en.png` (transparent except the replaced areas).
