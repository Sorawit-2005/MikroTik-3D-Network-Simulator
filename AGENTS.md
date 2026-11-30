# MikroTik 3D Network Simulator

Read [README.md](README.md) for startup and [docs/HANDOFF.md](docs/HANDOFF.md) for the architecture, file inventory, known issues, and verification steps. The handoff describes the current implementation. Older rehearsal results in [docs/DELIVERY_REPORT.md](docs/DELIVERY_REPORT.md) are historical.

- Edit the React and TypeScript source and regenerate the portable HTML with `npm run build:offline` when shipping a new exhibit snapshot.
- Preserve the original dark campus dashboard and Thai visitor controls when changing behavior outside the layout itself. Packet behavior belongs in the simulation engine. The 3D scene displays the engine's result.
- Run the simulator offline without `.env.local`. For live status, keep RouterOS credentials and private keys local, use the server-side gateway and verify HTTPS. The gateway reads status from CHR. The 3D campus and packet playback use the in-browser model.
- Run the relevant tests listed in the handoff before reporting a change as verified. Identify whether a reported RouterOS result came from a fixture or from a booted CHR.
