# 2048 Forge context

Handoff for the revision of GRIDFORGE. Origin repo `thomas-x/tmp-bf217925edc47ab3`, branch `cursor/gridforge-2048-tycoon-cda7`. The game is a static site. Saves stay in `localStorage` under `forge2048-save-v2`. Old `gridforge-save-v1` / `GRIDFORGE1:` saves are discarded on purpose.

Play: open `index.html`, or `standalone/2048-tycoon.html`. `npm test`, `npm run sim`, `npm run build`. Deploy the repo root, or `dist/` for the single file. Full formulas are in `README.md`. This file is the map.

## What it is

The Hand Kiln (board 1) is manual-only and locked at 4×4. It does not spawn or slide on a timer. Hands-on slides (arrows, WASD, swipe) merge with classic 2048 rules and spawn a tile. Heat rises when you slide and decays when you stop. A cold kiln earns 15% of its tile income. A hot one earns 2.5×, plus an instant burst on each merge, plus a tithe of every automated line. Played, it is the best board. Left alone, it is quiet.

Automated lines are boards 2–15. Each is bought in order, costs more than the last (`900000 × 2.05^(index-1)`, Charter ×0.94 per level), and the forge must already have made a rising tile (512 before the first line, up to 16384 before Crown Works). Their upgrade prices are also scaled by `1.55^(index-1)`, and their income scale is `1.42^(index-1) × twist.prod`, so a later line is worth opening. Each line has a twist: Downwell pays again on 16+ merges, Pair Press is golden but slow, Wide Floor starts at 5×5, Echo Kiln rings the till, Heavy Ingots casts 4s, Tithe Engine counts double for the skim, Cornered pays in the corner, Black Furnace surges at 2048+, Cascade double-slides every fourth time, Gilded Press favors gold, Bulk Crucible starts at 6×6, Split Hearth sometimes spawns a pair, Crown Works pays more and scraps harder.

## Layout and art

One visual mode. Tan, brass, black ink, 2px corners, hard offset shadows. No neon chrome and no light/dark toggle. Palette Press (an Aether upgrade) unlocks Brass, Ink, Moss, Clay, Dusk, Parchment, Midnight, and Bone, then uploaded tile images.

Left column: boards, each collapsible. The selected board has a gold header and a SELECTED stamp, and it is the only one that takes manual input or shows its upgrades. A board holding the forge’s best 2048+ tile is crowned black and gold. Right column: “This board” or “Forge” (run-long global upgrades). Top bar: 2048 mark, Flux, Aether, Prestige, Stats, Set. Prestige and Stats are their own pages with Return to Forge.

Tile faces stay on the classic 2048 palette through 2048. Higher tiles go black on the Hand Kiln, earth-browns on lines 2–9, and stronger oxblood, verdigris, bone, and black-gold on lines 10–15.

## Economy in one pass

Per board, per second:

```
sum = Σ 2^exp × (golden ? 2 + 0.2×GoldenRatio [+1 on Gilded] : 1)
bonus = highestFace × exp × coeff × (1 + 0.05×Bursar)
coeff = 0.5, or 0.7 Wide Floor, or 0.85 Bulk Crucible
own = (sum + bonus) × (1 + 0.04×goldens) × boardScale × activity × permanent × twist × frenzy
```

`permanent = (1+0.05×amp) × (1+0.01×prestiges×Kiln Memory) × (1+0.05×Conduit + sparks) × 1.03 if ledger`.

Keystones (`KEYSTONE_NAME` in `js/balance.js`) are earned by filling a board and persist across prestige, with anything bought with them. The baked Flux/s from that fill lasts only for the current run.

Undo, Swap, and Erase are prestige tools on each board. Each has one charge. The rest is 24h, 12h, 6h, 3h, then 1h. A charge is spent only on a successful use, and the timestamp is part of the save. Undo restores the selected board’s last move and the Flux that move paid. Swap and Erase pause that board’s auto-slide while a tile is being chosen. The wiki is V.04.

```
total = handOwn + Σ autoOwn + tithe
tithe = (0.06 + 0.015×Tithe Contract + 0.02×Heavenly Tithe) × auto income
```
Tithe Engine’s income is counted twice inside that base.

Aether:

```
floor((lifetimeFlux / 1e8)^(1/3)) − aether already claimed
```

The Cookie Clicker divisor is 1e12. 1e8 is the tuned value so the first point lands around a 50-minute optimal session instead of never. Lifetime Flux is not reset.

Hot ingot: mean `600 / (1 + 0.12×Lucky Hour + 0.15 if Bell)` seconds, jittered by 0.7–1.3. Banner 12s (18s with the bell). Click: 40% frenzy ×7 for 26s, 30% lucky = 900s of income, 20% hands (full heat, bursts ×8 for 18s), 10% surge (extra 4s/8s on every line).

Offline: gaps under 20s are full speed. Longer gaps are capped at `20 + 15×Deep Vault` minutes, then multiplied by `min(0.9, 0.10 + 0.04×Idle Embers)` before simulation. Early offline is about 10% speed and a 20-minute cap.

Soft-lock: remove every tile of the highest exponent, then a random `floor(25%)` of what remains. Crown Works removes another 10%. An empty board gets a single 2. Jam Insurance refunds half the face value; otherwise nothing.

Buy Max is locked until the Bulk Lever (18 Aether) and only covers Spawn Rate and Slide Engine.

## Files

`js/format.js` numbers. `js/registry/` upgrades, boards, achievements, icons. `js/balance.js` formulas and `KEYSTONE_NAME`. `js/engine.js` moves, income, sim, prestige, ingots, soft-lock. `js/storage.js` version 3, with a previous-good copy and a corrupt backup. `js/ui.js` pages, wiki, achievements. `js/main.js` clock, tab warning, debug API. `scripts/balance-sim.js` slides the kiln with the high Auto heuristic. `scripts/build.js` inlines the standalone file.

## Balance sim (seed 7, skilled slides, no prestige reset, 8 hours)

- First Aether available: 57 minutes, gain 1.
- Second board (Apprentice Line, needs a 2048): 1 hour 11 minutes.
- At 8 hours: 8 of 15 boards, best tile 16384, income about 9.3M/s, lifetime Flux about 58B. Globals, locals, and the board list are not maxed.

## Known limits

- Offline does not replay wall-clock second by second. That is the weak idle on purpose.
- Custom tile images are resized to 48×48 JPEG and capped at six, so a save stays small.
- `GF.debug` can mint Flux from the console.
- Looking ahead in Auto (Merge Computer 4+) is skipped when the frame budget is tight or the sim is catching up, so a lagging tab merges a little more simply. The income integral still uses the real board.
