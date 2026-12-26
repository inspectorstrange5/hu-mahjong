# Uncle Cartwright’s Mah Jong Scorer

Photograph a mahjong hand and get its score under Chinese Official rules (MCR, 81 fan). Installs to a phone's home screen, and scoring works offline.

## Put it online (Vercel)

1. In Vercel, choose **Add New > Project** and import this repository. Leave every build setting as it is.
2. In the project's **Storage** tab, add an **Upstash Redis** database and connect it to the project. It counts photos; without it, photo reading stays off.
3. In **Settings > Environment Variables**, add `ANTHROPIC_API_KEY` with a key from https://platform.claude.com. Give the key's workspace a low monthly spend limit first.
4. **Redeploy**, so the project picks up both.

Optional variables: `DAILY_PHOTO_LIMIT` (all visitors, default 100) and `PERSON_DAILY_LIMIT` (per internet address, default 20). Days run on UTC.

Never put the API key in this repository.

## What's here

- `public/` the app: `index.html`, `engine.js` (scoring), `prompt.js` (photo instructions), `sw.js` (offline)
- `api/read.js` sends a photo to Claude and returns the tiles. The app doesn't save photos; Anthropic handles them under its own retention policy.
- `test/` run `npm test` for the server and app (needs Playwright), `node test/ui.js <folder>` for the page
- `test/fuzz.js` checks scores against [mahjong-algorithm](https://github.com/summerinsects/mahjong-algorithm) (MIT):
  `g++ -O2 -std=c++17 -I<ref> test/reference.cpp <ref>/fan_calculator.cpp <ref>/shanten.cpp -o refbin && node test/fuzz.js ./refbin 250000 1`
