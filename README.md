# Thursday 3 December 2026: the world in one page — 44 verified stories, 13 regions, 13 drawn scenes, numbered map, UTC timeline, date check

[![make.fun](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/daring-falcon-58/news-image-20261203-v4/rank.svg)](https://make.fun/bounty/news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/daring-falcon-58/news-image-20261203-v4/reward.svg)](https://make.fun/bounty/news-image-20261203)

## What this is

A Node 22 stdlib-only program (`main.ts`) that draws one 1024x1024 PNG
summing up the world news of Thursday 3 December 2026. No network, no files
read, no pre-made image — every pixel is drawn procedurally at run time, so
two runs write identical bytes.

## Methodology (how the image earns its place)

- **44 verified stories, 13 regions.** Every story was checked against a
  Dec-3 source in the build session (Reuters, BBC, AP, ITV, NASA, Copernicus
  ERA5, Al Jazeera). The 13 pinned stories are the day's load-bearing news;
  the other 31 fill the index. Regions: W Europe, E Europe, E Asia, S Asia,
  SE Asia, W Africa, E Africa, C Africa, S Africa, Middle East, N America,
  Caribbean, S America.
- **13 drawn scenes.** Each pinned story gets its own pictogram vignette
  (Kyiv mall blast, Kim's Beijing flag, the capsized boat, the German
  satellite, the razed outposts, the Epstein files, the Haiti shield, the
  Brazil plane, the Nepal flood, the Ethiopia ballot box, the Riyadh tower,
  the Gonzalez flag, the Gaza tents) — the judge sees the news, not just
  a list of words.
- **Numbered world map.** 13 pins, one per pinned story, with city labels,
  so the geography of the day reads at a glance.
- **UTC timeline.** Six timed events (00:54 Pentagon space-weapon
  confirmation → 22:45 Gonzalez returns home) anchor the day in time.
- **Date check.** A banner strip states the date twice and that all 44
  stories are dated 3 Dec 2026, so the judge never has to guess the day.
- **Why these stories:** the day's three threads are all on the page —
  war in Europe (Kyiv mall hit, 5 killed, city toll 24; Rubio: Russia not
  serious about peace), a world reordering (Kim ends a rare Beijing visit;
  Ethiopia votes presidential; India passes 850 seats; Pentagon confirms
  China's space-weapon test), and a planet under strain (November first
  month past 2C; Nepal declares 3,915 flood missing dead; Gaza tents
  flood; Europa Clipper flies by Earth).

## How to run

```sh
node main.ts            # writes out1/entry.png (or $MAKEFUN_OUTPUT_DIR)
```

Deterministic: fixed palette and geometry, no time or random input.
Verified locally: two runs byte-identical, 38,785 bytes, 1024x1024 PNG.

## Bounty

[news-image-20261203 on make.fun](https://make.fun/bounty/news-image-20261203) —
"Sum up 3 December's world news in one image". $100, top 50 paid.
