# Crestline Climb (v1.2.0) — 2D Off-Road Hill Climbing Game (Web, Desktop, iOS & Android APK)

**Crestline Climb** is a cross-platform 2D physics off-road hill-climbing racing game built as an installable **Progressive Web App (PWA)** and **Android APK**. Playable with **multi-touch pedals**, **keyboard**, or **mouse** across **Android, iPhone/iPad, Windows, Mac, Linux, and Chromebooks**—featuring **10 physics vehicles**, **6 dynamic biomes**, **Day–Night headlights**, **Ghost Replay racing**, a **Public Telegram Score Channel feed**, **Mud/Spring/Log obstacles**, **Shield & Magnet power-ups**, **Stunt Combos**, **custom Paint & Decals**, **Synth Soundtrack + Haptics**, and full **offline support**.

---

## Play & Install on Any Device

### 1. Android Phone / Tablet (Direct APK + In-App Auto-Updates)
- **Direct APK Download:** [`CrestlineClimb.apk`](https://github.com/aicloude64-arch/HILL/releases/download/latest/CrestlineClimb.apk)
- **Releases Page:** [Latest Release on GitHub](https://github.com/aicloude64-arch/HILL/releases/latest)
- Open the `.apk` file on your Android device, allow **Install unknown apps** if prompted, and launch **Crestline Climb**.
- **In-App OTA Auto-Update (`@capgo/capacitor-updater`):** After installing the OTA-ready APK once, future gameplay, stage, and UI patches (`crestline-web-bundle.zip`) download and apply automatically inside the app—without needing to re-download or reinstall `.apk` files (while keeping all coins, unlocks, and custom paint saved).
- **Phone Landscape & Cutout Ready:** Adapts cleanly to compact Android landscape viewports (`max-height: 460px`), status/navigation bars, and camera cutouts.

### 2. Windows, Mac, Linux, Chromebook & Android Browser (Installable Offline PWA)
- Open the game web URL in **Chrome**, **Edge**, or any modern browser and tap **Install App** (or open **Install / App** in the top-right bar) to save it as a standalone desktop or mobile app.
- Caches all game assets locally via Service Worker for **offline play** and updates automatically when new features deploy.

### 3. iPhone & iPad (iOS Safari)
1. Open the game in **Safari** and tap **Install on iOS** (or the Safari **Share** icon).
2. Tap **Add to Home Screen** to launch fullscreen and play offline anytime.

---

## What's New in v1.2.0

1. **Public Telegram Score Channel & Ghost Racer:** Set your custom **Driver Name**, save progress locally offline with zero account login required, race a live translucent **Ghost Replay** of your personal record, and post new stage bests directly to a shared **Public Telegram Channel** where every player can see each other's scores.
2. **Two New Biomes & Dynamic Trail Obstacles:** Conquer monsoon-drenched **Muddy Jungle** and magma-lit **Volcanic Ridge**, featuring **Deep Mud Pools** (slow drag & mud splashes), **Spring Launch Ramps**, and **flexing Log Bridges**.
3. **10 Unlockable Vehicles & Trail Power-Ups:** Collect & tune **Trail Jeep 4×4**, **Mountain Cycle**, **Scrambler Moto**, **Thar 4×4**, **Apex Dune Buggy**, **Crestline Bus**, **Titan Monster**, **Bugatti Hyper**, **Tundra Tank**, and **Apex F1**, and grab rotating **Coin Magnet**, **Roll-Cage Shield** (saving you once from an upside-down crash!), and **Nitro Canister** boosters spaced cleanly every **300m**.
4. **Enhanced Graphics, Sun Rays & Metallic Paint:** Features atmospheric sunbeams, multi-layered ridge depth gradients, textured terrain strata with mineral/grass highlights, metallic-shaded vehicle bodywork, glossy canopies, custom alloy/spoked/F1 wheels, and glowing conical **Headlight Beams** after dusk.
5. **Stunt Combos, Haptics & Synth Music:** Chain airtime, wheelies, and flips into a `2x`–`3x` **Stunt Combo Multiplier**, feel optional mobile **Vibration Haptics**, and drive to a procedural **Synth Groove** soundtrack with independent vehicle engine sound profiles and balanced hard coin progression.

---

## Game Features & Screenshots

### 1. Title Screen & Quick Hub
![Crestline Climb Title Screen](docs/screenshots/01-title-screen.png)

- Tap **Drive Now** to jump straight onto your active biome.
- Open **Garage & Stages**, **Score Channel** (Telegram Feed & Ghost), **Daily Quests**, **Daily Login**, or the **Trophy Room** directly from the title screen (green badges indicate claimable rewards).
- Tap **Install / App** to install on desktop/iOS/Android or check APK updates, adjust sliders & toggles in **Audio**, or mute/unmute anytime.

---

### 2. Touch, Keyboard & Mouse Controls + Stunt Combos (Arctic Peaks & Volcanic Ridge)
![Crestline Climb Arctic Snow Gameplay and Touch Controls](docs/screenshots/04-gameplay-controls.png)

Play smoothly with **multi-touch pedals** on phones/tablets or **keyboard (`D`/`Right`, `A`/`Left`, `Shift`/`N`, `Space`/`W`, `Esc`/`P`)** on laptops & desktops:
- **GAS (`D` / `Right Arrow` / Bottom Right):** Hold to accelerate up steep grades. While airborne, holding **GAS** pitches the nose up/back for **Backflips**.
- **LIFT (`Space` / `W` / Beside Gas):** Tap to trigger a hydraulic suspension jump over jagged crests, mud pools, or bad landings (recharges automatically).
- **NITRO (`Shift` / `N` / Beside Brake):** Tap or hold to fire an afterburner surge with a live cooldown gauge for extra climbing torque and jump speed. Collect glowing blue **Nitro Canisters** on the trail to top up your charge.
- **BRAKE (`A` / `Left Arrow` / Bottom Left):** Hold to slow down or reverse on steep drops. While airborne, holding **BRAKE** levels the nose down/forward for **Frontflips** and clean landings.
- **Top HUD:** Track **FUEL %**, **Distance & Stage Best**, **Coins**, **Stunt Combo Multiplier (`2x`–`3x`)**, active **Time of Day**, **Ghost Delta**, **Magnet / Shield / Mud** status badges, and speed.

---

### 3. Muddy Jungle, Monsoon Rain & Armored Tundra Tank
![Crestline Climb Muddy Jungle Tundra Tank Gameplay](docs/screenshots/13-jungle-tank-rain-mud.png)

- **Monsoon Rain & Mud Pools:** Battle slick jungle downpours, splashing deep mud trenches, flexing wooden log bridges, and spring kickers.
- **Tundra Tank & Titan Monster:** Use tracked tank treads or colossal monster tires built with high mud resistance to power straight through thick mud and steep ridges.

---

### 4. Volcanic Ridge, Power-Ups, Combos & Day–Night Headlights
![Crestline Climb Volcanic Ridge Monster Truck Gameplay](docs/screenshots/14-volcano-night-headlights-monster.png)

- **Roll-Cage Shield, Coin Magnet & Nitro Boosters (Every 300m):** One rotating trail booster spawns cleanly every **300m**—grab **Coin Magnets** to pull nearby coins in, **Roll-Cage Shields** for a one-time **Shield Save!** flip recovery bounce, and **Nitro Canisters** to top up your boost charge.
- **Day–Sunset–Night–Dawn Headlights:** Climb past 150m on earthly tracks to experience glowing dusk skies and deep night runs lit by dual conical **Headlights**.

---

### 5. Dynamic Desert Dust & Biome Weather
![Crestline Climb Desert Dust Storm Gameplay](docs/screenshots/05-desert-dust-nitro.png)

Every biome reacts dynamically with multi-layered parallax weather particles, themed terrain props, and tire kickup effects:
- **Muddy Jungle:** Slanted rain streaks, lush palm/jungle foliage, deep mud pools, log bridges, and spring ramps.
- **Volcanic Ridge:** Rising glowing embers, jagged basalt ridges, lava vents, and thermal launch ramps.
- **Arctic Peaks:** Falling snowflakes, frosty atmosphere mist, snow-capped pines, icy boulders, slick glacier traction, and snow tire spray.
- **Red Rock Desert:** Wind-whipped blowing dust streaks, warm canyon sand haze, desert cacti, and dusty red-rock landings.
- **Meadow Ridge & Lunar Basin:** Floating sunlight motes across grassy hills and cosmic starlight glints over low-gravity moon craters.

---

### 6. Public Telegram Score Channel & Ghost Racer
![Crestline Climb Public Score Channel and Records](docs/screenshots/12-public-telegram-channel.png)

- **Driver Name & Public Channel Feed:** Customize your **Driver Name**, toggle **Auto-Post On/Off**, and share new personal bests or stage records straight to your **Public Telegram Channel** via the built-in Express `/api/submit-score` relay (or optional free Cloudflare Worker in `cloudflare-worker/worker.js` for standalone APK builds).
- **100% Free & Offline-First:** All coins, vehicles, upgrades, paint liveries, and career trophies save locally without requiring Firebase or third-party user logins.
- **Ghost Racer Replay:** Race a translucent silhouette of your personal best run on any biome and toggle Ghost Replay anytime.

**Setting up the Public Telegram Channel:**
1. Create a bot via `@BotFather` on Telegram and copy its **Bot Token**.
2. Create a **Public Telegram Channel** (so all players can view each other's posted scores) and add your bot as an **Administrator**.
3. Set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (e.g. `@your_channel_name`), and `TELEGRAM_CHANNEL_URL` (`https://t.me/your_channel_name`) in your server environment secrets (see `.env.example`). Keep secrets strictly on the server or Cloudflare Worker—never in client code.

---

### 7. Garage — 10 Vehicles & Upgrades (With Free Parts)
![Crestline Climb Garage and Vehicle Upgrades](docs/screenshots/02-garage-upgrades.png)

- Unlock and drive ten physics-tuned rides: **Trail Jeep 4×4**, **Mountain Cycle**, **Scrambler Moto**, **Thar 4×4**, **Apex Dune Buggy**, **Crestline Bus**, **Titan Monster**, **Bugatti Hyper**, **Tundra Tank**, and **Apex F1**.
- Upgrade **Engine**, **Suspension**, **Tires**, and **Fuel Tank** up to Level 5 using earned coins—or install **Free Vehicle Parts** earned from Daily Login streaks and Trophy milestones at zero coin cost.

---

### 8. Garage — Custom Paint & Decals Studio
![Crestline Climb Paint and Decals Customization Studio](docs/screenshots/10-paint-decals-studio.png)

- Switch to the **Paint & Decals** tab inside the Garage to customize every vehicle independently (including Titan Monster and Tundra Tank) with live preview rendering:
  - **Body Paint:** Pick from 8 curated racing finishes or choose any custom hex color using the color picker.
  - **Decal Patterns:** Choose between **Clean**, **Twin Stripe**, **Blaze Flames**, **Volt Bolt**, **Checkers**, and **Ridge Camo**.
  - **Decal Color & Shocks/Trim:** Match decal graphics, coil-over suspension springs, wheel hubs, spoiler fins, and driver accents—all saved locally per vehicle and rendered directly during gameplay.
  - **Factory Reset:** Restore any ride to its stock factory livery with one tap.

---

### 9. Stages — Six Distinct Biomes
![Crestline Climb Stages Selection](docs/screenshots/03-stages.png)

Switch to the **Stages** tab to unlock all six tracks, each with unique gravity, grip, weather, and terrain geometry:
- **Meadow Ridge (`1.0g`):** Rolling grassy crests, timber bridges, and occasional launch ramps.
- **Red Rock Desert (`1.05g`):** Sandstone drops and blowing desert dust gusts.
- **Muddy Jungle (`1.02g`):** Monsoon rain, deep mud pools, spring kickers, and flexing log bridges.
- **Arctic Peaks (`0.97g`):** Falling snow, icy boulders, and slick frosty climbs.
- **Volcanic Ridge (`1.07g`):** Rising embers, jagged basalt slopes, mud/lava hazards, and thermal boost ramps.
- **Lunar Basin (`0.4g`):** Ultra-low gravity craters under eternal starlight for massive stunt airtime.

---

### 10. Daily Quests — Driving Challenges
![Crestline Climb Daily Quests](docs/screenshots/06-daily-quests.png)

- Complete rotating daily challenges for **Airtime Distance**, **Clean Backflips**, **Wheelies**, **Climb Distance**, and **Fuel Can** pickups.
- Claim bonus coin payouts right after runs or from the title menu. Quests reset automatically at midnight.

---

### 11. Daily Login Streak Rewards
![Crestline Climb Daily Login Rewards](docs/screenshots/07-daily-login.png)

- Claim a **7-day streak calendar** featuring escalating **coin bonuses** and **Free Vehicle Parts** (Day 2, Day 4, Day 6, and the Day 7 Mega Cache).

---

### 12. Achievements Trophy Room
![Crestline Climb Trophy Room](docs/screenshots/08-trophy-room.png)

- Track career totals for **Distance Climbed**, **Flips Landed**, and **Vehicle Upgrades Installed** across Bronze, Silver, and Gold milestones.
- Filter trophies by category (**All**, **Distance**, **Flips**, **Upgrades**) and claim coin + free part rewards as you hit career milestones.

---

### 13. Audio & Feel Settings Panel
![Crestline Climb Audio and Feel Settings](docs/screenshots/09-audio-settings.png)

- Fine-tune procedural sound effects and soundtrack independently with sliders and instant **Test** buttons for **Music Groove**, **Engine Roar**, **Suspension Squeaks**, and **Coin Jingles**, plus toggles for **Mobile Haptics** and **Ghost Racer**, one-tap **Mute All**, and **Reset**.

---

### 14. Cross-Platform Install & In-App OTA Updates
![Crestline Climb Install and Updates Hub](docs/screenshots/11-install-and-updates.png)

- **Android APK Players (Live In-App Updates):** Checks GitHub Releases on launch, silently downloads and verifies SHA-256 `crestline-web-bundle.zip` patches in the background, and highlights **Update Ready** on the Title Screen so updates apply inside the app on next launch or tap without re-downloading the full APK (falling back to direct APK download only if native plugins change).
- **Web, Desktop & iOS Players:** Install straight from the browser for standalone offline play and automatic Service Worker updates, or grab the Android APK anytime from the same hub.
