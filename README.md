<div align="center">

# Browser Games

**Six games that run in your browser. No downloads, no accounts, no build step.**

### [▶ Play them now](https://mas0ng.github.io/browser-games/)

<a href="https://mas0ng.github.io/browser-games/"><img src="images/banner.jpg" alt="Kart Rush, Piano Drop, Car Soccer, Paint Blasters, Ditch and Random Mini Golf" width="900"></a>

Made by **[mas0ng.com](https://mas0ng.com)**

</div>

## The games

### 🏎️ [Kart Rush](https://mas0ng.github.io/browser-games/kart-rush/)

Race seven rivals round four tracks. Drift to charge a boost, grab items, and spend your coins on new karts and hats. There is a Grand Prix, a time trial, and parties of up to 8.

| | |
|---|---|
| ![Racing at Palm Bay](images/kart-rush/2-palm-bay.jpg) | ![Drifting through Neon City](images/kart-rush/3-neon-city.jpg) |

`W A S D` drive · `Space` drift · `E` use item · `Q` look back

### 🎹 [Piano Drop](https://mas0ng.github.io/browser-games/piano-drop/)

Hit the falling tiles before they slip past. Real tunes from Twinkle Twinkle to Für Elise, four difficulties, three instruments and four looks. One player.

| | |
|---|---|
| ![Canon in D on the classic board](images/piano-drop/2-classic.jpg) | ![Für Elise on the night board](images/piano-drop/3-night.jpg) |

`D F J K` by default, or pick `1 2 3 4` or your own keys in the settings. Touch works too.

### ⚽ [Car Soccer](https://mas0ng.github.io/browser-games/car-soccer/)

Rocket-powered cars and one giant ball. Boost, jump, flip and drive up the walls. Play 1v1 to 3v3 against bots, or in a party of up to 6.

| | |
|---|---|
| ![Boosting towards the goal](images/car-soccer/2-attack.jpg) | ![Chasing the ball from kick-off](images/car-soccer/3-boost.jpg) |

`W A S D` drive · `Space` jump · `Shift` boost · `Q` `E` slide and roll · `C` ball camera

### 🎨 [Paint Blasters](https://mas0ng.github.io/browser-games/paint-blasters/)

A fast first-person paint fight with ten blasters, a shop, three modes and slowed-down replays of every splat. Parties of up to 8.

| | |
|---|---|
| ![A splat in the Courtyard](images/paint-blasters/2-courtyard.jpg) | ![The loadout and shop](images/paint-blasters/3-shop.jpg) |

`W A S D` move · `Shift` sprint · `Ctrl` or `C` crouch and slide · `Space` jump · mouse to aim, fire and zoom · `R` refill · `1` to `4` switch blaster

### 🃏 [Ditch](https://mas0ng.github.io/browser-games/ditch/)

A colourful card battle. Match the suit or the number, play combos, pile on the pick-ups, and be first to get rid of every card. Up to five bots, or a party of up to 6.

| | |
|---|---|
| ![Your turn on a green table](images/ditch/2-your-turn.jpg) | ![Answering a Pile 2 at a full table](images/ditch/3-pile-on.jpg) |

Click or tap a card to play it.

### ⛳ [Random Mini Golf](https://mas0ng.github.io/browser-games/random-mini-golf/)

Nine random holes every round, from 53 holes in seven bright worlds. There is a daily course, bots to beat, ball styles to unlock, and parties of up to 6.

| | |
|---|---|
| ![A putt across Frozen Pond](images/random-mini-golf/2-frozen-pond.jpg) | ![Lining up The Moat](images/random-mini-golf/3-the-moat.jpg) |

Aim with the mouse, then hold and pull back for power. `C` shows the whole hole.

## Run it yourself

It is all plain HTML, CSS and JavaScript, so any web server will do:

```sh
git clone https://github.com/mas0ng/browser-games.git
cd browser-games
npx serve
```

Then open the address it prints. Opening the files directly will not work, because browsers block JavaScript modules on `file://` pages.

**To put your own copy online for free:** fork this repo, then go to **Settings → Pages**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save. A minute later it is live at `https://your-name.github.io/browser-games/`.

## Setting up party mode

Everything works on your own straight away. Playing with friends needs a small server to pass moves between players, and **this repo comes with that turned off**. Until you set it up, the **Party** buttons are greyed out, and pressing one says to ask the site admin to properly configure party mode.

The server is in [`party-server/`](party-server). It is a [Cloudflare Worker](https://workers.cloudflare.com), and small groups should fit within Cloudflare's free plan. You need a free Cloudflare account and [Node.js](https://nodejs.org).

**1. Say which site may use it.** In [`party-server/wrangler.toml`](party-server/wrangler.toml), put the address of your copy of the site, with no path and no slash at the end:

```toml
ALLOWED_ORIGINS = "https://your-name.github.io"
```

**2. Put the server online.** From the main folder:

```sh
cd party-server
npx wrangler login
npx wrangler deploy
```

It prints an address such as `https://browser-games-party.your-name.workers.dev`. Open it, and you should see *"The party server is running."*

**3. Tell the games where it is.** Paste that address into [`config.js`](config.js):

```js
export const PARTY_SERVER = 'https://browser-games-party.your-name.workers.dev';
```

**4. Publish the change.** Commit, push, and refresh the page. The Party buttons light up in every game except Piano Drop, which is for one player.

<details>
<summary><b>Try it on your own computer first</b></summary>

Run `npx wrangler dev` inside `party-server`, set `PARTY_SERVER` to `'http://localhost:8787'`, and serve the site locally. Pages on `localhost` are always allowed to connect, so there is nothing to change in `wrangler.toml`. Open two tabs to play against yourself.

</details>

<details>
<summary><b>If it does not work</b></summary>

| What you see | What to check |
|---|---|
| The Party button is still grey | `config.js` needs the full address, starting with `https://`. Then do a hard refresh, as browsers keep the old file for a few minutes. |
| "Could not connect" | The address in `ALLOWED_ORIGINS` has to match your site exactly. `https://your-name.github.io` is right, and `https://your-name.github.io/browser-games/` is not. Run `npx wrangler deploy` again after changing it. |
| "Could not join" | The code may be wrong, or the party is full or has closed. A party closes when the last person leaves. |
| It fails when lots of people share one connection | Raise `limit` under `JOIN_LIMIT` in `wrangler.toml`, then deploy again. |

</details>

## What is where

```text
index.html           the page that lists every game
config.js            the party server address (blank to start with)
kart-rush/           one folder per game
piano-drop/
car-soccer/
paint-blasters/
ditch/
random-mini-golf/
shared/              code and styles used by more than one game
party-server/        the optional server for party mode
images/              covers and screenshots
vendor/              three.js
```

- The 3D games use [three.js](https://threejs.org). Everything else is written from scratch, and nothing is loaded from other sites.
- All the sound is made in the browser, so there are no audio files.
- Settings, coins and best scores stay in your own browser. There are no accounts, ads or tracking.
- In a party the server runs the same rules as the page, so a changed page cannot fake a result in most games. Paint Blasters checks each player's moves and shots instead.

## Credits

Made by [mas0ng.com](https://mas0ng.com). Three.js is under the [MIT licence](vendor/THREE-LICENSE.txt), and the Inter typeface is under the [SIL Open Font License](shared/INTER-LICENSE.txt).
