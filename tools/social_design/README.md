# Sadhama social post design

```
python3 tools/social_design/posts.py                                          # words and photos -> posts.json
node tools/social_design/design.js tools/social_design/posts.json OUT [ids]   # -> OUT/<id>.jpg, prints anything that does not fit
```

Feed pictures are 1080 x 1350. Video covers (`reel: true`) are 1080 x 1920 with the same design in the middle, so they look right in the profile grid.

| Part | Value |
| --- | --- |
| Frame | Arch from the Sadhama sauna border: lines 9.7 and 6 px, 9.7 px apart, 60 px in from the edge (Instagram's grid cuts 34 px off each side), arch radius 157.6 |
| Golden ratio | Cover photo : words = 1.618 : 1 inside the frame. Inner page photo is the smaller part. Brush stroke = title width / 1.618 |
| Logo | Main sun spiral and wordmark, 157 px wide, hanging from the top of the arch. Leave it off (`pend: false`) only when it would cover a face |
| Knot band | Endless knots from the website border, on the line between photo and words. Meaning: everything is connected |
| Closing page | Orange #f15a29, Unity Wheel in white, corner lattices, one web address |
| Fonts | Newsreader 520 for titles (fits itself, 96 px down to 50), Instrument Sans for the rest (41 px, never under 31) |
| Colours | Linen #fffcf7, ink #2a2420, soft text #5f544b, night #231f20, orange #f79610 to #f7310f, small capitals #a9541e (light) or #f7a21b (night) |

Looks: `cover` (also quotes, with `*Name*` in the sub line), `page` (numbered or plain, `side` for a small arched picture, `tall` for poses), `photo` (full photo), `close`.
Themes: `linen` for teaching, reviews and retreats; `night` for music, fire and evening; `sun` for the last page.

Rules: no face or head under the logo or knots; never a photo with old words on it; the same words as the approved card; new file names, never over an older picture.
`photos/` holds pictures cut clean for these posts. The rest come from `public/img/`.
Video covers go in the card's `igcover` field (the publisher sends it as the Reel cover).
