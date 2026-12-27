# Shipyard

Give each proposed app change a disposable blockchain and a reviewable preview.

**In development.** This initial commit contains the product brief and an executable [Tevm](https://github.com/evmts/tevm) smoke test. The experience described below is the build target.

## The first minute

A reviewer opens two isolated preview environments for the same store, checks out in one and compares a changed refund rule in the other. Reset or close one without disturbing the other.

## Run the engine check

Use Node.js 24 and npm 11 in a fresh checkout. Installing dependencies requires network access. The test runs locally without a wallet, RPC endpoint, login or API key.

```sh
npm ci --ignore-scripts
npm test
```

Expect one passing test. In one Tevm client a contract returns 42. A second client has no contract at that address. Replacing the first contract with reverting bytecode must make the call reject. See [the runnable example](test/baseline.test.mjs).

Keep the lockfile and the pinned Tevm, EthereumJS and viem versions together. If an import fails after dependencies change, restore the committed manifests and run a clean `npm ci --ignore-scripts`. Removing `node_modules` cleans up the install. This initial check saves no user state.

## Product scope

Build a local preview manager with a CLI, an embeddable viem adapter, fixture manifests, lifecycle events and a reviewer UI. Allocate one Tevm client per preview, accept declarative data only, support named seeds, snapshots by replay, time limits, resource accounting and cleanup. Supply a sample pull-request workflow that works locally without account access.

## Interaction design

A compact preview catalog with real embedded storefronts and a comparison drawer. Provide copyable setup for an existing TypeScript project.

## Acceptance scenarios

Run ten independent previews concurrently. Prove sender balances, deployment state and clock changes never leak. Cover expiry mid-request, cancellation, bad manifests, a crashed process and reclamation. Measure warm and cold creation costs.

Read the [engineering brief](BUILD.md) for milestones and release criteria. This is a simulated environment for local fixtures. Never supply keys, personal data or funds.
