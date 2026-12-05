# Miracle of Lights at LuckyPop Casino

Miracle of Lights is a Hanukkah slot for LuckyPop Casino, built on the same game engine as Christmas Slots with a full Hanukkah theme. LuckyPop is a fictional casino brand. All coins are play money and no real payments are taken.

**Play it here:** [natams.github.io/LuckyPop-Hanukkah-Slots](https://natams.github.io/LuckyPop-Hanukkah-Slots/)

## Goals

**Objective:** take a working seasonal slot and reskin it for a different holiday without changing a single mechanic, and give players a reason to come back every night of Hanukkah.

**Requirements**

* The same slot, jackpots, Hold and Win, tools and shop as Christmas Slots, with every Christmas picture, colour and text replaced
* A nightly return mechanic that fits Hanukkah: eight nights instead of twenty five days
* Mobile first, and all content editable without touching the code

## What I delivered

### The slot

* 5 reels, 3 rows and 20 paylines. Wins pay left to right from the first reel: 3 in a row for every symbol, and already 2 in a row for the Sufganiyah, Star of David and Wild. About half of all spins win something.
* 7 paying symbols: Latkes, Candle, Oil jug, Dreidel, Sufganiyah, Star of David and the Hanukkiah Wild. Every payout scales with the bet (10, 20, 50 or 100 coins), and the Winning Combos table and the jackpot meters update live.
* The Hanukkiah is Wild, and 3, 4 or 5 Bonus flames anywhere give 5, 8 or 12 free spins.
* A real casino control panel: total bet with plus, minus and Max, a round spin button and a win display.
* Winning lines are drawn across the reels, with a win banner, confetti and coin rain for big wins.

### Hold and Win

* Gold gelt coins land on the reels with a value on them. Land 6 or more in one spin and Hold and Win starts.
* The coins lock in place and every other spot empties. The player gets 3 respins, and each new coin resets the respins to 3.
* Coins pay 1, 2, 3, 5 or 10 times the bet, and filling all 15 spots doubles the total.
* It has its own sounds: a fanfare when it starts, a rattle on each respin, a chime for each new coin and rising bells as the coins are counted.

### Jackpots

* Grand (50 times the bet), Major (20 times), Minor (10 times) and Mini (5 times). At the top bet of 100 that is 5,000, 2,000, 1,000 and 500 coins.
* Glowing jackpot symbols light up dots under each jackpot. Light every dot (4 Mini, 5 Minor, 5 Major or 6 Grand) to win that jackpot plus Jackpot Spins.
* The dots are saved between visits, so players come back to finish a jackpot they nearly filled.

### Game tools

* **Freeze:** before a spin, tap reels to freeze them so they keep their symbols while the others spin.
* **Respin:** pick one reel and spin it again while the other reels stay in place.
* **Wand:** turn any symbol into a Wild.
* **Bomb:** blast a symbol and its neighbours, and new symbols drop in.

All tools can be used straight away, even before the first spin.

### Eight Nights calendar

* The calendar is a golden hanukkiah. Each of the eight candles holds a gift in a glass bubble above it, and the taller shamash in the middle is always lit.
* Gifts are lit from right to left, like real candle lighting: night 1 is the rightmost candle.
* Every gift that has already unlocked burns with a soft flame until it is opened, and opened gifts show an open box. Missed nights are never lost: a player who first arrives on night 3 can open gifts 1, 2 and 3, and the calendar stays open until every waiting gift is collected.
* Gifts grow through the week, from coins and tools to free spins, with the biggest gold gift on night 8.
* The night 8 gift grows with loyalty. Open all 7 earlier gifts for the full gift, 4 or more for the half gift, or get a small gift otherwise. The levels are set in `#grand-tiers` in `index.html`.
* During Hanukkah the calendar follows the real nights. Night 1 starts at sundown on Friday 4 December 2026, and each new gift unlocks at the next sundown, set to 17:00 local time. In the 4 days before Hanukkah the calendar stays locked and says when the first night begins. The rest of the year, each player gets their own eight night calendar starting on the day they first play. The start date, sundown time and waiting days are `data-event-start`, `data-event-sundown` and `data-event-wait` on `#app`.

### Look and feel

* Navy, royal blue, white and gold: a frosted header, dark navy panels over a night view of an old city skyline, a marquee with chasing bulbs around the title and jackpots, a blue and white ribbon with hanging gold stars above a gold framed reel window, and a big blue spin button.
* Rendered, glossy symbols on deep navy reels, and a Miracle of Lights title in blue and gold.
* Gentle falling snow with gold glitter and a string of blue, white and gold lights across the top.
* On desktop the game fits one screen with Winning Combos beside it. On mobile the reels use the full width and Winning Combos opens with a tap under the game.

### Casino frame

* LuckyPop Casino logo with Login and Signup in the header. Accounts are not connected in this build, so the forms show a message and store nothing.
* A shop with Boosts for coins and three demo Hanukkah bundles that take no payment and add nothing.
* A casino style footer with an 18+ badge, responsible gaming links and a clear note that this is not a real casino game.
* A welcome gift for new players of 1,000 coins, 2 Freezes, 1 Respin, 1 Wand and 1 Bomb, and an out of coins popup that points to the calendar and the shop.

## Swapping in your own artwork

Every picture is a separate file in `img`, so it can be replaced without touching the code. Keep the same file name.

* Slot symbols: `latkes.png`, `candle.png`, `oiljug.png`, `dreidel.png`, `sufganiyah.png`, `star.png`, `menorah.png` (Wild) and `bonus.png` (Bonus). Square PNGs with a transparent background, at least 240 by 240 pixels.
* Coins: `coin_gold.png` for value coins, and `coin_red.png`, `coin_blue.png` and `coin_purple.png` for the Mini, Minor and Major jackpot coins.
* Game title: `game_title.svg`. Casino logo: `logo.svg`.
* Backgrounds: `bg_city.jpg` behind the page and `bg_calendar.jpg` behind the calendar.
* Decorations: `snow_mid.svg`, `snow_left.svg`, `snow_right.svg` and `garland.svg`.
* Calendar: the gifts `gift_blue.svg`, `gift_silver.svg`, `gift_purple.svg`, `gift_teal.svg`, `gift_pink.svg`, `gift_navy.svg`, `gift_sky.svg` and `gift_gold.svg`. The hanukkiah itself is drawn by the game.
* Tools: `tool_freeze.svg`, `tool_respin.svg`, `tool_wand.svg` and `tool_bomb.svg`.

## The numbers

The game economy is the same as Christmas Slots, tuned with a simulation of 300,000 spins. Because this is a play money demo, it is tuned for player satisfaction rather than for the house: spins return about 129% of what is bet. About half of all spins win something, Hold and Win starts about every 100 spins and a jackpot pays about every 15 spins.

## Files

* `index.html`: the page and all content, including every message, the symbols with their weights and payouts, the coin values and jackpots, the 8 calendar prizes, the shop items and the main settings in the data attributes on `#app`
* `style.css`: the design, mobile first
* `script.js`: the game
* `img`: backgrounds, logos, symbols, coins, tools, gifts and decorations
* `favicon.png` and `favicon.ico`: the LuckyPop emblem
* `og-image.jpg`: the 1200 by 630 preview image shown when the link is shared

## Try it

Play at [natams.github.io/LuckyPop-Hanukkah-Slots](https://natams.github.io/LuckyPop-Hanukkah-Slots/), or open `index.html` in a browser. Add these test codes to the end of the address:

| Test code | What it does |
|---|---|
| `?new` | Starts again as a brand new player and shows the welcome gift. |
| `?hold` | The next spin lands 7 coins and starts Hold and Win. Works once per page load. |
| `?jp=mini` | Every spin lands a Mini jackpot symbol. Also works with `minor`, `major` and `grand`. |
| `?day=4` | Previews the calendar on that night, from 1 to 8. Use `?day=8` for the big night 8 gift. |

Codes can be combined with `&`, for example `?new&day=1` or `?jp=grand&day=8`.

Play money only. No real payments are taken, and prizes have no cash value.
