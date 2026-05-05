# ⚔️ Wuxia/Xianxia Discord Bot v2.0

A fully-featured cultivation RPG Discord bot. No AI required — all logic is self-contained.

---

## 🚀 Setup

### 1. Install
```bash
npm install
```

### 2. Configure `.env`
Copy `.env.example` to `.env`:
```
DISCORD_TOKEN=your_bot_token
CLIENT_ID=your_application_id
GUILD_ID=your_server_id           # optional — instant registration
EVENT_CHANNEL_ID=channel_id       # optional — enables auto world events
OWNER_ID=your_discord_user_id     # optional — enables /admin commands
```

### 3. Register slash commands
```bash
node src/deploy-commands.js
```

### 4. Run
```bash
node src/index.js
```

---

## 📋 All Commands

| Command | Description |
|---|---|
| `/begin [dao]` | Start your journey. Pick Sword / Flame / Shadow / Nature / Lightning |
| `/profile [@user]` | Full cultivation profile: realm, bloodline, stats, titles, rep |
| `/train` | Gain EXP — 30 min cooldown. Chance to earn Skill Points |
| `/mission` | Random sect mission — EXP, Stones, and crafting material drops |
| `/dungeon [name]` | PvE boss fight. 5 dungeons, scales to your realm |
| `/duel @user` | Challenge a player — turn-based battle with move buttons |
| `/forfeit` | Forfeit the active battle in this channel |
| `/techniques` | View your moveset, PP, effects |
| `/skills view` | View your Dao skill tree and what's unlocked |
| `/skills learn [id]` | Spend Skill Points to upgrade a skill |
| `/shop browse` | Browse the Sect Treasury (shows active discounts) |
| `/shop buy [item]` | Buy an item — equipment auto-equips |
| `/inventory view` | View consumables and equipped gear |
| `/inventory use [item]` | Use a consumable |
| `/inventory equip [item]` | Equip gear from inventory |
| `/craft list` | View all crafting recipes |
| `/craft materials` | View your crafting materials |
| `/craft make [recipe]` | Craft an item from materials |
| `/auction list` | Browse active player auctions |
| `/auction sell [item] [price]` | List an item for auction (24h) |
| `/auction bid [id] [amount]` | Place a bid (previous bidder refunded) |
| `/auction cancel [id]` | Cancel your listing |
| `/auction claim [id]` | Claim a won auction after it expires |
| `/gamble dice [bet]` | Roll dice — guess higher/lower/seven |
| `/gamble flip [bet]` | Flip a spirit coin |
| `/gamble beast_race [bet]` | Bet on spirit beast races |
| `/sect create/join/leave/info/list` | Manage sects |
| `/sect donate [amount]` | Donate to sect treasury |
| `/sect upgrade [id]` | Unlock sect upgrade (Sect Master only) |
| `/sect promote [@user] [rank]` | Set member rank |
| `/sectwar challenge [sect]` | Declare sect war |
| `/sectwar treasury` | View sect treasury and upgrades |
| `/fortune read` | Daily fortune + buff |
| `/fortune bloodline` | View your bloodline and passive |
| `/fortune reputation` | Check your reputation standing |
| `/fortune titles` | See all titles and which you've earned |
| `/claim` | Claim active world event reward |
| `/leaderboard [type]` | Rankings: CP / Stones / PvP / PvE / Reputation |
| `/admin event` | Trigger a world event (owner only) |
| `/admin reset [@user]` | Reset player cooldowns (owner only) |
| `/admin givestone [@user] [n]` | Give spirit stones (owner only) |

---

## 🌟 Dao Paths & Skill Trees

Each path has 6 unique skills including a **Combo Technique** and an **Ultimate Move**.

| Path | Strengths | Ultimate |
|---|---|---|
| ⚔️ Sword | ATK + Crit | Immortal Sword Art (Void Slash ×2) |
| 🔥 Flame | Special + Burn DoT | True Flame Ascension (Sun Fire ×2.5) |
| 🌑 Shadow | SPD + Evasion + Poison | Death God Descent (Death Mark ×3) |
| 🌿 Nature | HP + DEF + Healing | World Tree Avatar (Slam hits twice) |
| ⚡ Lightning | SPD + Stun + Chain | Heavenly Tribulation (all effects) |

**Skill Points** are earned by: winning duels (15% chance), dungeon boss kills, Elder Lecture world event, training at Foundation Building+ (8% chance).

---

## 🐲 Bloodlines (rolled at creation)

| Grade | Chance | Passive |
|---|---|---|
| 🐲 True Dragon | 0.5% | +20% all stats in combat |
| 🐦 Phoenix | 1.5% | Revive once per battle at 30% HP |
| 😈 Demon God | 3% | +25% ATK |
| 👼 Celestial | 5% | Special moves bypass DEF |
| 🦁 Ancient Beast | 10% | +15% HP and DEF |
| 💎 Spirit Vein | 20% | +10% EXP and Stone drops |
| 👤 Mortal | 60% | No passive |

---

## 🏟️ Battle System

- **Turn order** by Speed stat
- **8 moves** per fighter (6 Dao + 2 universal), each with PP
- **Move types:** Attack 🔴 · Special 🔵 · Defense ⚫ · Utility 🟢
- **Status effects:** Burn 🔥 · Bleed 🩸 · Stun ⚡ (with duration)
- **Stat stages:** ATK/DEF/SPD from −6 to +6
- **Combos:** Use two specific moves back-to-back to trigger a bonus
- **Ultimates:** One-time-per-battle power move, unlocked via skill tree
- **Bloodline passives:** Active automatically (Phoenix revive, Dragon stats, etc.)
- **Arena conditions:** 7 random arenas with unique modifiers per battle
- **Crit hits:** 6.25% base + Keen Edge skill bonus

---

## 🌍 World Events (auto, every 60–120 min)

Set `EVENT_CHANNEL_ID` in `.env` to enable. Events fire automatically and ping `@everyone`:

- 🏺 Heavenly Treasure — first `/claim` wins big loot
- 🌧️ Spirit Qi Rain — all claimers get bonus EXP
- 👹 Demonic Beast Tide — group reward
- 📜 Elder Lecture — EXP + 1 Skill Point
- ⚡ Tribulation Storm — massive EXP
- 🛒 Wandering Merchant — 50% shop discount
- 💎 Spirit Stone Vein — first claim wins stones
- 🏛️ Ancient Ruin — rare crafting material drops

---

## 🔧 Sect Upgrades

Unlocked by the Sect Master using the sect treasury:

| Upgrade | Cost | Effect |
|---|---|---|
| 🧘 EXP Aura | 2,000 SS | +10% EXP for all members |
| 💎 Stone Conduit | 3,000 SS | +10% Spirit Stone gains |
| 💚 Healing Pavilion | 5,000 SS | Members start battles at full HP |

---

## 📁 Data

All data saved as JSON in `/data/`. Back this folder up to preserve progress.
