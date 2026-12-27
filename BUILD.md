# Building Shipyard

Own the entire product from first interaction to repeat use. Treat this as a multi-week flagship project. The first working example is the beginning. Deliver a polished tool someone would choose to use again.

## Milestone 1 · Prove the core behavior

A reviewer opens two isolated preview environments for the same store, checks out in one and compares a changed refund rule in the other. Reset or close one without disturbing the other.

Implement this as an executable integration scenario first. Use real local Tevm execution for the decisive state changes, receipts and failures. Include readable contract sources and reproducible compilation for any bytecode. A simulation must expose its inputs, assumptions and exact observed outcomes. Keep modeled data separate from EVM results.

## Milestone 2 · Make the whole workflow usable

Build a local preview manager with a CLI, an embeddable viem adapter, fixture manifests, lifecycle events and a reviewer UI. Allocate one Tevm client per preview, accept declarative data only, support named seeds, snapshots by replay, time limits, resource accounting and cleanup. Supply a sample pull-request workflow that works locally without account access.

A compact preview catalog with real embedded storefronts and a comparison drawer. Provide copyable setup for an existing TypeScript project.

Support first run, meaningful edits, a repeat visit, reset, cancellation, empty data and recovery. Keep a useful sample one click away. Give the project a distinct visual identity. Include keyboard navigation, readable focus, touch layouts, screen-reader labels, clear failure messages and reduced motion. Test the principal interaction at phone and desktop widths. Remove dead controls.

## Milestone 3 · Make it trustworthy

Run ten independent previews concurrently. Prove sender balances, deployment state and clock changes never leak. Cover expiry mid-request, cancellation, bad manifests, a crashed process and reclamation. Measure warm and cold creation costs.

Write independent expected results, negative cases, integration tests and a real browser journey. Check isolation between users and runs. Set size and execution limits on imports and background work. Use local synthetic fixtures and integer units. Never handle live funds or require secrets. Measure cold start and the largest sample. Report the environment, workload, timing and specific limitations.

## Milestone 4 · Ship responsibly

Provide pinned dependencies, reproducible builds, a CI-ready command, architecture notes, an illustrated walkthrough, troubleshooting, cleanup and a changelog. Audit dependencies before release, document remaining issues, and avoid unsupported safety claims. Maintain versioned data, an upgrade fixture and a recovery procedure as soon as state persists. Test clean installation and state migration against the exact candidate. Keep failed runs visible and correct the cause of any flaky test. Record measured evidence and remaining gaps. Keep release status accurate until independent pre-release and post-release onboarding and upgrade checks have passed.
