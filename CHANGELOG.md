# How Bubble evolved

Each version was tested on the live site (bubble.connectswapnil.workers.dev) in iPhone, Android and desktop browser engines before release. The version number shows at the top right of the site and links here.

| Version | Date | What it added |
| --- | --- | --- |
| 1.12.0 | 18 Dec 2026 | Conversation about any answer, on the device: "which one is better?", "compare 1 and 2", "is the second worth it?", "kaunsa sasta hai", "what does WL mean?", "why is this flat so cheap?". Code works out every fact; an optional open model (Qwen3.5-2B, chosen after testing nine open models on grounded answers) only re-words single-fact answers in English or Hinglish, and a reply is thrown away if it adds a number or names a different option. Device-aware: Chrome's built-in model on laptops, the open model where the browser has GPU access, plain code answers in in-app browsers or after a crash. Fixes from the first outside tester: no 0.3 GB download asked upfront, a stuck request can no longer freeze the input, the Safari engine is served from Bubble's own address. |
| 1.11.0 | 17 Dec 2026 | Follow-ups for every answer from any agent: "only morning", "under 5000", "non-stop", "only boAt", "after 6 pm", "fastest". The full result list stays on the device and is filtered there, with no new request. Dates written after a destination ("goa 24 dec") are understood. |
| 1.10.0 | 17 Dec 2026 | The schema bridge (`web/bridge.js`): each step is built from the agent's own tool description, fields are matched by meaning (`web/fieldmap.json`, 285 fields across 85 agents, built with the on-device model by `tools/fieldmap.py`), IDs are carried from one answer into the next tool, and a dry run runs before any booking. FareEagle flight booking works end to end. New agents need a data refresh, not code. |
| 1.9.0 | 17 Dec 2026 | Bubble completes requests: table booking through IndiaRestros, and any open agent's booking, order or callback tool, sent only after the user confirms on their device. Tools that move money or delete things never run. |
| 1.8.0 | 15 Dec 2026 | Any-agent fallback: matches 222 open Indian agents by meaning on the device and runs one through its own form, lookups only. 16 Dec: thesis PDF published and linked from the footer. |
| 1.7.0 | 15 Dec 2026 | Property: flats to rent or buy and new projects with their RERA check (Square Yards), a warning when rents are suspiciously low, stamp duty (AVnester), 28 more Indian agents. Registry re-checked: 66,105 MCP servers, 33,915 open, 1,866 A2A agent cards. |
| 1.5.0 | 11 Dec 2026 | First live A2A agents: AllRatesToday (currency) and What's Up In (events abroad). A private count of daily opens that records nothing about the visitor. |
| 1.4.0 | 10 Dec 2026 | First public release: the on-device meaning model, live flights and buses (Paytm Travel), trains (Yaanmitra), product prices (CheapestInIndia), dishes (IndiaRestros), memory kept on the device, the relay and the 278 generated test requests. |
| 0.2 to 1.3 | Before Dec 2026 | Built and tested privately; not recorded one by one. |
| 0.1 | Before Dec 2026 | One web address with a black command screen, the same on phone and laptop. It answered with app links only; the first tester said they could open those apps themselves. |

The thesis (`Bubble thesis.pdf`) carries the same history, with the reasons behind each step.
