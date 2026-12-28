# Shipyard

Give each proposed app change a disposable blockchain and a reviewable preview.

This development build uses synthetic inputs and local Tevm execution. No wallet, API key or external blockchain is required. The simulation cannot move real funds. See the [engineering brief](BUILD.md) for the original goals.

## Isolate a checkout

1. Open Compare and choose two preview stores. Note their refund rules.
2. Close the comparison and check out in only one store.
3. Reload and compare again. Verify that only the selected store has a paid order.

Choose **Find** or press **Ctrl+K** or **⌘K** for the field guide. Search for a control on the current screen and use the arrow keys and Enter to focus it. Focusing a control leaves the decision to activate it with you. Escape closes the guide.

## Run locally

Use Node.js 24, npm 11 and a modern Chromium browser. Install the pinned dependencies with network access and start the local server.

```sh
npm ci --ignore-scripts
npm run build
npm start
```

Open http://127.0.0.1:4173 in your browser. Keep the server running while you explore. Stop it with Ctrl+C.

## Reproduce the checks

```sh
npx playwright install chromium
npm run verify
```

Verification runs the Tevm tests, builds the app and exercises the main workflow and keyboard navigation in Chromium at desktop and mobile widths. Use a clean checkout and an available local port for the server.

## Local data and upgrades

Use a separate browser profile for experiments. Export work you want to keep before updating. Try an existing file in a fresh profile before replacing saved state. To start over, clear site data for this origin. This also removes other demos’ local data if you run them on the same origin. Use separate ports for independent sessions.

This is a local simulation with modeled inputs. Independent release testing and production deployment remain open.
