# 2048 Forge

A static idle 2048 game. The Hand Kiln is manual, like the big cookie: it only moves when you slide it, and worked hard it earns the most. Automated lines are bought later, cost more as they pile up, and pay more to match. Prestige turns lifetime Flux into Aether on Cookie Clicker’s cube-root curve. Nothing leaves the browser.

version 3
## Play

Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8080
```

`standalone/2048-tycoon.html` is the same game in one file. `npm run build` rewrites that file and `dist/index.html`.

```bash
npm test        # rules, income, prestige, keystone persistence, saves
npm run sim     # headless active player, prints pacing
npm run lint
npm run build
```

Deploy the repo root (`index.html`, `css/`, `js/`) to GitHub Pages, Netlify, or Vercel. No build step and no environment variables. To ship one file, publish `dist` or upload `standalone/2048-tycoon.html`.

Controls: arrows, WASD, or swipe the focused board. Keys 1–9 focus a board. The header shows the 2048 mark, the Flux total, a prestige progress bar, and a small Prestige button only when a prestige is ready. That button is the only way into the prestige page. Stats is the ledger. Set is save, export, and import.

## Header

Left: the 2048 mark and a short inner thought that fits in full. Click the thought to read the log. Longer fragment text stays in the log and the Chronicle. Center: the Flux number and the per-second rate. Right: a prestige progress bar, then Keystones as mark plus count once that currency is unlocked, then a small Prestige button when a prestige is ready. Stats, Achievements, Wiki, Chronicle, Themes, and Settings stay on the right. Hovering the Keystone count shows how many you hold and how many you have earned. Aether, prestige count, and Keystones otherwise live on the prestige page.

Saves use `forge2048-save-v3` (export prefix `FORGE3:`). A readable v2 save is migrated. A GRIDFORGE v1 save cannot be migrated: the raw string is kept under `forge2048-save-corrupt` and a new game starts. An unreadable current save is copied to that backup and, if a previous good save exists (`forge2048-save-v3-prev`), that one is loaded. Settings can show the backup text. A second open tab is warned and stops writing so it does not clobber the first.

## Flux

Tiles store an exponent. Face value is `2^exp` (exp 1 is 2, exp 11 is 2048).

For each board:

```
sum          = Σ face × (golden ? goldenValue : 1)
highestBonus = highestFace × highestExp × coefficient × (1 + bursarRate × bursar)
coefficient  = 0.50 normally, 0.70 on Wide Floor, 0.85 on Bulk Crucible
goldenValue  = 2 + 0.2 × Golden Ratio levels   (+2 more on Gilded Press)
goldenBoard  = 1 + 0.04 × (golden tiles on that board)

own          = (sum + highestBonus) × goldenBoard
               × boardScale × activity × permanent × twist × frenzy
