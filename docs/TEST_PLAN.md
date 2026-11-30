# Test plan

| Command                | Coverage                                                                                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`    | Strict TypeScript checking                                                                                                                      |
| `npm run lint`         | ESLint and React Hooks                                                                                                                          |
| `npm run test`         | Inventory integrity, deterministic forwarding, firewall/NAT, port/PVID, outage, RF relationships, providers, UI controls and playback           |
| `npm run build`        | Application compilation and production bundle                                                                                                   |
| `npm run test:browser` | Production Chrome checks for WebGL, desktop and mobile, all eight demos, presentation, RouterOS status and offline origin |
| `npm run build:offline` | Self-contained browser exhibit to smoke-test from disk |

The desktop browser test records and rejects external requests. RF tests check the behavior of the model and use no hardware readings.

## Site rehearsal

1. Run the production preview on the venue computer at 1920 × 1080. Record the browser, display scale and GPU.
2. Inspect all four floors and run the eight presets in [DEMO_GUIDE.md](DEMO_GUIDE.md).
3. Leave Auto Exhibition running through several complete loops, interrupt it and send a manual packet.
4. In fullscreen, test playback, switching scenarios and focusing a floor. Disconnect the uplink and repeat.
5. Target at least 30 fps on the actual demo setup. If needed, reduce display scaling, use fewer labels, or show the RF layer only during its part of the demo.
