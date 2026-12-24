# About page skyscrapers

An interactive 3D city for the About section of a product designer's portfolio. It gathers landmarks the owner has visited
into one imagined city. Clicking a landmark zooms in and opens a panel with their photos and a short memory from that place.

## Where the idea came from

- **Original inspiration: [Living World, "Add a city"](https://github.com/RealMithrandir/living-world#add-a-city)**, a globe of live 3D
  miniatures of real cities, most built from [Living Boston](https://github.com/RealMithrandir/living-boston).
- The first idea was to add **Karachi** to it. What we found in December 2026:
  - Cities can't be reserved, but one place can hold several projects, and one can be listed while still `building`.
  - No Karachi entry existed. Living Islamabad did.
  - Karachi has little open live data: no public live bus feed turned up in a quick search, and one early-morning check of two free
    flight feeds showed no aircraft nearby. Buses would have to be simulated and labelled as such.
  - On Windows, the Living Boston map build needs WSL.
- We chose this instead: it is personal, small enough to finish, and can grow after each trip. Karachi is parked, not rejected. The
  favoured angle was "Karachi by Bus": a base map, one landmark and one decorated bus on a real route.
- **No code or data from Living World or Living Boston is used here.** The link is inspiration only.

## Goal

A memorable side project that shows "I make cool things with AI", next to the portfolio's main case studies and not in place of them.
The personal photos and memories matter more than adding more buildings.

## Folders

| Path | What it is |
|---|---|
| `skyline/` | **The current prototype.** One city seen from a public square. Work here. |
| `skyline-row-version/` | The earlier version: models in a row on a base, all visibly to the same scale. Kept for comparison; don't edit. |

Inside `skyline/`:

| File | What it holds |
|---|---|
| `places.js` | The words, dates, photos, coordinates and time zones. The owner edits this one. |
| `towers.js` | The landmark models, and `TOWERS`: where each stands and how it is framed up close. `EXTRAS` are unlabelled. |
| `setting.js` | The square, bay, avenue, background buildings, trees, lamps and people. |
| `skyline.js` | The scene, light, camera, labels, photo panel and input. |
| `skyline.css`, `index.html` | Styles and the page. |
| `photos/` | The owner's pictures. Create it when the first ones arrive. |

## Run it

Plain HTML, CSS and JavaScript: no build step, no Node (it isn't installed on this computer). Three.js 0.188.0 comes from jsDelivr and
the Schibsted Grotesk font from Google Fonts, so it needs an internet connection.

```powershell
python -m http.server 5188 --bind 127.0.0.1 --directory skyline
```

Then open http://localhost:5188. `.claude/launch.json` has the same server under the name `skyline`.
Add `?t=2026-12-24T03:00:00Z` to test another moment.

## Places

| Place | City | Notes |
|---|---|---|
| Parliament Hill | Ottawa | Replaced the National Gallery at the owner's request |
| CN Tower | Toronto | Rogers Centre stands beside it as scenery |
| King Fahd's Fountain | Jeddah | Animated water |
| Burj Khalifa | Dubai | The tall centrepiece |
| Transamerica Pyramid | San Francisco | With the green Sentinel Building, recalling the view the owner had from Columbus Avenue |
| Petronas Twin Towers | Kuala Lumpur | |

The National Gallery of Canada, with the *Maman* spider, is still modelled in `towers.js` but not shown. It uses the same spot as
Parliament Hill, so list only one of them in `places.js`.

## How it works, and choices to keep

- **One scene, not a shelf.** The owner asked for the buildings to share a setting, and gave two references: an ink drawing of the Seattle
  skyline signed Nicole Kennedy, and a Gotamago watercolour of Toronto's Nathan Phillips Square. Borrow the approach
  (overlapping depth, plain filler buildings, a square with people). Don't copy the artwork or add it to this repository.
- **Units are metres** and every landmark is its real height. Nearer ones look bigger because of perspective.
- **The viewer stands still** at x = 0, eye level 10 m, looking along -z. Opening a place zooms into that part of the picture with an
  off-centre projection, which keeps walls upright. Positions are often thought of as a bearing: `x / depth`.
- **The landmarks stay within a bearing of 0.53 either side** (`REACH`). Below 1000 px wide, the city is swiped sideways.
- **Light:** the overview is always late afternoon. An opened place uses the real sun height there now, and windows light up after dark.
- **Labels float above each landmark's tip.** After moving anything, check that they don't overlap at 1024 px and at phone width.
- **Accessibility:** names are real buttons, Tab brings them into view, Escape closes the panel, and reduced motion is respected.
- **Speed:** it rests when scrolled off-screen, and shadows are redrawn only when the light changes.
- "Try a photo here" shows only on localhost or from a local file. Visitors see "Photos coming soon." until photos are listed.
- Each `facade()` pattern needs its own `customProgramCacheKey`; without it, buildings silently share one window pattern.

### Add a landmark

1. Write a function in `towers.js` that returns a model in metres, standing on y = 0 and facing +z.
2. Add it to `TOWERS` with a position that isn't hidden behind another landmark.
3. Add an entry with the same `id` to `places.js`.
4. Check the overview, the close-up, night and phone width.

## Testing notes

- In the Claude app's Browser pane, frame rates are unreliable (an empty canvas also ran at 2 fps while the pane was hidden), and a simulated
  screen size can draw the canvas too large, over the panel. For phone checks, load the page in a phone-sized iframe instead.
- **Real smoothness has not been confirmed** on the owner's laptop or a phone.

## Still to do

- [ ] Add one or two photos per place, with the rough date and one specific memory. Get the OK of anyone clearly recognisable.
- [ ] Confirm it moves smoothly on a real laptop and phone; simplify if it doesn't.
- [ ] Decide on an ink-and-watercolour look (dark outlines, paper texture, softer colours). Suggested, not yet agreed.
- [ ] Find out what the portfolio is built with (Framer, Webflow or custom code), then embed it.
- [ ] Optional: the flag's maple leaf is a plain square, and the Peace Tower clock always shows 3:00.

## Working with the owner

- They are a product designer, not a 3D programmer. Use plain language, explain technical terms and lead with a recommendation.
- Show results in the browser, and check them visually before calling them done.
- Be honest about what is worth their time. Keep the scope small.
