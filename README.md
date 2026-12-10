# Spirited Away AR poster — v2.8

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

## AR mode = locked to the poster
In camera mode the room is anchored to this one poster and drawn only inside its frame (`clip` in layout.json = extra margin around the print, in poster widths: l, r, t, b). No gyroscope panning; if the poster leaves the view the room disappears and returns when you aim back. `?noclip` shows the room unclipped. `?preview` (no camera) still lets you drag around.

## Phone and laptop
The same page works on both. The poster is recognised at any physical size (a small print or the big poster in college) because tracking uses the picture, not its size. The view sizes itself to the screen and camera of the device it is on (portrait phone, landscape laptop, resizing the window), and the ⟲ button switches between cameras (e.g. a laptop's built-in and external webcam). Needs https (GitHub Pages is) and camera permission.

## Poster shown on another phone / screen
Works the same: the room is cut to the poster picture, so black bars above/below on a phone screen stay empty. Tips: show the image full-screen at medium-high brightness, avoid glare and reflections, hold both phones steady for a second so it locks on. `clip` in layout.json is now a thin 0.04 margin around the print; try `?clip=0.15` for a wider window (e.g. the white lit frame in college).

## Poster + room (v2.8)
In AR your sharp poster image (`assets/poster_target.jpg`) is drawn exactly over the real poster at the same size and position, so a blurry/glary camera view of the poster (e.g. on a screen) is replaced. The room around it is large again (`box` in layout.json). Not clipped by default; add `?clip=0.1` to cut the view to the poster + a margin, or `?realposter` to keep the camera's view of the real poster instead of the sharp copy.

Cache: every file is now loaded with ?v=2.1, so phones fetch fresh copies. The start screen shows "version 2.1"; if it shows anything else, the old files are still being served. Add ?debug to the URL to see tracking status on screen.

## v2.8
Room: depth 2.0, front 4.0 wide, front height = poster height (1.425), so the room is wide and exactly as tall as the poster. The digital poster (assets/poster_target.jpg) is drawn over the real one; add ?realposter to show the camera's own view instead.

## v2.8
Painting-style room: poster = far wall (about 40% of the opening), left = boiler room, right = palace, floor = wood, ceiling = Haku. Pose smoothing added (`?smooth=0.22`; lower = smoother but laggier, e.g. 0.12; higher = snappier).

## v2.8
All four walls now show the WHOLE picture (`full: true` per wall in layout.json) instead of a cropped part; depth reduced to 1.6 so the picture proportions stay natural.

## v2.8
Camera mode: the six soot-sprite boards stand in one row at the front of the room, in front of all characters; tapping a board wins over any character behind it. Preview (no camera) mode is unchanged.

## v2.8
Tapping a board now also works by screen distance (backup to the ray test), shows a message if the info pages cannot load, and openInfo re-fetches assets/info/data.json if needed. Add ?debug to see what each tap hits.

## v2.8
Preview (no camera) uses layout.preview.json = the earlier big room / big poster layout. Camera mode uses layout.json (painting-style room). Camera taps are listened for on the whole page and tolerate brief tracking dropouts (missTolerance 5).
