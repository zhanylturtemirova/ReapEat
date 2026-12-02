# Interim reference art

These PNGs are **interim placeholders**, not final production assets. They were cut
programmatically from the one approved concept image `design/approved-day-night.png`
(AI-generated earlier in this project and approved by the author) using
`ReapEat/scripts/refimg.swift` and `scripts/extract-reference-assets.sh`.

Regenerate:
```
cd ReapEat
swiftc -O scripts/refimg.swift -o /tmp/refimg
sh scripts/extract-reference-assets.sh
```

| File | Content | Notes |
| --- | --- | --- |
| kitchen-day.png / kitchen-night.png | Header kitchen scene per theme | Top band + bottom fade baked in so it blends into the page |
| ghost-reaper.png | Costumed near-date ghost | Day art; used in both themes |
| ghost-normal.png | Normal (uncostumed) ghost, ivory with apron pocket and rosemary | Interim placeholder cut from the AI-generated reference (day half, ghost on the fridge) with `refimg.swift ghostcut`; one cut for both themes. Replace with original art and record the generation prompt |
| food-spinach / tomatoes / eggs / bread.png | Ingredient pictures | Background removed |
| icon-fridge / pot / bookmark.png | Tab icons | Black alpha mask, tinted at runtime |
| icon-cta-pot.png | Pot on the "What can I cook?" button | White alpha mask |

Still needed for production (see the report): original ghost art with recorded prompts (normal ghost, shrug, celebration), and original
food art for ingredients outside this sample set. The whole set should be
redrawn as original production assets before release; keep the generation prompts.

## ghost-normal.png (added 2026-12-01)

Interim placeholder, author decision (variant A). It is a cut of the ghost on the fridge in the
AI-generated reference `design/approved-day-night.png`, not original art. The scene behind the
ghost (wall, shelf, fridge, towel) is not one colour, so the cut picks the ghost body by colour
(light and not warm), keeps the largest piece, fills the holes (eyes, cheeks, pocket, rosemary),
includes the thin outline and feathers the edge. The night half was also tried: its cut lost a
piece at the lower left, and the character is the same, so the day cut is used for both themes
(the costume image is also a day cut). Known flaws: the lower left edge is slightly stepped and the
lobe tips keep a faint brown fringe; the feet are hidden because they sat behind the fridge edge.
To be replaced by original art; keep the generation prompt with it.
