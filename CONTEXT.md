# 2048 Forge context

Revision 4 handoff. The game is a static site. Saves stay in `localStorage` under `forge2048-save-v3` (`FORGE3:`). A readable v2 save is migrated. A GRIDFORGE v1 save is discarded, and the raw string is kept as a backup.

Play: open `index.html`, or `standalone/2048-tycoon.html`. `npm test`, `npm run lint`, `npm run sim`, `npm run build`. Full formulas are in `README.md`. The in-game Wiki is V.04 and is kept in sync with that README.

## What it is

The Hand Kiln is manual-only and stays 4×4. Heat rises when you slide and decays only while Heat is above 0. A cold kiln earns 15% of its tile income. A fully hot one earns 2.5×. Each Hand Kiln merge also pays a share of the other boards’ income, starting at 5%.

Automated lines restore in order for Flux alone. There is no tile gate. Unlock cost is `2.2M × 2.25^(index-1)`, reduced by Factory Charter up to 30%. Later line upgrade prices scale by `1.75^(index-1)`. Income scale is `1.42^(index-1) × twist.prod`.

Current perks: Apprentice Line copies 40% of Hand Kiln income. Downwell pays a 16+ merge again. Pair Press has extra golden chance. Wide Floor stays larger, 5×5 to 9×9. Echo Kiln pays half the new tile again. Heavy Ingots spawns 4s, then 8s, and merges pay 50% extra. Tithe Engine counts twice in the tithe. Cornered pays ×1.75 in a corner. Black Furnace pays ×1.5 at 2048+. Cascade slides again every fourth auto-slide. Gilded Press favors gold. Bulk Crucible uses a 0.85 highest-tile coefficient. Split Hearth sometimes leaves a smaller tile. Crown Works boosts every other board by `6% × its highest exponent`.

Spawn Evolution raises the lowest spawned tile every 8 levels. The board panel shows the current spawn odds.

## Layout

Header: 2048 mark and a short inner thought on the left, Flux in the center, prestige bar, Keystones after unlock, and a Prestige button only when a prestige is ready. Stats, Achievements, Wiki, Chronicle, Themes, and Settings are on the right.

Boards are on the left. The Forge tab restores the next board and buys run globals. Buy All, once unlocked, spreads spending across repeatable globals and never spends more Flux than the player has.

## Prestige, lore, achievements

Aether is `floor((lifetimeFlux / 1e8)^(1/3))` minus Aether already claimed. Prestige plays a skippable full-screen cinematic and saves before it plays. Keystones, Remnants, achievements, and lore survive prestige. Each Remnant is +2% Flux. Each achievement is +1% Flux. There are 53 achievements.

Lore is The Last Forge. Chronicle shows found fragments and empty slots. Parts 1–3 can appear early, Part 4 after the first prestige, Part 5 at prestige 4, and Parts 6–7 only near the end. Jam Insurance has no lore line. Jam lore does not state a fraction. A jam removes about one third of the tiles, reduced by Jam Insurance.

## Files

`js/format.js` numbers. `js/registry/` upgrades, boards, achievements, lore, icons. `js/balance.js` formulas. `js/lore.js` fragments and Remnants. `js/engine.js` rules. `js/storage.js` saves. `js/ui.js` pages. `js/main.js` clock and input. `scripts/balance-sim.js` pacing. `scripts/build.js` standalone file.
