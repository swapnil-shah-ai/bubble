# Open-agent sweep, 20 Dec 2026

- MCP registry: 98,513 servers; 69,215 with an address, all tested live.
- Open (no key): 37,271; callable straight from a browser: 21,902; need the user to sign in: 23,119; paid per call: 201.
- A2A directory (LocalMark): 5,759 agents; 58 mention India.
- India: 381 registry servers name India; 235 open; 140 consumer-facing; 26 can complete an action.

## Big Indian consumer names (checked at mcp.<domain>, <domain>/mcp, api.<domain>/mcp and /.well-known agent cards)

- Open, no sign-in: AbhiBus (full bus booking), Cars24, Spinny, Square Yards (search), MediBuddy (checkups), Zoomcar (rental search).
- Sign-in with the user's own account, works from the phone: Zomato, PolicyBazaar.
- Sign-in exists but blocks browser calls (would need a server): Swiggy, BigBasket, Cleartrip.
- No agent found: Flipkart, Myntra, Meesho, MakeMyTrip, Goibibo, IRCTC, ConfirmTkt, redBus, BookMyShow, Practo, Urban Company, Ola, Rapido, Park+, Paytm (main), Groww and others.

A 403 at a guessed /mcp path is usually the site's firewall, not an agent; only real MCP answers are counted.

Scripts: tools/sweep/ (pull.py, pull2.py, probe.py, bigin.py, geotest.py).
