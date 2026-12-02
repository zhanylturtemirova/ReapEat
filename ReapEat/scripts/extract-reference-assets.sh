#!/bin/sh
# Regenerates the interim art in src/assets/reference/ from ../design/approved-day-night.png.
# Run from ReapEat/:  swiftc -O scripts/refimg.swift -o /tmp/refimg && sh scripts/extract-reference-assets.sh
# Coordinates are pixels of the 1448x1086 reference. See src/assets/reference/README.md.
T=/tmp/refimg; REF="../design/approved-day-night.png"; O=src/assets/reference
# Header scenes: inside the rounded frame corners, above the heading text; soft band on top for the status bar.
$T header $REF 148 70 506 308 $O/kitchen-day.png 84 8 26 2
$T header $REF 774 70 531 322 $O/kitchen-night.png 88 8 27 1.906
# Costumed ghost (day art, works on both themes); the card border line is removed by colour.
$T cutout $REF 172 440 196 96 $O/ghost-reaper.png 42 2 0.15 1 1 CE7042 40 E29264 40 EB9B68 40
# Normal ghost (day art, sitting on the fridge; one cut for both themes). Picked by colour, not by a flood fill: the scene behind it is not one colour.
$T ghostcut $REF 460 70 180 140 $O/ghost-normal.png 185 4 2 1 1.6
# Food pictures
$T cutout $REF 146 530 126 100 $O/food-spinach.png 34 3 0.3 0 1
$T cutout $REF 408 532 120 92 $O/food-tomatoes.png 34 3 0.3 0 1
$T cutout $REF 152 692 122 86 $O/food-eggs.png 30 3 0.3 0 1
$T cutout $REF 412 692 134 86 $O/food-bread.png 30 3 0.3 0 1
# Line icons as alpha masks (tinted in the app)
$T mask $REF 203 945 56 56 $O/icon-fridge.png dark 0 0 0 3
$T mask $REF 366 946 70 58 $O/icon-pot.png dark 0 0 0 3
$T mask $REF 548 946 48 52 $O/icon-bookmark.png dark 0 0 0 3
$T mask $REF 214 848 78 68 $O/icon-cta-pot.png light 255 255 255 3
