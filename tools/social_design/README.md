# Sadhama social post design

```
python3 tools/social_design/posts.py                                          # words and photos -> posts.json
node tools/social_design/design.js tools/social_design/posts.json OUT [ids]   # -> OUT/<id>.jpg, prints anything that does not fit
```

Feed pictures are 1080 x 1350. Video covers (`reel: true`) are 1080 x 1920 with the same design in the middle, so they look right in the profile grid.

The photo fills the whole picture. No white or linen panels: Dmitry found them artificial (29th December). The words, frame and logo sit straight on the photo, over a light shade that starts 170 px above the words. `shade()` measures each photo behind the words and uses only as much shade as white text needs (0.21 to 0.8), so the bottom never looks dense (Dmitry, 29th December).

| Part | Value |
| --- | --- |
| Frame | Arch from the Sadhama sauna border: a 6 px line in the retreat colour (cream when no retreat) and a 2.6 px cream line, 60 px in from the edge (Instagram's grid cuts 34 px off each side) |
| Golden ratio | Brush stroke = title width / 1.618 |
| Logo | Main Sadhama logo in white, 157 px wide, at the top of the arch |
| Retreat logo | Above the title on that retreat's covers and closing pages (`ret=` in `posts.py`, `RET` in `design.js`, files in `logos/`) |
| Knots | Three small endless knots above the title when there is no retreat logo. Meaning: everything is connected |
| Fonts | Asul for titles (fits itself, 96 px down to 50), Montserrat for the rest (see Lettering) |

Retreat colours, from Dmitry's Canva schedule: Natural Flow #a9cc76, Insight Vipassana #72c2ae, Sweat and Serenity #f07f5d, Practice of Peace #b695c5, Thailand Vipassana #f28d4d. Also there: Reset and Restore #76b9d6, New Year Cleanse #ee8da1. The colour goes on the symbol, frame line, brush stroke and button. Everything else is Sadhama orange #f79610 to #f7310f.

The Natural Flow, Insight Vipassana and Sweat and Serenity logos are the originals from Drive. Practice of Peace is the original symbol with the name set in Cormorant Garamond, and Thailand Vipassana is the name only, until the original files turn up.

Looks: `cover` (also quotes), `page` (numbered or plain, `side` for a small arched picture, `blur` for long lists), `close` (photo, words and one web address). Photo settings: `pos`, `zoom`, `fh` (height of the sharp photo), `dy` (moves the photo down so a head clears the logo, or up with a minus so faces clear the words). `framed: true` gives the older panel layout.

Rules: no face or head under the logo or words; real photos only, never one with old words on it; the same words as the approved card; new file names, never over an older picture.
`photos/` holds pictures cut clean for these posts. The rest come from `public/img/`.

One photo, one slide (Dmitry, 31st December 2026: "Try not to repeat them too often"). Never the same photo twice in one post. Across posts, leave at least five weeks before a photo comes back, and avoid near-identical scenes in neighbouring posts. `posts.py` prints every photo that is used more than once; check those dates.
Video covers go in the card's `igcover` field (the publisher sends it as the Reel cover).

## Borders and designs from the merch (`merch/`, option `trim`)

Taken from the approved bank, the Sadhama Design Brain (sauna borders v2, D slim rule).

- `border.json`: the slim rule above every title. Endless knots at both ends mean interdependence. The centre is an endless knot, or with `trim.key` the right-turning key-knot, exactly as on the merch.
- Endless knots in the top corners and the logo's spiral in the bottom corners. `corners: False` leaves them out beside a close-up face.
- `trim.tigers`: the guardian pair from the sauna (harmony and protection), for Sweat and Serenity only.
- `trim.wheel`: the Unity Wheel (people holding hands as the dharma wheel), one colour, turning right, only on an empty landscape.
- `SIGN` at the end of `posts.py` says which picture carries which sign.

### Mixed, see-through borders (Dmitry, 29th December 2026)

- Every border is drawn at `FAINT` (0.38) strength, the band above the title a little stronger.
- `WEAR` in `posts.py` says which border each post wears. One border per carousel, by kind of post (Dmitry, 29th December 2026):

| Kind of post | Border | Meaning |
| --- | --- | --- |
| Dhamma, silent retreats, meditation, guests | `unity`: the Unity Wheel on a line | people holding hands as the dharma wheel |
| Natural Flow | `flow`: the thunder flower between two flowing strokes from the Natural Flow logo (`merch/flow.py` draws it) | protection (the flower), movement (the strokes). Not the Flower of Life: it was never in the approved designs (Dmitry, 29th December) |
| Fire and sweat lodge, at Sweat and Serenity or Natural Flow | `thunder`: thunder wheel | protection, fire |
| Ayurveda, food, health | `vase`: treasure vase | health |
| Back to Ease | `plait` | breath and body |
| Gong; letting go | `conch`; `lotus` | sound; peace |

- Still in the tool but not worn now: `knot`, `stupa`, `wave`, `sown`, `chain`, `knotkey`, `sayagata`, `key`. The turning key-knot only from time to time. Never the turning sun (`sun`) or the endless-knot rule.
- The large border (arch, corner knots, corner spirals) only on the first and last slide of each post (Dmitry, 29th December). `posts.py` sets `trim.frame: False` on the middle slides. Single pictures and video covers keep it.
- The bottom corners of the large border carry the logo's four-armed spiral, turning right (approved by Dmitry "everywhere", 29th December). The square spiral is no longer used.
- The Unity Wheel is on the line, so it is not also drawn large on the photo.

- The photo is sharp to its own last row. Below that its last rows run on as soft colour (`run()`), never as a flat dark block. Only calm water and grass (`MIR`) carry on as a reflection. Never reflect people or tents.
- `photos/*-tall.jpg` are taller cuts of the same pictures, so more of the real photo shows.

## Lettering (Dmitry's choice, 29th December 2026)

Titles in Asul, like the capitals of the retreat logos; small text in Montserrat, like the Canva flyers. Both are in `fonts/` with their open licences. This is the default (`FONT=logo`). The other three looks he saw are kept: `FONT=web` (website fonts), `FONT=flyer` (Montserrat throughout), `FONT=mix` (Newsreader and Montserrat).

Live pictures are named `<post>-<n>-clear.jpg` (slides with a changed photo: `-fresh.jpg`) and `<post>-cover-clear.jpg` on the `social-media` branch. A changed picture gets a new name once a card or the queue uses it. Change the planner card first, then `queue.json`. The queue leaves out the Facebook text on purpose while Facebook goes through Windsor.ai: never add it back when rebuilding.
