# Storylines

A static site (GitHub Pages, no build step). Each storyline gets three parts: **Watch** (films), **Read** (the full written story with contents and search) and **Graph** (characters, places, events and seasons, linked back to the text and the film).

```
index.html              the app shell
assets/app.js           all the code (plain JS)
assets/style.css        all the styles
storylines/index.json   which storylines show on the main menu, in order
storylines/<id>/        one folder per storyline
  manifest.json         card + videos
  doc.json              the written story
  graph.json            the graph
  img/                  cover, posters, faces (light images only; paths are relative to this folder)
```

## Where the media lives: one repo per storyline

This hub repo stays small. It holds only the light parts: the menu, the app and player code, and each storyline's manifest, doc, graph and images. **Films and any other heavy files never go in here.** Every storyline gets its own media repo, served by GitHub Pages next to the hub:

| storyline | media repo | media URL |
|---|---|---|
| fortnite | `PlushyPlop/storylines-fortnite` | `https://plushyplop.github.io/storylines-fortnite/` |
| mcu | `PlushyPlop/storylines-mcu` | `https://plushyplop.github.io/storylines-mcu/` |
| `<id>` | `PlushyPlop/storylines-<id>` | `https://plushyplop.github.io/storylines-<id>/` |

- Media repo layout: `video/<video-id>/index.m3u8` + its `.ts` segments (HLS), plus anything else heavy. Add a `.nojekyll`, a short README, and an `index.html` that redirects to `https://plushyplop.github.io/storylines/#/<id>`.
- Turn on Pages for it: branch `main`, folder `/`.
- In the hub manifest, set `"media"` to the media URL and give every heavy file its **full URL** there, for example `"src": {"type": "hls", "url": "https://plushyplop.github.io/storylines-mcu/video/full/index.m3u8"}`. Any `src.url`, `poster` or `image` that starts with `https://` is used as it is; anything else is relative to `storylines/<id>/` in the hub.
- Both sites are on `plushyplop.github.io`, so the player loads the films from the same origin: no CORS setup.
- Each repo has its own 1 GB Pages limit and 100 MB per file. A storyline whose films pass 1 GB splits them over `storylines-<id>`, `storylines-<id>-2`, ... the same way.
- Update the films by pushing to the media repo only; the hub does not change unless a URL or a time changes.

## Adding a storyline

1. Make the media repo `PlushyPlop/storylines-<id>` as above, push the films, turn on Pages and check `.../video/<video-id>/index.m3u8` answers 200.
2. Make `storylines/<id>/` in the hub with the three files below (`"media"` set, video URLs pointing at the media repo).
3. Add `<id>` to `storylines/index.json`.
4. Set `"status": "live"` in the manifest. With `"soon"` the card shows greyed out as "Coming soon" and does not open.

Nothing else changes. The app reads everything from these files.

Keep the hub well under 1 GB (it is a few tens of MB) and every file under 100 MB.

## manifest.json

```json
{
  "id": "mcu",
  "title": "Marvel Cinematic Universe",
  "status": "live",
  "accent": "#ff4d5e",
  "cover": "img/cover.jpg",
  "tagline": "Iron Man to the Multiverse Saga",
  "description": "One or two short sentences for the card.",
  "years": "2008 – 2026",
  "stats": [{"label": "films", "value": 36}, {"label": "characters", "value": 210}, {"label": "film", "value": "3h 10m"}],
  "media": "https://plushyplop.github.io/storylines-mcu/",
  "doc": "doc.json",
  "graph": "graph.json",
  "videos": [ ...see below... ]
}
```

- `cover`: wide key art, about 1400 px wide, jpg. Shown behind the card.
- `stats`: up to 3 short figures. They sit in one row on a phone.
- `accent`: the storyline's colour (links, highlights, tags).

### videos

Each video:

```json
{"id": "full", "title": "The full story", "group": "Films", "kind": "film",
 "src": {"type": "hls", "url": "https://plushyplop.github.io/storylines-mcu/video/full/index.m3u8"},
 "poster": "img/s/x.jpg", "duration": 7730, "start": 0, "end": null,
 "section": "first-section-id",
 "markers": [{"t": 874, "label": "Phase 2 · The Dark World", "section": "thor2"}]}
```

