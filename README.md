# Bubble : a personal agent that lives on your device

**Read the full thesis as a PDF : [Bubble thesis.pdf](Bubble%20thesis.pdf)** (29 pages, updated 23 Dec 2026, v2.4) · **What changed in each version : [CHANGELOG.md](CHANGELOG.md)**

Swapnil Shah · December 2026 · Live at [bubble.connectswapnil.workers.dev](https://bubble.connectswapnil.workers.dev)


## Bubble in one page

Bubble is a personal agent that runs on your own phone or laptop. You say what you want once. Bubble works out what you mean on your device and then asks the agents that companies publish for their own services (flights, trains, shopping, food) and brings the answers back to you.

The bet is simple. Every company will soon publish an agent for its service, the way every company once published a website. People will not want to talk to forty company agents. They will want one agent of their own that talks to all of them for them, remembers them and works only for them. Bubble is that agent, built so that it needs no server of its own to think.

**What exists today :** a public version at [bubble.connectswapnil.workers.dev](https://bubble.connectswapnil.workers.dev), v2.4 beta. An on-device LLM reads every message, in English, Hinglish or Indian scripts, and decides what to do. Bubble returns live buses, trains, flights, product prices, restaurant dishes and homes to rent or buy from companies' own agents, and takes follow-ups on any answer ("sasta wala", "only 3A", "you decide"). It finishes a bus booking with AbhiBus in the conversation: you choose from the free seats, AbhiBus checks the fare, then holds the seats and gives a payment link, and the ticket status can be checked after paying (tested end to end on the live site, 22 Dec 2026). It also gives a store’s delivered price to your pincode through Shop. Table requests through IndiaRestros and flight bookings through FareEagle were built in 2.0 and have not been re-tested end to end since. Your details go out only after you confirm them on your device. For anything else it searches a list of 26,550 open agents worldwide, refreshed every day, and runs the chosen agent’s own tools for lookups, such as today’s top gainers from NSE’s own server.

**What does not exist yet :** Bubble never takes payment: a booking ends on the company’s own page to pay. Zomato, Swiggy and Cleartrip admit only apps they have approved, so no food order can be placed through an agent yet; Bubble shows real dish prices and opens the restaurant’s own menu. Servers that can only be installed on a computer, not called over the web, are not usable from Bubble yet, and no weekly check of company websites for unlisted servers runs yet. A new request takes about 10 to 15 seconds on an iPhone, because the LLM is called several times. That is the gap this document is honest about.

**Who built it :** Swapnil Shah, as a working experiment, with Claude writing the code. This document lays out the thesis, the architecture, every file, the evidence and the commercial model so that anyone can test it and push back.

**What it looks like on an iPhone (v2.3.3, 21 Dec 2026) :** on a first visit Bubble says which model it picked for that device and why, before anything is downloaded. The second screen shows "kal pune se goa bus" answered with live buses from AbhiBus’s agent, each with its price and a Pick button. Both were captured on the live site at iPhone screen size in Safari’s browser engine.

![Bubble's first visit on an iPhone-sized screen, v2.3.3](docs/bubble-home.png)

![Live buses from Pune to Goa from AbhiBus's agent, v2.3.3](docs/bubble-results.png)

## The problem : one app per task

A trip to Goa today means a bus app, a train app, a flight app and a hotel app, each with its own login, its own search and its own way of tracking you. The person does the comparing, the remembering and the switching. Each app sees only its slice and each one wants the whole relationship.

Two open standards are changing this.

- **MCP (Model Context Protocol) :** a company exposes its service as tools an agent can call, such as `search_flights` or `add_to_cart`. Think of it as a menu an agent can read and order from.
- **A2A (Agent to Agent) :** a company's own agent accepts a task from another agent and returns a result, asking questions back when it needs to.

With these, a **vertical agent** is a company's agent for its own service (Paytm Travel's agent for flights and buses). A **horizontal agent** is yours : it sits across all of them, understands you and decides which vertical agent to ask. Bubble is a horizontal agent. Most vertical agents today are MCP servers: menus of tools that an agent calls. Their next step is A2A, where they take a goal and act on it. This document calls both vertical agents, because one grows into the other.

## How a request flows

From v2.3 the on-device LLM reads every message first. Code never decides what you meant; it is the harness around the LLM.

1. **Guard (code).** Tricks to change Bubble, hacking, paying bills or moving money, and impossible trips (a train to Pakistan) are refused before anything else runs.
2. **Understand (LLM, call 1).** The LLM reads your message as you typed it, in any script or language, together with what is on screen, what Bubble last asked, and your previous request (as words and as fields). It decides the kind of message (a new job, a question about the results, "you decide", a missing detail, chat or a refusal) and the details: the job, places, date, budget, and a short search phrase. A short add-on is read against the previous request by the LLM: “eggless” after a birthday cake is an eggless birthday cake; “pg instead” after 1 BHK flats is PGs in the same area.
3. **Check (harness).** Only values you actually said, in this message or the previous request, are kept. The LLM is asked once more, with a note, when its reading contradicts plain signs in the message: two places named but one missing, results on screen but read as a new job, a job type that clashes, or words you said that its reading leaves out. The final reading is the LLM’s.
4. **Find (finder.js).** Bubble’s list of open agents worldwide is searched with your own words plus the LLM’s search phrase; when you name a company, its own agent comes first, by meaning if the optional 0.3 GB search model is on the device, else by words. This retrieves candidates; it decides nothing.
5. **Choose (LLM, call 2).** Where Bubble has a company agent for the job the LLM named (buses, trains, flights, food, shopping, homes), that agent is used without a second call, unless you named another company whose own agent does the job. Otherwise the LLM picks among the open agents found, or says none does the job, which becomes an honest “not yet”.
6. **Act.** For a company agent Bubble has its own flow for, the LLM’s fields (job, places, item) go to that agent as they are; code only adds what you told Bubble yourself, such as your home area, and turns the date into the agent’s format. For an open agent the LLM picks its tool and fills it (call 3). The agent is called over MCP or A2A. Anything that sends your details needs your Confirm; anything that pays, deletes or signs in never runs.
7. **Reply (LLM, call 4).** One short line describing the results; it is dropped if a price in it does not belong to an item it names, if a ‘cheapest’, ‘top’ or ‘first’ is not true of the results, if it makes a judgment the harness cannot check, or if it tells you to book or buy.
8. **Next message.** It goes back to step 2 with the results and the previous request as context. When the LLM reads it as about the results, a second LLM call turns it into one action (filter, pick, compare, answer, ask the company) and the harness carries it out on the device with no new request. Two direct commands skip the LLM: a pincode for a store’s delivered price, and connect or disconnect an app.

## The on-device model, explained simply

***From v2.3 an on-device LLM is mandatory: no intelligence, no Bubble.*** Only with an LLM deciding every step is Bubble an agent; without it, it would be an automation website. On the first visit Bubble says which model it picked for that device and why, downloads it once with one tap and keeps it in the browser. Nothing you type leaves the device to be understood.

A second, much smaller model (0.3 GB) turns sentences into meaning numbers. It is an optional download used only to search Bubble’s list of agents by meaning; it never decides what you want. Until v2.2 this meaning model and code understood requests and the LLM was optional. That broke the thesis and was reversed in v2.3.

The meaning model used for search was chosen by testing three on the same unseen messages, including a final set of 22 Hinglish messages nobody tuned on :

| Model | Size | Test set 1 (30) | Test set 2 (18) | Hinglish exam (22) |
| --- | --- | --- | --- | --- |
| EmbeddingGemma 300M (chosen) | 0.3 GB | 28 | 17 | 19 |
| BGE-M3 | 0.6 GB | 27 | 17 | 15 |
| Granite 107M | 0.1 GB | 28 | 15 | 14 |

### Bubble’s intelligence (from 1.14, mandatory from 2.3)

Bubble’s reasoning model runs entirely in the browser. From 1.14 to 2.2 it was an optional download that helped only with follow-ups. From 2.3 it is required and reads every message first (see How a request flows). The model reasons; Bubble’s code, the harness, decides what is allowed and carries it out.

- One model per device, chosen by what it can do, never by its operating system or app name. Where the browser can use the graphics chip: Ternary Bonsai 2 2B (520 MB) on phones such as the iPhone 15 Plus, Bonsai 2 4B (1.1 GB) or Qwen3.5-4B (2.8 GB) on stronger devices. Where it cannot, including WhatsApp’s built-in browser, the model runs on the processor: Qwen3.5-2B (1.3 GB) on laptops, Qwen3.5-0.8B (533 MB) on phones, with a note that replies are slower and will get faster as Bubble improves. Browsers that can run neither, such as Internet Explorer, are asked to open Bubble in Chrome, Safari, Edge or Firefox. If a model ever makes the page reload, Bubble remembers and offers the next smaller one.
- **How it was chosen.** 36 small open models sat a 37-case exam built from Bubble’s real follow-ups. Qwen3.5-4B scored 31, Qwen3.5-2B 29 with worked examples, Bonsai 2 4B 28 and Bonsai 2 2B 22. Nothing under 1.3 GB scored above 22. Bonsai 2 2B was the only one that ran on an iPhone 15 Plus without crashing; the 4B ran out of memory there.
- **The model proposes, the harness disposes.** The model returns one action (pick, filter, compare, answer, ask the company’s agent, new search). The harness checks it against the results, fixes predictable slips (“CC and 3A” means either class), carries it out in code and drops any answer containing a number that is not in the results.
- **A small context layer.** Each turn the model sees the last request, which vertical agent answered, the results as structured fields, recent messages and what the user told Bubble. Every follow-up goes to the model; the harness then carries out the one action it chose.
- **Open and on the device.** The engine is Mentria’s WebGPU engine (MIT licence), the models are Apache 2.0, and the files are served from Bubble’s own address. The model stays in the browser until the user removes it under Memory; nothing the user types leaves the device.

### Bubble does the job (v2 beta)

From v2 beta, Bubble finishes a task in the conversation wherever a company’s agent allows it.

The first is bus booking with AbhiBus, across India, private operators and state RTC buses. You ask for a bus, pick one, choose seats and stops, give names and a number, and see a Review screen with every detail that goes only to AbhiBus. Seats are held and the payment link comes back only after you tap Confirm. You pay on AbhiBus.

Every step runs on the company’s own MCP tools, with no company-specific code. The same generic runtime reads any agent’s tools, turns its lists into choices, carries your choices into the next step and stops at Review. It was run across all 203 open agents in Bubble’s index: 114 answer with nothing to fill, and 23 of 26 that can complete a task reached Review and Confirm in the 2.0 run. That run did not catch the AbhiBus seat and bus-reference faults fixed in 2.3.4, and it has not been re-run since.

You can answer each step in your own words. A choice from the agent’s own list (a seat, a stop) is matched to your words by code; free-form details such as names and ages are filled by the on-device LLM, and code keeps only values you actually said. Moving the list matching to the LLM too is open work.

The rules are fixed in code. Creating or reserving something needs your Confirm. Paying, moving money, deleting and creating accounts never run. Sign-in, when a company requires it, happens on that company’s own page, stays between you and the company, and Bubble opens no session and stores nothing.

Zomato refuses at its sign-in page because only apps it has approved may connect (checked on a real iPhone, 22 Dec 2026). Shop (Shopify stores that deliver to India) gives the delivered price to your pincode and opens the exact item in the store’s own checkout.

## Off the algorithm

Search for a flight in an app today and the next day Instagram shows you hotels in that city. That happens because the app carries tracking code from ad networks, knows who you are through your login and shares what you looked at. Your intent becomes an input to someone else's feed.

Bubble is built so that this chain never starts. What you ask Bubble does not show up in LinkedIn, X, Instagram or any other feed, for five concrete reasons :

1. **No tracking code :** the Bubble page loads no analytics, no ad pixels and no third-party scripts. Every file it runs comes from its own address.
2. **No identity :** there is no account, no login and no cookie that names you. A vertical agent receives a search such as "bus, Pune to Goa, 11 Dec" with nothing attached that says who asked.
3. **No server memory :** what Bubble learns about you (home area, diet, usual apps) is stored only in your browser. Bubble's own relay forwards requests and keeps nothing.
4. **No feed of its own :** Bubble has no ranking engine tuned for engagement and no ads. Results are ordered by what you ask for, such as cheapest, fastest or night buses.
5. **No resale :** there is no data to sell because none is collected.

One honest limit : the companies' agents still rank the results they return. The moment you tap through to their page to pay, their own tracking applies. Bubble keeps you off the algorithm until you choose to step onto a company's site.

## Which vertical agents let Bubble in

Open standards do not mean open doors. A December 2026 sweep of the registry, the directories and Indian company announcements found 38 Indian vertical agents: 14 answer anyone, 20 accept a user's own login and 4 admit only apps they have approved. Bubble has its own flows for the agents named in the table below. For everything else, a schema bridge offers the open agents whose descriptions match the request and runs them from each agent's own description of its tools. Lookups run straight away; bookings, orders and callback requests run only after the user confirms; tools that move money or delete things never run.

| Vertical agent | Access for outside agents | What Bubble gets today | Asked |
| --- | --- | --- | --- |
| AbhiBus (MCP) | Open, no login | Buses across India, private and state RTC: free seats to choose from, boarding and drop points, the fare check, seats held with a payment link after Review and Confirm, and the ticket status (tested end to end, 22 Dec 2026) | Not yet |
| Paytm Travel (MCP) | Open, no login | Live flights and buses with prices and booking links | Wrote 10 Dec 2026 for a hold-seat action and referral codes |
| Yaanmitra (MCP) | Open, no login | Trains with every class, fare and seat status, plus bus, flight and cab fares on the route | Wrote 10 Dec 2026 for booking deep links |
| Kiwi.com (MCP) | Open, no login | Flights abroad with prices and booking links | Not applicable |
| CheapestInIndia (MCP) | Open, no login | Product prices across Indian stores | Wrote 10 Dec 2026 for an accessories flag and affiliate codes |
| Shop (UCP) | Open, no login | Shopify stores that deliver to India: the delivered price to your pincode and the exact item in the store’s own checkout | Not applicable |
| IndiaRestros (MCP) | Open, no login | Dishes and menu prices by area; dine-in places and table booking requests, sent after the user confirms (built in 1.9; not re-tested since); Menu opens the restaurant’s full menu | Wrote 10 Dec 2026 for an order action |
| Zomato (MCP) | Approved apps only | Nothing: its sign-in page refuses Bubble | Wrote 10 Dec 2026 |
| Zerodha Kite, Upstox (MCP) | User logs in once | Login built, not re-tested in this version; features not built | None needed |
| Swiggy (MCP) | Approved apps only | Nothing yet | Applied 9 Dec 2026; asked again by email 23 Dec 2026 |
| Cleartrip (MCP) | Approved apps only | Nothing yet | No public partner contact found |
| Square Yards (MCP) | Open, no login | Flats to rent or buy, new and under-construction projects with RERA numbers, RERA completion dates, units booked and the median price from registered sale deeds. Bubble flags rents below half the area's usual rent and projects past their RERA completion date | Not yet |
| AVnester (MCP) | Open, no login | Stamp duty and registration estimates by state and city | Not yet |
| 26,550 open agents worldwide in the daily list, 203 Indian ones with full tool details (MCP); among them NSE’s official market data servers | Open, no login | Used through the schema bridge: IPO grey-market premiums, insurance policy clauses, pincodes, gold rates, panchang and more. Some also take bookings, orders or callback requests, among them FareEagle (flights and hotels, booked end to end after a dry run in 1.10; not re-tested since) | Not applicable |
| eCourtsIndia, India Property Register, IndiaCos (MCP and A2A) | User logs in; paid per call | Not used yet: Bubble keeps to free agents for now | Not applicable |
| Uber, Ola, Rapido, IRCTC, NoBroker, MagicBricks, 99acres, Housing.com | No public agent | Bubble opens their app with the trip filled in | Not applicable |

A few Indian data companies now publish A2A agent cards (IndiaInsurances, IndiaRestros, IndiaCos, India Property Register), but no consumer app does, so Bubble's first live A2A agents are global : AllRatesToday answers currency questions ("100 dollar in rupees") and What's Up In answers events in 75 cities abroad ("what's happening in Dubai this weekend"). Bubble hands each one the goal in plain words and that agent decides how to answer. Over MCP Bubble fills every field of a company's tool itself; over A2A it states the goal and the other agent works out the rest.

## The evidence : tests and numbers

Every claim in this document rests on something that was run, not assumed. The numbers below are what came back.

**How many agents exist.** Bubble read the full public MCP registry : 331,902 entries describing 85,676 distinct servers, of which 59,759 can be reached over the internet. Bubble keeps its own searchable index because the registry's search only matches names. A full re-check on 15 Dec 2026 of 66,105 remote MCP servers (the whole registry plus the allagents.app directory) found 34,729 that answer without a login, 22,119 that need one and 9,257 that no longer respond; the index holds 33,915 distinct open servers. Bubble also keeps 1,866 public A2A agent cards. A wider sweep on 20 Dec 2026 counted 98,513 MCP servers, tested 69,215 of them live and found 5,759 A2A agents; the index figures above are from 15 Dec. Since 23 Dec a daily job on GitHub keeps Bubble’s live list current without anyone’s work: it gathers new servers from the registry, GitHub, news feeds and a manual list, tests each one live and publishes the open ones (26,550 on 23 Dec). The registry alone is not enough: NSE’s official MCP servers are not in it.

**How well Bubble understands (v2.3, on-device LLM).**

| Test | Messages | Result | Note |
| --- | --- | --- | --- |
| Follow-ups on results, with the harness’s re-ask | 24 | 24 passed | Bonsai 2 2B, the iPhone model |
| Model exam, 36 small open models | 37 | Best 31 (Qwen3.5-4B); Bonsai 2 2B 22 | Built from Bubble’s real follow-ups |
| New-job exam | 160 | 77 run so far | Reported when all 160 are run |
| Live audit, 21 Dec 2026 | 7 journeys | All passed after one fix | Bus, food, train, shopping, refusals, news, delivered price to a pincode |

Until v2.2 a 0.3 GB meaning model and code did the understanding and scored 23 of 25 on a final exam nobody tuned on. That score does not describe v2.3.

**How fast and how heavy (v2.3).**

| Measure | iPhone 15 Plus (graphics chip) | Browser without graphics chip |
| --- | --- | --- |
| Model download, once | Bonsai 2 2B, 520 MB | Qwen3.5-0.8B, 533 MB (phone) or Qwen3.5-2B, 1.3 GB (laptop) |
| New request, start to results | About 10 to 15 s | Slower; not yet measured on a real device |
| Answer from a vertical agent | 1.3 to 4 s | 1.3 to 4 s |

On iPhone a 1.1 GB chat model once crashed the browser, which is why understanding moved to a meaning model in 1.x. From 2.3 the LLM understands every message again, with the model picked by what each device can hold. The time per new request is the cost, and cutting it is the next work.

**How it is kept honest.** Each release is tested before it goes live: unit tests, browser tests that drive the site with the on-device model in Safari’s engine at iPhone size, and a run on the live site; from 2.3.4 every booking journey runs end to end there, up to seats held and the payment page, without paying. The real check is a real iPhone. Until v2.2 every release also ran in Android and desktop engines. Since 23 Dec a daily job re-tests a seventh of the agent list each night, so every listed agent is re-checked within a week.

**What is not yet known : demand.** Bubble records nothing about what people ask, by design, so this document cannot yet show which requests people make most or how often they come back. That evidence will come from the vertical agents' side, through the referral codes Bubble has asked them for, without Bubble ever storing a request.

## Architecture and files

Bubble is a set of small parts with one job each, so that each can be tested and replaced on its own. The whole thing is plain JavaScript that runs in the browser, plus one tiny relay. All code is published at [github.com/swapnil-shah-ai/bubble](https://github.com/swapnil-shah-ai/bubble), in the folders below.

**The web app (`web/`), in the order a request passes through it :**

| File | What it does |
| --- | --- |
| `index.html` | The single page: chat, input box and the Why Bubble, Privacy, Memory and thesis panels |
| `app.js` | The screen and each turn: the required model download, the LLM calls (understand, choose, act, reply), result cards, "Show more", picks and the booking steps |
| `scope.js` | Guardrails before the LLM runs: refusals, impossible trips, money moves |
| `plan.js` | The LLM’s instructions for reading a message, and the harness checks on its reading (only words you said, one re-ask) |
| `llm.js` | Picks the model by what the device can do, downloads it once and runs it in the browser, on the graphics chip or the processor |
| `translit.js` | Lets the harness check words typed in Indian scripts |
| `finder.js`, `finder.json` | The agent list and its search on the device: 203 Indian agents with full tool details plus agents-live.json, the global list (26,550 open agents) refreshed daily. Agents found only by discovery are used for lookups; paid or broken ones are skipped |
| `core.js`, `intent.js`, `india.js` | Calls a company agent with the LLM’s fields and adds your saved facts (home, office, diet). intent.js is the 1.x reader, still loaded but no longer used for a request the LLM read. india.js knows Indian places and dates |
| `flows.js` | Calls the vertical agents, cleans their results, turns them into cards and shows an agent’s own “no route” message |
| `ctx.js`, `harness.js`, `structure.js`, `refine.js` | Follow-ups: results turned into fields, the model’s one action checked and carried out on the device, filters applied to the full result list |
| `speak.js` | Your own words for each step of an agent’s form: lists matched by code, free-form details by the LLM |
| `ucp.js` | A store’s delivered price to your pincode through its checkout (Universal Commerce Protocol) |
| `bridge.js`, `fieldmap.json` | The schema bridge: each step built from the agent’s own tool description, IDs carried between steps, a dry run before any booking |
| `agents.js`, `bubble.js`, `a2a.js`, `a2aflows.js` | The agent list and sign-in on the company's own page; the MCP and A2A clients with guards against money moves and hidden instructions; live A2A for currency and events abroad |
| `memory.js` | The three memories, stored only in the browser, viewable and erasable |
| `route.js` | App links with your search filled in, where no agent answers |
| `classify.js`, `need_vectors.json`, `router.js`, `talk.js`, `brain.js` | Older 1.x code still loaded: the optional meaning model’s search and earlier follow-up and model code. Removing what 2.3 no longer needs is open work |
| `index.json`, `a2a_index.json` | The tested index: 33,915 open MCP servers and 1,866 A2A agent cards (15 Dec 2026) |
| `edge.mjs`, `site.js`, `_headers` | The Cloudflare worker that serves the site, the model files and the daily agent list from Bubble's own address, with the headers iPhone Safari needs (edge2.mjs is the live one; agents-live.json and agent-hosts.txt are the daily list) |
| `privacy.html` | The privacy notice under India's DPDP Act |

**The relay (`relay/`) :** `worker.js` forwards a request to an approved vertical agent when that agent blocks calls from web pages. It accepts only addresses on its list (`hosts.js`, 25,548 hosts) or in the daily list (agent-hosts.txt), passes only agent messages, refuses any booking, payment, delete or write call to an agent known only from the daily list, limits each address to 120 calls a minute and stores nothing.

**The tests (`tests/`) :** browser tests that drive the site with the on-device model (`e2e23.mjs`), the LLM reading checks (`llm2.mjs`), journeys for buses, food, shopping and booking, unit tests for the finder, schema bridge, follow-ups, scope and speak, and the 1.x sets (278 generated requests and three held-out sets, run by `run300.mjs`).

**The tools (`tools/`) :** the daily discovery job (discover\_daily.py, run each night by GitHub Actions) that finds, tests and publishes new agents, the scripts that read the MCP registry and re-check every server, build the field map with the on-device model and mark which agents can act (`recheck.py`) and the scripts that compared the three meaning models and built the example numbers (`embcmp.py`, `embexport.py`).

**The first prototype (`prototype/`) :** the original Python version (`bubble.py`, `agent.py`, `harness2.py`) that proved discovery and tool calls against the live registry before any interface existed. It also holds `modeltest.py`, which tested chat models on a laptop.

Left out on purpose : access keys, logs, the 370 MB raw registry download and model files, which are downloaded from their publishers.

## What building it taught

Each lesson below cost at least one failed version. The middle column is what actually happened.

**About the market**

| Lesson | What happened | What Bubble does now |
| --- | --- | --- |
| Who an agent can call is decided by business, not by code | Swiggy and Cleartrip publish MCP servers but refused Bubble's login request because only apps they have approved may connect. Zomato’s sign-in page refuses any app it has not approved | Partnerships come first; the code to connect is already written |
| The open doors belong to companies that want demand | The Indian vertical agents open to anyone are mid-sized. The market leaders in food, cabs and rail are closed | Start with the open ones, show the demand, then approach the leaders |
| A registry is not a directory | 331,902 registry entries turned out to be 85,676 distinct servers, the registry search matches names only and many listed servers do not respond | Bubble keeps its own tested list of open servers, updated by a daily job since 23 Dec 2026 (26,550 then); before that it was re-checked by hand on 15 and 20 Dec |
| "Dead" often means "we gave up too early" | The first census marked Zomato and Paytm Travel as dead because our checker timed out. A slower re-check found 10,788 more open servers | Retry slowly before calling anything dead |
| Listed is not usable | Bubble indexed thousands of open agents but the live app only called the ten it had code for, and Square Yards was missing because it is not in the official registry | Every directory is swept, not just the registry. Everyday needs get hand-built flows; everything else goes through a fallback that matches the request to an agent and runs that agent's own form |
| Judgment beats listings | A rental search under ₹40,000 in Andheri West returned five flats, every one at less than half the area's usual rent, by Square Yards' own figures | Bubble checks each answer against the company's own data and says so plainly: rent against the area's usual rent, a project against its RERA completion date and registered deeds |

**About the product**

| Lesson | What happened | What Bubble does now |
| --- | --- | --- |
| A list of links is not an answer | Version 0.1 answered "cab Malad to Andheri" with Open Uber, Open Ola, Open Rapido. The first tester said : I can open those myself | Live results come first; a link appears only where no agent can answer |
| Write in the user's words | Labels like "service" and "language brain" meant nothing to testers | Every label says what the user gets |
| A follow-up only makes sense against what is on screen | "need only boat" after a headphones search was read as a new request and failed | The LLM reads each message against the results on screen and decides whether it is a new job, a follow-up, a pick or chat |
| First impressions decide | A visitor from a resume link met a 0.3 GB download prompt before seeing anything work | In 1.x examples came first and the download only after an answer. From 2.3 the LLM is required, so the first visit explains the model and why, downloads it with one tap and runs the first request the moment it is ready |
| Say what you cannot do | "Anything" in the welcome line promised cabs and medicine that ended in links | The welcome line lists exactly what is live |

**About the technology**

| Lesson | What happened | What Bubble does now |
| --- | --- | --- |
| Understanding does not need a chat model | A 1.1 GB chat model crashed iPhone Safari. A 0.4 GB one fit but rarely picked the right tool | In 1.x a 0.3 GB meaning model picked the kind of request and code did the rest. Reversed in 2.3: without an LLM deciding, Bubble is an automation website, not an agent. The LLM now decides; code checks. |
| Exact things belong in code | "kal", "parso", "under 2000" and "Borivali means Mumbai" must never be guessed | The LLM reads them; the harness keeps only values the user actually said, and money refusals stay in code |
| Rules must be cautious too | Typo fixing turned "best" into "pest" and "station" into "ration" | A word is corrected only when it is long, starts with the same letter and is not a real word already |
| One brain on every device | To stop iPhone crashes, agent calls were switched off on iPhone without asking. That removed the whole point of the product | One path for every device, designed for the weakest phone first |
| iPhone Safari has its own rules | It refused model files served from another site, needed a stricter security header and looped when a crash was remembered as success | Models are served from Bubble's own address and a crash guard resets safely |
| Memory is three different things | A request about "office lunch" quietly set the user's office address | Conversation, habits and stated facts are kept apart; changing a fact needs an explicit "my office is" |
| An agent's data quality becomes yours | Shopping results put a Rs 150 "iPhone 15" sticker next to the phone; some prices came in paise | Every result is sanity-checked and junk is removed before it is shown |
| Separate parts keep cost and risk down | Guards, understanding, routing and memory each fail differently | Each is its own file with its own tests and adding a vertical agent is one line of data |
| Read the schema, don’t write a parser | Every new agent seemed to need its own code: FareEagle’s booking runs search, then a fare lock, then the booking, each step needing an ID from the last | One bridge reads each tool’s own description, matches fields by meaning and carries IDs between steps, so new agents need a data refresh only |
| Follow-ups belong on the device | “only morning” returned the same flights and “under 5000” was not understood, because each flow handled follow-ups its own way | The full list of every answer stays on the device and one filter serves all agents, with no new request sent |

**About testing**

| Lesson | What happened | What Bubble does now |
| --- | --- | --- |
| A test set you tune on stops being a test | Two held-out sets were used while fixing mistakes and drifted to 100 percent | One final exam is never looked at while building and is reported as is (23 of 25 in 1.x). For 2.3 the 160-message exam is the one to finish |
| "It works" means it worked on the device | Several fixes passed in code and failed on a real iPhone | Every release is run on the live site before it is announced and checked on a real iPhone |
| Diagnose before fixing | Quick fixes to one failure broke two others | Each failure is traced to its cause before any change |

## Commercial model : who pays and why it stays cheap

Bubble's economics rest on one structural fact : the thinking happens on the user's device. A cloud agent pays for model inference on every message and often for a cloud computer that clicks through websites on the user's behalf. Bubble pays for neither. Its running cost is a relay that forwards small messages and a model file downloaded once per device. Cost grows with the number of companies it talks to, not with the number of messages its users send.

That makes three revenue streams possible, in this order.

| Stage | Who pays | For what | Condition |
| --- | --- | --- | --- |
| 1. Commission | The vertical agent | A fee on each order or booking that Bubble sends, as travel and shopping affiliate programs pay today | Vertical agents let Bubble complete or attribute orders |
| 2. Subscription | The user | Extras that cost real money to run, such as encrypted sync across a person's devices and alerts that watch prices or seats | People use Bubble daily before they are asked to pay |
| 3. Licensing | Phone makers, telecom operators, banks | A white-label personal agent that ships with their device or app without an inference bill | Proof of daily use at scale |

**The neutrality rule.** The moment a vertical agent pays Bubble, users will ask whether results are ranked by price or by payment. Bubble's answer has to be structural : the commission is disclosed, the same rate is offered to every vertical agent in a category and the order of results is always the one the user picked. A horizontal agent that sells its ranking stops being the user's agent.

**What a sceptic would say and the answer**

- *"Commission needs completed orders and the big companies won't let you complete them."* True today. That is why stage 1 starts with the open mid-sized agents, who gain demand they cannot buy cheaply elsewhere. It is also why the demand shown to them is the pitch to the leaders.
- *"Indian users don't pay for subscriptions."* Mostly true. Subscription is stage 2 for that reason and licensing to phone makers and operators, who already pay to pre-load software, is the more likely second stream in India.
- *"Distribution is the real cost."* Correct. This document does not solve it. Licensing is the answer that does not require buying users one at a time.

## From personal agent to enterprise agent

The same design works at work and adoption may come faster there. An employee today moves between email, the CRM, the HR portal, the ticketing system and the intranet, the way a consumer moves between apps. Access is also easier to get : the buyer is the company itself and every system already checks the employee's own login, so there is no gatekeeper deciding which outside agents may connect.

An enterprise Bubble would be one agent per employee that understands a request on the employee's device and asks the company's systems for the answer : "which of my accounts renew this quarter" goes to the CRM, "how many leave days do I have" goes to the HR system. Three properties carry over unchanged.

- **Data stays where it lives :** the agent asks each system for the slice it needs instead of copying everything into one central AI.
- **Permissions stay the company's :** each system checks the employee's own login, so the agent can never see more than the employee could.
- **Cost stays flat :** understanding runs on the employee's laptop, so a company of 10,000 people adds no per-message inference bill.

**What changes in an enterprise :** the company, not the user, chooses which systems the agent may call. It also needs a record of what the agent did. Both are additions to the routing table and the audit trail, not a different product. The honest open question is whether a company will accept understanding on the device when its security team prefers everything inside its own cloud. That trade between cost and central control is the conversation to have with the first enterprise customer.

## Bubble against the cloud personal agents

2026 is the year personal agents arrived. Meta unveiled Muse in September and OpenAI released its Dots agents the same month ([Incrypted](https://incrypted.com/?p=401494)). Instinct and Hark launched as independent companies. They differ in interface and ambition, but they share one architecture : the agent runs on the company's servers and the company holds what the agent learns about you. Every one of them needs its own infrastructure to think for each user and every one of them ends up keeping that user's life in its cloud.

Bubble is the opposite architecture. The thinking runs on the user's device and what Bubble learns stays there. That is the macro bet of this document : as agents become the way people get things done, the agent that holds a person's intent should belong to that person and not to a platform.

Instinct and Hark are compared in detail below because their public record is the clearest.

Instinct and Hark are two of the most talked-about personal agents of 2026. They already finish jobs Bubble cannot. They get past the closed doors the same way : by holding the user's accounts and driving websites on their own servers. Bubble takes the opposite bet.

|  | Instinct | Hark | Bubble |
| --- | --- | --- | --- |
| How it gets a job done | Connected accounts, stored credentials and a computer of its own ([Carly](https://www.usecarly.com/blog/what-is-instinct-ai/)) | A cloud agent that browses websites for you ([Sacra](https://sacra.com/c/hark/)) | Calls the companies' own agents over MCP and A2A |
| Where the thinking happens | Its servers | Its servers, with its own models | The user's device |
| What it holds about you | Access to messages, email, payments and travel data ([Cybernews](https://cybernews.com/ai-news/instinct-ai-agent-access-sold-ebay/)) | Persistent memory and a credentials vault it says even Hark cannot open ([TechRepublic](https://www.techrepublic.com/article/news-hark-pro-free-ai-assistant/)) | Nothing on a server; memory stays in the browser |
| Price to the user | Invite only | Free, with tiers at $20 and $100 a month ([Aixploria](https://www.aixploria.com/en/hark-ai/)) | Free |
| Money behind it | Valued at $10 billion ([Cybernews](https://cybernews.com/ai-news/instinct-ai-agent-access-sold-ebay/)) | $705 million raised at a $6 billion valuation ([Sacra](https://sacra.com/c/hark/)) | Self-funded experiment |
| Finishes a purchase today | Yes | Yes | Books with open vertical agents after the user confirms; payment on the company’s page |

**Where they win :** they work today on any website, including the closed ones, because they act as the user. That is a real lead and Bubble does not match it.

**Where Bubble wins :**

- **Cost :** every task they run uses their models and a cloud computer. Bubble's cost per task is close to zero, which is what makes a free or low-priced agent sustainable in India.
- **Trust :** handing an agent every password is why privacy and security questions followed both launches. Bubble never asks for a password and never sees one.
- **Reliability :** driving a website breaks when the site changes, adds a CAPTCHA or asks for a second login code ([Vellum](https://www.vellum.ai/blog/official-instinct-breakdown)). Calling a company's published agent does not.
- **Alignment with the companies :** a company that publishes an agent wants it called. A company whose website is being driven by someone else's robot often does not.

**The honest conclusion :** browser-driving agents win the next year. Protocol-native agents win if companies keep publishing agents and opening them up, which the 85,676 servers already in the registry suggest is under way. Bubble is a bet on that second future, built cheaply enough to wait for it.

## What could break this

These are the ways the thesis fails, stated plainly so that readers can argue with them.

| Risk | What would show it is happening | What Bubble does about it |
| --- | --- | --- |
| The big companies keep their agents closed for good | Swiggy, Cleartrip and their peers approve only large partners | Build demand on the open agents and bring that demand to the leaders as the reason to open |
| Phone makers build the horizontal agent into the operating system | Apple or Google give their own assistant privileged access to apps that outside agents never get | Stay on open protocols that work on any device and offer phone makers without their own agent a licence |
| Browser-driving agents become reliable enough that protocols stop mattering | Cloud agents finish most tasks without breaking | Compete on cost and trust, which browser driving cannot match by design |
| A small meaning model hits its ceiling | Requests that need reasoning ("plan a weekend under 20,000 for two") fail | Done in 2.3: the on-device LLM reads every message. What remains is speed (10 to 15 s a new request on an iPhone) and the small phone model’s mistakes, which the harness catches only in part. |
| Open vertical agents are small and may disappear | An open agent stops answering or changes its tools | The daily job re-tests a seventh of the list each night, so every agent is re-checked weekly, and drops one that fails twice in a row; between checks, Bubble moves to the next agent when one fails. The agent list is one line per agent |
| Commission bends the results | Users or vertical agents see ranking follow payment | The neutrality rule : disclosed rates, one rate per category, the user's order always |
| No money for distribution | Usage stays at testers and readers of this document | Licensing to phone makers, operators and banks who already own distribution |

## How Bubble evolved

Each version below was released on the live site. From 2.3.4 every booking journey is run end to end on the live site, up to the payment page, before release. The code for every version from 1.4.0 is on GitHub, with the same list in CHANGELOG.md.

| Version | Date | What it added |
| --- | --- | --- |
| 0.1 | Before Dec 2026 | One web address with a black command screen, the same on phone and laptop. It answered with app links only; the first tester said they could open those apps themselves. |
| 0.2 to 1.3 | Before Dec 2026 | Built and tested privately; not recorded one by one. |
| 1.4.0 | 10 Dec 2026 | First public release: the on-device meaning model, live flights and buses (Paytm Travel), trains (Yaanmitra), product prices (CheapestInIndia), dishes (IndiaRestros), memory kept on the device, the relay and the 278 generated test requests. |
| 1.5.0 | 11 Dec 2026 | First live A2A agents: AllRatesToday for currency and What’s Up In for events abroad. A private count of daily opens that records nothing about the visitor. |
| 1.7.0 | 15 Dec 2026 | Property: flats to rent or buy and new projects with their RERA check (Square Yards), a warning when rents are suspiciously low, stamp duty (AVnester), 28 more Indian agents. Registry re-checked: 66,105 MCP servers, 33,915 open. |
| 1.8.0 | 15 Dec 2026 | Any-agent fallback: matches 222 open Indian agents by meaning on the device and runs one through its own form, lookups only. On 16 Dec this thesis was published on the site and GitHub. |
| 1.9.0 | 17 Dec 2026 | Bubble completes requests: table booking through IndiaRestros, and any open agent’s booking, order or callback tool, sent only after the user confirms. Money and delete tools never run. |
| 1.10.0 | 17 Dec 2026 | The schema bridge: steps built from each agent’s own tool description, fields matched by meaning, IDs carried between steps, a dry run before any booking. FareEagle flight booking works end to end. |
| 1.11.0 | 17 Dec 2026 | Follow-ups for every answer from any agent (“only morning”, “under 5000”, “non-stop”, “only boAt”, “fastest”), filtered on the device. |
| 1.12.0 | 18 Dec 2026 | Answers to follow-up questions about results (which is cheapest, why so cheap, compare two), and nine open models tested for wording replies on the device. |
| 1.12.1 | 18 Dec 2026 | After the first iPhone crash: the reply model offered by device capability, never by operating system; crash watch; a button to free the space; seat availability answers. |
| 1.14.0 | 19 Dec 2026 | Bubble’s intelligence on the device, one model picked per device after a 36-model exam; the harness that checks every action; a context layer; every train class and fare (CC or 3A, cheapest Tatkal); last results kept on the device for 24 hours; download shown as filling bubbles. (1.13 was built but folded into 1.14.) |
| 2.0 beta | 20 Dec 2026 | Bubble does the job in the conversation through companies’ own agents. Bus booking with AbhiBus up to seats held and a payment link, after Review and Confirm. Answer any step in your own words. Generic runtime verified across 203 open agents. Zomato connect, Shop checkout links, Kiwi.com for flights abroad. Sweep: 98,513 MCP servers, 69,215 tested live, 5,759 A2A agents. |
| 2.1 beta | 21 Dec 2026 | From the first outside testers and a harsh test of 3,271 messages: honest refusals with a button to tell Swapnil, new requests start fresh over old results, “you decide” and “most comfortable”, budgets, Hindi, Marathi and Gujarati script, two jobs in one message, 60 more airports, and train cards readable on phones. |
| 2.2 beta | 21 Dec 2026 | Shopping goes to the store’s own pay page with the real delivered price: only the item and your pincode go to the store’s checkout (Universal Commerce Protocol), which returns item, shipping, tax, import duty and total. |
| 2.3 beta | 21 Dec 2026 | The on-device LLM is mandatory and reads every message first; code is only the harness. Model by device capability, including the processor where the graphics chip can’t be used (WhatsApp’s browser). New chat look. Honest answers when an agent has no route. |
| 2.3.1 to 2.3.3 | 21 Dec 2026 | From the first real-iPhone test of 2.3: “Show 6 more” under long lists; international stores only on a tap; every message reaches the LLM with the previous request, so add-ons like “eggless”, “pg instead” and “the whole truth only” are understood by the model, not glued by code; the harness re-asks when the reading drops words the user said; delivered price to a pincode works again after the audit; the LLM’s fields go to company agents directly instead of being re-read by 1.x code, and the reply line only describes results. Still about 10 to 15 s a new request on an iPhone. |
| 2.3.4 | 22 Dec 2026 | From a real-iPhone booking test that failed: seats are chosen from the agent’s own list of free seats, never typed from an example; the agent’s fare check comes before any hold; the bus and other IDs in an agent’s text answer are carried to the next step; a hold that fails keeps your details to edit and retry; the agent’s internal fields are no longer shown; payment links and ticket status appear as buttons. Zomato’s Connect button removed (approved apps only). Food Menu opens the restaurant’s full menu instead of a Swiggy search. Bubble checks the model is really on the device before skipping the download screen. Tested end to end on the live site up to seats held and ticket status, without paying. |
| 2.4 | 23 Dec 2026 | From a tester asking for the top performing stock on NSE and getting shopping bags. Any public agent, worldwide, refreshed daily: a job on GitHub gathers new MCP servers from the registry, GitHub, news and a manual list, tests each live and publishes the open ones (26,550, including NSE’s official servers, which the registry lacks). Agents found this way are used for lookups only, enforced in the browser and in the relay; paid or broken ones are skipped. The harness rejects a shopping or food reading without an item you said, uses a company’s own agent when you name it, and drops a reply line whose prices or ‘cheapest’, ‘top’ or ‘first’ are not true of the results. Swiggy, Zomato and Cleartrip get an honest ‘approved apps only’ message; access was requested from Swiggy. Tested on the live site: NSE top gainers, the Swiggy message, the AbhiBus booking to seats held, the download screen; 17 regression messages tested locally on the same code. |

## Sources

- Bubble, live : [bubble.connectswapnil.workers.dev](https://bubble.connectswapnil.workers.dev)
- Bubble, code and this document : [github.com/swapnil-shah-ai/bubble](https://github.com/swapnil-shah-ai/bubble)
- MCP registry read for the census : [registry.modelcontextprotocol.io](https://registry.modelcontextprotocol.io)
- Swiggy Builders access rules : [mcp.swiggy.com/builders](https://mcp.swiggy.com/builders/docs/operate/access/)
- Zomato MCP access terms : [ecommerceguide.com](https://ecommerceguide.com/mcp/zomato-mcp-server/)
- Instinct : [usecarly.com](https://www.usecarly.com/blog/what-is-instinct-ai/), [cybernews.com](https://cybernews.com/ai-news/instinct-ai-agent-access-sold-ebay/), [vellum.ai](https://www.vellum.ai/blog/official-instinct-breakdown)
- Hark : [sacra.com](https://sacra.com/c/hark/), [techrepublic.com](https://www.techrepublic.com/article/news-hark-pro-free-ai-assistant/), [aixploria.com](https://www.aixploria.com/en/hark-ai/)
- On-device LLMs: Ternary Bonsai 2 and [Qwen3.5](https://huggingface.co/Qwen), run in the browser with Mentria’s WebGPU engine and [wllama](https://github.com/ngxson/wllama); optional search model [EmbeddingGemma 300M](https://huggingface.co/ggml-org/embeddinggemma-300M-GGUF)
