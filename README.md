# Rift Advisor

A personal League of Legends companion. Pick your champion and the enemy team, and it gives the strongest build from the current meta, combined from two statistics sources and adapted to your game. It also analyses the games you play.

## Start

- **Desktop**: double-click **Rift Advisor** on the Desktop (or in the Start Menu). It starts the server hidden, opens the app in its own window, and the server stops by itself 20 minutes after you close the window.
- **Manually**: `npm start`, then open http://localhost:5177.
- **Recreate the shortcuts**: `npm run install-desktop`.

You only need Node.js 20 or newer. Press `/` anywhere to open the champion picker.

## Features

- **Best build**: U.GG statistics (popularity and win rate, very large samples) are combined with coachless.gg (WPA, "win probability added"), then adapted to the enemy team. Items recommended by both sources get a ✓. Swaps for your game are highlighted in teal, each with a reason.
- **Sources compared**: a side-by-side view of U.GG and coachless.gg (keystone, start, core, boots, spells, win rates), an agreement score, and coachless late items with their WPA. Rune pages that clearly perform better are suggested.
- **Any rank mix**: presets (All, Platinum+, Emerald+, Diamond+, Master+) or any combination of single ranks. The data is merged by summing wins and games. **Use my rank** reads your solo/duo rank from the League client. The default is Emerald+.
- **Champion picker**: filter by lane and by class. Opening an enemy slot pre-filters its lane.
- **Abilities**: click an ability to open a discreet corner player with Riot's preview clip, tabs for P/Q/W/E/R, and cooldown, cost and range. Hover for a quick inline preview.
- **Game insights (My games)**: read from the League client's local match history (read-only). For every game:
  - an impact score from 0 to 100, plus your place among the 10 players, using role-aware weights compared with the game average
  - kill participation, damage, gold and objective shares, damage per gold, CS/min, vision/min, CS at 10 and gold difference at 15 against your lane opponent
  - the full scoreboard
  - coaching tips, including a check of whether you answered the enemy team's threats (anti-heal, MR, armor and so on)
  - trends across games, recurring focus areas, and per-champion stats

  Games are stored locally, so insights also work with the client closed. While the client runs, new games sync every 3 minutes, and your most played champions are pre-loaded.
- Also included: matchups, best teammates, champion profile (LoL Wiki), official patch changes, a tier list per role and rank selection, skins, import from champion select, and English/Romanian.

## Scripts

| Command | What it does |
| --- | --- |
| `npm test` | unit tests (insights engine), API edge cases and security, a build sweep on 25 champions |
| `npm run test:full` | every champion × 5 rank selections × both languages |
| `npm run check` | checks every upstream source (latency, size, expected format), useful after a patch |
| `npm run update` | forces a full data update |
| `npm run install-desktop` | (re)creates the icon and the Desktop and Start Menu shortcuts |

## Performance

- Builds answer in about 0.3 s from cache. Slower extras (matchups, duos, coachless) are loaded in a second request, so the page never waits on them.
- Every source is cached on disk and in memory and served stale-while-revalidate. Concurrent requests share one download, and failing sources are not retried for 90 s.
- Static files and API responses are gzipped. Memory use is roughly 60–120 MB.

## Data sources

Riot Data Dragon, Riot patch notes, U.GG and coachless.gg statistics (undocumented endpoints, used here for personal use), League of Legends Wiki (CC BY-SA), CommunityDragon, Riot's ability clip CDN, and your League client (read-only).

Rift Advisor was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.
