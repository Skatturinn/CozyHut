# CozyHut

A cozy fishing RPG for the browser, in development. An Android app will wrap the same game later.

- `game/`: the source. `core/` holds the rules and never touches the screen, `render/` draws the 3D world, `ui/` is the panels, `ai/` is villager chat.
- `docs/`: the built site that GitHub Pages serves. Don't edit it by hand.
- `tests/`: checks for the rules, saves and shop talk.

## Working on it

    npm install
    npm test
    npm run build

Pages is set to serve `docs/` from the `main` branch, so building and pushing updates the live game.

## Chat models

Villagers use scripted lines until a model is loaded. In the game, **Test > Chat model** switches between Qwen3.5 0.8B, Qwen3.5 2B and, on computers only, Gemma 4 E2B. They download once from Hugging Face, then run on the player's own device (WebGPU is needed). Nothing typed is sent to a server.