- `group`: videos are shown in rows by group, in the order they first appear ("Films", "Phase 1", ...). The first video is the one that plays when the page opens.
- `kind`: `film`, `chapter` or `season` (only changes the small print under the title).
- `label` (optional): short tag shown on the thumbnail, like "C2 S6".
- `section`: the doc section the Read button opens.
- `markers`: chapter points inside a film. They list beside the player, click to jump, and follow playback.
- `src.type`:
  - `hls`: full `url` to an `.m3u8` in the storyline's media repo. Make it with ffmpeg: `-f hls -hls_time 6 -hls_playlist_type vod`, 720p, about 700 kbit/s, so a 2-hour film is about 700 MB.
  - `mp4`: full `url` to a short mp4 (under 100 MB) in the media repo.
  - `ref`: `{"type": "ref", "video": "full"}` plays a stretch of another video from `start` to `end` seconds. This is how season and chapter videos are cut from one full film with no extra files.
  - `drive`: `{"type": "drive", "id": "<Google Drive file id>"}`. The file must be shared "anyone with the link".
  - `youtube`: `{"type": "youtube", "id": "<video id>"}`.
  - `embed`: `{"type": "embed", "url": "https://..."}`, any page that can sit in an iframe.

## doc.json

```json
{"title": "...", "sections": [
  {"id": "ironman", "group": "Phase 1", "tag": "2008", "title": "Iron Man", "dates": "Set in 2008",
   "image": "img/s/ironman.jpg", "accent": "#c33",
   "video": {"id": "full", "t": 0},
   "cast": ["tony-stark", "pepper-potts"],
   "blocks": [
     {"type": "p", "text": "[[tony-stark|Tony Stark]] is taken prisoner in Afghanistan..."},
     {"type": "quote", "by": "Tony Stark", "text": "I am Iron Man."},
     {"type": "note", "title": "How it fits together", "text": "First paragraph.\n\nSecond paragraph."},
     {"type": "h", "text": "A small heading"}
   ]}
]}
```

- Sections are listed in reading order. `group` makes the headings in the contents (a new group starts whenever it changes).
- `tag` is short ("C2 S6", "2008"); it shows in the contents and on search results.
- `video` is where "Watch this part" jumps to: a video id and a time in seconds.
- `cast`: graph node ids shown as a row of faces under the title (uses `img/n/<id>.jpg`).
- Names in text: `[[node-id|Shown text]]` links to the graph. Hover (or tap on a phone) shows a small card. Link a name once per section, not every time.
- Search works on all the text; nothing to set up.

## graph.json

```json
{"types": {"P": {"label": "Person or creature", "color": "#f2b84b"}, "S": {"label": "Season", "color": "#ffffff"}},
 "kinds": {"a": "Allies", "x": "Enemies", "s": "First appears in", "t": "Next season"},
 "nodes": [
   {"id": "tony-stark", "name": "Tony Stark", "type": "P", "summary": "Two or three plain sentences.",
    "aka": ["Iron Man"], "status": "Dead (Endgame).", "image": "img/n/tony-stark.jpg",
    "first": "ironman",
    "history": [{"section": "ironman", "text": "Builds the first suit in a cave."}],
    "details": [], "versions": [{"name": "Mark I", "note": "...", "image": "img/f/mk1.jpg"}],
    "pictures": [{"image": "img/f/tony.jpg", "caption": "..."}],
    "sections": ["ironman", "avengers"]}],
 "links": [{"a": "tony-stark", "b": "pepper-potts", "kind": "a", "label": "partner, later wife", "section": "ironman"}]}
```

- `types`: any letters you like. The one called `S` is drawn large with its name always showing: use it for seasons, phases or films, so the graph has a spine. Link them in order with kind `t` and link every node to the `S` node it first appears in with kind `s` (both are drawn faint).
- `first`: the section where the node first appears. It drives the "Story so far" slider and the Read and Watch buttons in the side panel.
- `history`: what happens to the node, each line tied to a section.
- `image`: square-ish, 240 px is plenty. `pictures[0]` (if any) is the big picture at the top of the side panel.
- `section` on a link: when the link starts to count, for the slider.
- Node ids appear in URLs: lowercase, letters, digits and dashes.

## URLs

- `#/` main menu
- `#/<id>/watch/<video>?t=<seconds>`
- `#/<id>/read/<section>?q=<search>`
- `#/<id>/graph/<node>`

## Checking a new storyline

Serve the folder (`python -m http.server -d pages 8765`) and open `http://127.0.0.1:8765/`. `build/hub/shots.py` in the Fortnite project takes desktop and phone screenshots of every view and lists script errors.