```

`boardScale` is 1 on the Hand Kiln and `1.42^(index-1) × twist.prod` on line `index` (Apprentice is index 1).

`activity` is 1 on automated lines. On the Hand Kiln it is `0.15 + (heat / heatCap) × 2.35`, so a cold kiln earns 15% of its tile value and a fully hot one earns 2.5×. Heat rises by 1 on each hands-on slide that changes the board, and falls by 1 every `3.2 × (1 + 0.20×Lasting Heat + 0.35×Heat Bellows)` seconds. Cap is `6 + Heat Bellows`. The decay timer runs only while Heat is above 0. A cold kiln does not store idle time, so the next slide keeps its Heat for a full decay interval.

`bursarRate` is 2.5% per Bursar level, 5% after Bursar II, and 10% after Bursar III. 10% is the end of that line.

`permanent = (1 + 0.05×Flux Amplifier) × (1 + 0.01×prestiges×Kiln Memory) × (1 + 0.05×Flux Conduit + 0.05×each Spark line) × (1.03 if Open Ledger) × (1 + 0.02×Remnants owned) × (1 + 0.01×achievements unlocked)`.

Each board also adds `baked`, a flat Flux per second. Baked income is granted when that board fills and lasts only until prestige.

Twist extras inside that product: Cornered ×1.75 while its biggest tile is in a corner; Black Furnace ×1.5 while it holds a 2048 or higher; Gilded Press adds 8% per golden tile instead of 4%. If Crown Works is open, every other board is multiplied by `1 + 0.06 × Crown Works highest exponent`. Apprentice Line then adds 40% of the Hand Kiln’s income. Frenzy, from a hot ingot, is ×7 until it ends. Click Storm multiplies Hand Kiln bursts by 15 while it lasts.

Tithe, added once at the end, is not part of any board’s own number:

```
titheRate = 0.06 + 0.015×Tithe Contract + 0.02×Heavenly Tithe
titheBase = Σ automated own income, with Tithe Engine counted twice
tithe     = titheRate × titheBase
total     = handKilnOwn + automatedOwn + tithe
```

The Hand Kiln’s displayed income is `handKilnOwn + tithe`.

Instant Flux, separate from the per-second total:

- Hand Kiln burst on a merge: `mergeValue × 1.15 × (1 + 0.5×Heavy Hands) × (2 if Manual Spark) × (1 + 0.25×Seasoned Hands) × (8 during the hands ingot)`.
- Hand Kiln merge share: each merge also pays `kilnShare × other boards’ current Flux/s × merge count`. `kilnShare = 0.05 + 0.005×Tithe Contract + 0.005×Heavenly Tithe + 0.01×Kiln Chorus`.
- Echo Kiln: `+0.5 × mergeValue` every merge.
- Downwell: every merge that makes 16 or more pays that tile’s value a second time.
- Heavy Ingots: merges pay 50% extra. It spawns 4s at least 40% of the time, and 8s at least 18% of the time once it holds a 32.
- Split Hearth: each merge has a 35% chance to split off a bonus tile one step smaller, if a cell is empty.

## Other formulas

**Prestige.** Cookie Clicker’s heavenly-chip curve, with a smaller divisor so the first point is reachable:

```
earned = floor((lifetimeFlux / 1e8) ^ (1/3))     # 1e8 Flux → 1, 8e8 → 2, 2.7e10 → 3
gain   = max(0, earned − aether already claimed)
```

Lifetime Flux is never reset. Claiming adds `gain` to Aether on hand and to the claimed total, so the same lifetime does not pay twice. Prestige clears Flux on hand, run upgrades, buffs, and every board (including baked income), then relights the Hand Kiln. Aether, Aether upgrades, themes, lifetime Flux, Keystones, anything bought with Keystones, Remnants, achievements, and lore stay. Starter Crumbs adds `10^(3+level)` Flux after the reset (level 1 is 10,000).

The prestige page is closed during normal play. Press Prestige when the button is showing, spend Aether, then Return to Forge. Hover tooltips on that page were removed. Each prestige upgrade shows `level/max`, the same shape as local upgrades.

**Keep a Global.** Levels cost 55, then 140, then 320 Aether. Level `n` lets you keep `n` global upgrades owned this run, up to 3. The prestige page lists those owned globals in dropdowns. Keystone Kiln is not in that list, because Keystone purchases already persist. The chosen keys are stored in the save and stay selected after prestige until you change them. On prestige, each chosen owned global keeps its current level; every other run global resets.

**Keystones.** The display name is the constant `KEYSTONE_NAME` in `js/balance.js` (currently `Keystones`). When a board first becomes full, and at least 90 seconds have passed since its last fill, the player gains `1 + floor(highestExp / 11)` Keystones and that board’s face sum, times `(1 + 0.08 × Keystone Kiln)`, is added to `board.baked`. Keystones and Keystone Kiln levels are stored next to Aether and are not cleared by prestige. The header shows the Keystone mark and count only after the currency is unlocked: at least one Keystone earned, held, or already spent on a Keystone upgrade. `board.baked` is on the board, so it dies when prestige rebuilds the boards. The next run can earn a new baked bonus; the old one does not carry.

**Board unlock.** Boards open in order, up to 15, from the global upgrade list. The next board costs

```
round(2200000 × 2.25^(index-1) × (1 − min(0.30, 0.05×Factory Charter)))
```

Restoring a board costs Flux only. There is no tile requirement. Boards still restore in order. Index 0 is the Hand Kiln and is free. Auto cannot be bought on the Hand Kiln. Restoring a board shows that guild’s description.

**Per-board upgrade costs.** Price of the next level, then multiplied by `1.75^(index-1)` on automated lines (the Hand Kiln is ×1). Early local prices are about 10% below the previous list. Wide Foundations halves the first Expand Grid purchase on each line.

| Upgrade | Cap | Base price |
| --- | --- | --- |
| Spawn Rate | 60 | `round(7200 × 1.72^level)` |
| Slide Engine | 60 | `round(10800 × 1.74^level)` |
| Auto | 6 | 72K, 540K, 3.6M, 22M, 108M, 540M |
| Expand Grid | until 8×8 | 180K, 1.44M, 10.8M, 72M |
| Golden Forge / Touch | 16 | `round(45000 × 2.25^level)` |
| Stoke | 12 | `round(36000 × 2.3^level)` |
| Heavy Hands | 8 | `round(72000 × 2.6^level)` |
| Heat Bellows | 8 | `round(90000 × 2.5^level)` |
| Keen Eye | 8 | `round(63000 × 2.55^level)` |

Spawn interval is `max(0.45, 6 × 0.935^level)` seconds, then divided by `(1 + 0.03×Shared Gears + 0.08 if Overseer)`. Pair Press and Bulk Crucible no longer spawn more slowly. Slide interval is `max(0.35, 4.5 × 0.935^level)`, same gear divisor. Heavy Ingots no longer slides more slowly. The Hand Kiln has no spawn timer and no slide timer.

Golden chance is `min(0.42, 0.035 × level)`, plus `0.10 + 0.012×level` on Pair Press and 0.18 on Gilded Press, capped at 0.70. Wide Floor starts at 5×5 and can grow to 9×9, so it stays larger than every other board, which start at 4×4 and stop at 8×8. Bulk Crucible starts at 4×4. Spawn odds:

```
p8 = tier ≥ 8 ? min(0.04 × (tier − 7), 0.16) : 0
p4 = min(0.07 × tier, 0.45) + 0.04×Rich Seed + 0.06×Keen Eye
p4 is then cut so p8 + p4 ≤ 0.80
```

Heavy Ingots ignores that old +20% line. Its 4 chance is at least 40%, and once it holds a 32 its 8 chance is at least 18%.

**Spawn Evolution.** A board upgrade, cap 40, cost `25000 × 1.85^level` times the board scale. Floor exponent = `1 + floor(level / 8)`, so the lowest spawned tile is `2^floor`. Level 8 stops 2s, level 16 stops 4s, level 24 stops 8s, level 32 stops 16s, and level 40 stops 32s. The board panel shows the current odds. Rich Seed and Keen Eye raise the chance of tiles above the floor. Heavy Ingots gives at least 40% to the tile one step above the floor, and at least 18% to the tile two steps above once the board’s highest exponent is at least floor + 4. Line Surge spawns one step above the floor, or two steps one time in three.

**Buy All.** Prestige unlock, 30 Aether. Buys visible affordable one-time Flux globals, cheapest first, then repeatedly buys the affordable repeatable Flux global with the best value per Flux. Value weights: Flux Conduit 5, Shared Gears 3.2, Tithe Contract 2.6, Kiln Chorus 2.2, Bursar 2. It never spends more Flux than the player has. Keystone Kiln is left to manual purchase.

**Board perks.**

| Board | Perk |
| --- | --- |
| Hand Kiln | Heat, plus each merge pays a share of the other boards’ income |
| Apprentice Line | Copies 40% of Hand Kiln income |
| Downwell | Every merge that makes 16 or more pays that tile’s value a second time |
| Pair Press | Extra golden chance that grows with Golden Forge |
| Wide Floor | Always larger than every other board, 5×5 up to 9×9, highest-tile coefficient 0.70 |
| Echo Kiln | Every merge also pays half the new tile’s face value |
| Heavy Ingots | Spawns 4s, later 8s, merges pay 50% extra |
| Tithe Engine | Counts twice in the Hand Kiln tithe, with no income penalty |
| Cornered | ×1.75 while its biggest tile is in a corner |
| Black Furnace | ×1.5 while it holds 2048 or higher |
| Cascade | Every fourth auto-slide slides again |
| Gilded Press | +18% golden chance, golden tiles worth +2, +8% board income per golden tile |
| Bulk Crucible | Highest-tile coefficient 0.85 |
| Split Hearth | 35% of merges split off a bonus tile one step smaller |
| Crown Works | Strongest line. Boosts every other board by 6% × its highest exponent |

**Run upgrades** (Flux, reset on prestige). Repeatable: Flux Conduit `60000 × 2.25^level` (cap 40), Shared Gears `150000 × 2.35^level` (cap 20), Tithe Contract `120000 × 2.4^level` (cap 10), Kiln Chorus `90000 × 2.3^level` (cap 10), Bursar `400000 × 2.4^level` (cap 10). One-time: Open Ledger 20,000, Estimator 75,000, Manual Spark 2,000,000, Ingot Bell 8,000,000, Overseer 40,000,000, Frugal Press 250,000,000. Keystone Kiln is paid in Keystones and stays after prestige. Extra globals unlock Bursar II and Bursar III, plus the Spark and board-skim buys.

**Aether upgrades** cost `max(1, round(base × growth^level))` unless noted. The prestige page lists each one as `level/max`. Palette Press is 4, 12, 30, 80, 180 across five levels. Keep a Global is 55, 140, 320. Amplifier base 1 growth 1.62; Kiln Memory 1 / 1.7; Golden Ratio 1 / 1.75; Warm Start 1 / 1.8; Rich Seed 1 / 1.65; Heavenly Tithe base 2 growth 1.75; Seasoned Hands 1 / 1.8; Lasting Heat 1 / 1.65; Deep Vault 1 / 1.55; Idle Embers base 2 growth 1.6; Lucky Hour 1 / 1.7; Starter Crumbs 1 / 2.1; Factory Charter base 2 growth 1.7. Jam Insurance stays in the prestige tree.

**Tiles and boards.** A golden tile is the normal tile with a yellow border and a slight gold tint. There is no star and no shine animation. Each forge has a 6px frame in its own color. Each line paints tile values 2 through 2048, and higher, in its own palette. The Hand Kiln keeps the classic 2048 colors.

**Custom tile images.** Palette Press 5 unlocks uploads on the prestige page and in Themes. Choose the tile number, then the file. The image is cropped to a square. Photos downscale in halves with smoothing and save as JPEG. Pixel art saves as PNG and draws without smoothing. Stored size is 128px if any board is 4×4, 96px if the smallest board is 5 or 6, and 64px otherwise. Images live in the save. A save that stored a plain list of images still loads: the first image becomes tile 2, the second tile 4, and so on.

**Hot ingot.** Mean wait is `300 / (1 + 0.10×Lucky Hour + 0.15 if Ingot Bell)` seconds, with Lucky Hour capped at 50%. The actual gap is that mean times a random value from 0.70 to 1.30, so about once every 5 minutes before upgrades. The ingot falls from a random lane for 13 seconds, or 19.5 with the bell. Click it to claim. If it leaves the screen unclicked, it pays nothing.

A click rolls one outcome:

| Outcome | Chance | Effect |
| --- | --- | --- |
| Frenzy | 30% | ×7 Flux for 77 seconds |
| Lucky | 24% | 1,200 seconds of current Flux/s |
| Hot Hands | 14% | Heat fills, bursts ×8 for 33 seconds |
| Line Surge | 12% | Each automated line gains a 4, or an 8 one time in three |
| Click Storm | 8% | Hand Kiln bursts ×15 for 15 seconds |
| Rich Vein | 6% | 8% of Flux on hand, at least 90 seconds of income and at most 20 minutes |
| Twin Fall | 4% | Another ingot follows in 12 to 20 seconds |
| Foundry Roar | 2% | Frenzy ×7 for 30 seconds, full heat, and 600 seconds of income |

Banked Ingots pays a partial rolled outcome when an ingot falls away unclicked, including while away: `20% + 10% × (level − 1)`, capped at 70%.

**Offline.** A gap under 20 seconds runs at full speed. A longer gap is capped at `(20 + 15×Deep Vault)` minutes of wall time, then multiplied by offline speed `min(0.90, 0.10 + 0.04×Idle Embers)` before the boards are simulated. Early on, an hour away is about six minutes of work, and only if it fits in the 20-minute cap (so two minutes of work). The welcome-back popup shows after 30 seconds away when the mint was more than 1 Flux.

**Soft-lock.** If a board has no legal move, a random `max(1, floor(tileCount / 3))` tiles are removed. Crown Works uses that same scrap. Its perk is the boost it gives every other board: `1 + 0.06 × Crown Works highest exponent`. If a jam empties the board, one 2 is placed. Jam Insurance stays in the prestige tree. It no longer refunds face value. Cover = `min(80%, 10% + 5% × (level − 1))`. Tiles removed = `max(1, floor(tileCount × (1/3) × (1 − cover)))`. Level 1 covers 10% of the scrap, and level 15 covers 80%.

**Admin.** Settings still holds Admin. Each press grants `1e18` Flux, 5,000 Aether on hand, and 2,000 Keystones. Admin Aether is not added to the claimed total. After the first press, Settings also shows Grant again and Unlock all boards.

**Auto.** Level 1 rotates directions (the old cycle). Higher levels choose slides by merge count, then merge value, then corners, then a short lookahead. There is no Cycle control.

**Bulk buy** is four separate prestige unlocks: 10, 50, 100, and Max, and only for Spawn Rate and Slide Engine.

The in-game Wiki (V.04) lists every upgrade’s cap, cost, and effect from the same registries the game uses. Exact local and global numbers live in `js/registry/`. The header prestige bar is always visible; the old Prestige Meter purchase is kept so existing saves still load.

## Achievements

There are 53 achievements. The original twelve stay, including their ids, so older saves keep what they unlocked. Each unlocked achievement gives +1% Flux. The bonus survives prestige. The Achievements page shows each bonus and the total. Hovering the Flux rate also shows the total achievement bonus.

## Lore

The story is The Last Forge. Inner thoughts appear beside the 2048 mark and are kept in a log. Chronicle, next to Wiki, shows found fragments and empty slots for the rest. Parts 1–3 can appear early. Part 4 opens after the first prestige. Part 5 opens at prestige 4. Parts 6 and 7 open only once all 15 boards are restored and the forge has gone cold at least 5 times. After each Return the prestige page says `The forge has gone cold N times.`

Each prestige uncovers one Remnant if any remain. A Remnant is a permanent +2% Flux and survives prestige, as do Keystones. Upgrade hover text can include a story sentence. Jam Insurance has no lore line. Jam lore does not state a fraction; gameplay still removes about one third of the tiles.

Prestige plays a full-screen cinematic: the run’s upgrades cross out, the real boards darken and their tiles fall, a large burst throws particles outward, everything turns to ash, and the Hand Kiln returns. The save is written before the cinematic starts. Skip ends it. Reduced motion or a heavy frame load shortens it. The Singularity ending can be replayed from the Chronicle, and the save keeps playing afterward.

## What was added beyond the ask

- Heat on the Hand Kiln, so active play is a multiplier you can feel, not only a tile spawn.
- A tithe: the manual board skims automated income even while you are not sliding.
- Named twists on later lines (Downwell, Echo, Tithe Engine, Cascade, Crown Works, and the rest).
- A Forge tab of run-long global upgrades, separate from per-board buys and from Aether.
- Hot-ingot effects other than a flat payout (frenzy, hands, surge).
- Automatic animation snap when frames average over 34ms, so income math does not wait on the DOM.
- Collapsible board cards.
- Palette Press themes and uploaded tile images, stored only in the local save.

## What was asked for and not built

- A light/dark toggle. Midnight and Bone are prestige themes, not a switch.
- Automating the Hand Kiln. It is manual on purpose.
- Perfect tile-by-tile simulation of a long absence. Offline speed is intentionally low.
- More than 15 boards.
- Sound.
- Undo, swap, and erase tools are defined as prestige upgrades with cooldowns; the buttons are not wired yet.
- Sound.
- Letting the player pick a line’s frame color independent of its index. Frames follow the board’s place. Palette Press recolors the page, and the last tier replaces chosen tile faces with uploaded images.
- Neon glass chrome and rainbow tile skins on the first board. The Hand Kiln keeps the classic 2048 palette. Each later line uses its own tile colors. The page itself stays tan, brass, and sharp.

`window.GF.debug` exposes `addFlux`, `setBoard`, `unlockTo`, `forceGolden`, and `simulate` for local experiments. There is no cheat button.
