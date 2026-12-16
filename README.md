# Bubble : a personal agent that lives on your device

**Read the full thesis as a PDF : [Bubble thesis.pdf](Bubble%20thesis.pdf)** (20 pages, updated 16 Dec 2026)

Swapnil Shah · December 2026 · Live at [bubble.connectswapnil.workers.dev](https://bubble.connectswapnil.workers.dev)

## Bubble in one page

Bubble is a personal agent that runs on your own phone or laptop. You say what you want once. Bubble works out what you mean on your device and then asks the agents that companies publish for their own services (flights, trains, shopping, food) and brings the answers back to you.

The bet is simple. Every company will soon publish an agent for its service, the way every company once published a website. People will not want to talk to forty company agents. They will want one agent of their own that talks to all of them for them, remembers them and works only for them. Bubble is that agent, built so that it needs no server of its own to think.

**What exists today :** a public version at [bubble.connectswapnil.workers.dev](https://bubble.connectswapnil.workers.dev) that returns live flights, buses, trains, product prices and restaurant dishes from four companies' agents. It understands English and Hinglish, follows up ("only boAt", "under 2000", "book 2") and remembers preferences on the device.

**What does not exist yet :** Bubble cannot finish a purchase. Every answer ends with a button that opens the exact page to pay on. The agents that could complete an order (Swiggy, Zomato, Cleartrip) only let apps they have approved connect. That is the gap this document is honest about.

**Who built it :** Swapnil Shah, as a working experiment, with Claude writing the code. This document lays out the thesis, the architecture, every file, the evidence and the commercial model so that anyone can test it and push back.

**What it looks like on an iPhone :** the first screen offers examples that are shown only when their vertical agent is answering. The second shows "kal pune se goa bus" followed by "night wali sleeper" : live night buses from Paytm Travel's agent, each with its price and a button to pick a seat.

<p>
<img src="docs/bubble-home.png" alt="Bubble's first screen on an iPhone" width="300">
<img src="docs/bubble-results.png" alt="Live night buses from Pune to Goa, refined by a follow-up" width="300">
</p>

## The problem : one app per task

A trip to Goa today means a bus app, a train app, a flight app and a hotel app, each with its own login, its own search and its own way of tracking you. The person does the comparing, the remembering and the switching. Each app sees only its slice and each one wants the whole relationship.

Two open standards are changing this.

- **MCP (Model Context Protocol) :** a company exposes its service as tools an agent can call, such as `search_flights` or `add_to_cart`. Think of it as a menu an agent can read and order from.
- **A2A (Agent to Agent) :** a company's own agent accepts a task from another agent and returns a result, asking questions back when it needs to.

With these, a **vertical agent** is a company's agent for its own service (Paytm Travel's agent for flights and buses). A **horizontal agent** is yours : it sits across all of them, understands you and decides which vertical agent to ask. Bubble is a horizontal agent.

## How a request flows

```mermaid
flowchart LR
  you([You ask]) --> guard
  subgraph device [Bubble, on your device]
    guard[Guard] --> understand[Understand] --> remember[Remember] --> route[Route]
  end
  route -- only what the job needs --> agents[Vertical agents<br/>over MCP or A2A]
  relay[Relay, if a site blocks browsers<br/>forwards, stores nothing] -.- agents
  agents --> results[Results checked, junk removed<br/>shown as cards, in the order you chose]
  results --> today[Today : you finish on the company's page]
  results --> tomorrow[Tomorrow : the vertical agent completes it<br/>after your yes, without opening any app]
```

**Guard** refuses money transfers and instructions hidden inside messages, in code, before any model runs. **Understand** works out what you mean with the on-device model and code. **Remember** adds what you told it before, such as "veg only" or your home area. It shows you when it does. **Route** picks the vertical agent that can answer and sends it only the request, with nothing that identifies you.

Today every answer ends on the company's own page, because no open vertical agent in India yet lets an outside agent complete an order. Tomorrow, when vertical agents accept a confirmed order from a horizontal agent, the last step happens inside Bubble after your explicit yes and no app is opened at all.

## The on-device model, explained simply

Bubble understands messages with a 0.3 GB model that runs inside the browser on your own device. It is a small transformer, but not the kind that chats. It never writes a word. Its only job is to turn a sentence into a list of 768 numbers that capture its meaning, so that sentences with the same meaning land close together.

Bubble keeps a few example sentences for each kind of request ("cab to airport", "kal pune se goa bus", "geyser kharab ho gaya"). When you type, the model turns your message into numbers and Bubble picks the kind of request whose examples sit closest. Code then reads the details that must be exact : places, dates, amounts and prices. A rule in code, never the model, refuses anything that moves money.

**Why this instead of a chat model like the ones behind ChatGPT or Claude :**

| | Chat model on a server | Chat model on the phone | Bubble's meaning model on the phone |
| --- | --- | --- | --- |
| Size | Not on the device | 0.4 to 5 GB | 0.3 GB |
| Cost per message | Pay per message | Free | Free |
| Can invent an answer | Yes | Yes | No : it only compares meanings |
| Works on an iPhone browser | Yes | The 1.1 GB model crashed Safari in our tests | Yes : ready in about 5.5 s, about 0.26 s a message |
| Your words leave the device | Yes | No | No |

**What this buys :** understanding costs nothing to run, works offline after one download, cannot make things up and keeps every word you type on your device. The trade is that a meaning model can choose but cannot reason. Bubble is designed so that every model decision is a choice among a few known options and everything else is code.

We chose the model by testing three on the same unseen messages, including a final set of 22 Hinglish messages nobody tuned on :

| Model | Size | Test set 1 (30) | Test set 2 (18) | Hinglish exam (22) |
| --- | --- | --- | --- | --- |
| EmbeddingGemma 300M (chosen) | 0.3 GB | 28 | 17 | 19 |
| BGE-M3 | 0.6 GB | 27 | 17 | 15 |
| Granite 107M | 0.1 GB | 28 | 15 | 14 |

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

Open standards do not mean open doors. A December 2026 sweep of the registry, the directories and Indian company announcements found 38 Indian vertical agents. 14 answer anyone, 20 accept a user's own login, and 4 admit only apps they have approved. Bubble has hand-built code for 7 of them. For everything else, a fallback offers the open Indian agents whose descriptions match the request and runs one through its own input form, with read-only tools only: nothing that books, pays or sends.

| Vertical agent | Access for outside agents | What Bubble gets today | Asked |
| --- | --- | --- | --- |
| Paytm Travel (MCP) | Open, no login | Live flights and buses with prices and booking links | Wrote 10 Dec 2026 for a hold-seat action and referral codes |
| Yaanmitra (MCP) | Open, no login | Trains with seat status, plus bus, flight and cab fares on the route | Wrote 10 Dec 2026 for booking deep links |
| CheapestInIndia (MCP) | Open, no login | Product prices across Indian stores | Wrote 10 Dec 2026 for an accessories flag and affiliate codes |
| IndiaRestros (MCP) | Open, no login | Dishes and menu prices by area | Wrote 10 Dec 2026 for an order action |
| Square Yards (MCP) | Open, no login | Flats to rent or buy, new and under-construction projects with RERA numbers, RERA completion dates, units booked and the median price from registered sale deeds. Bubble flags a rent below half the area's usual rent and a project past its RERA completion date | Not yet |
| AVnester (MCP) | Open, no login | Stamp duty and registration estimates by state and city | Not yet |
| Zerodha Kite (MCP) | User logs in once | Login works from Bubble; features not built | None needed |
| Upstox (MCP) | User logs in once | Login works from Bubble; features not built | None needed |
| Swiggy (MCP) | Approved apps only | Nothing yet | Applied 9 Dec 2026 |
| Cleartrip (MCP) | Approved apps only | Nothing yet | No public partner contact found |
| Zomato (MCP) | Personal use only, third-party apps not permitted | Nothing yet | Wrote 10 Dec 2026 asking to be considered despite the rule |
| eCourtsIndia, India Property Register, IndiaCos (MCP and A2A) | User logs in; paid per call | Court cases by party, RERA projects by pincode, company records. Not used yet: Bubble keeps to free agents for now | Not applicable |
| Uber, Ola, Rapido, IRCTC, NoBroker, MagicBricks, 99acres, Housing.com | No public agent | Bubble opens their app with the request filled in | Not applicable | Bubble opens their app with the trip filled in | Not applicable |

A few Indian data companies now publish A2A agent cards (IndiaInsurances, IndiaRestros, IndiaCos, India Property Register), but no consumer app does, so Bubble's first live A2A agents are global : AllRatesToday answers currency questions ("100 dollar in rupees") and What's Up In answers events in 75 cities abroad ("events in Dubai this weekend"). Bubble hands each one the goal in plain words and the agent decides how to answer.

## The evidence : tests and numbers

Every claim in this document rests on something that was run, not assumed. The numbers below are what came back.

**How many agents exist.** Bubble read the full public MCP registry : 331,902 entries describing 85,676 distinct servers, of which 59,759 can be reached over the internet. A first pass found about 24,400 that answer without a login. A slower second pass over the 47,512 that failed the first is half done : of 23,482 checked, 10,788 answered openly after all and 6,364 need a user login, of which 5,071 let a new app register itself automatically. Bubble keeps its own searchable index because the registry's search only matches names. A full re-check on 15 Dec 2026 of 66,105 remote MCP servers (the whole registry plus the allagents.app directory) found 34,729 that answer without a login, 22,119 that need one and 9,257 that no longer respond; the index holds 33,915 distinct open servers. Bubble also keeps 1,866 public A2A agent cards from the A2A registry and allagents.app (`a2a_index.json`).

**How well Bubble understands.**

| Test | Messages | Passed | Note |
| --- | --- | --- | --- |
| Generated Indian requests with typos, Hinglish and follow-ups | 278 | 278 | Generated by script to mimic users across 50 cities |
| Held-out set 1 | 30 | 30 | Used during tuning |
| Held-out set 2 | 20 | 20 | Used during tuning |
| Final exam, never tuned on | 25 | 23 | Missed "rakhi" and "mehendi" requests |

The final exam is the honest number : 92 percent on messages nobody looked at while building.

**How fast and how heavy.**

| Measure | iPhone browser engine | Desktop browser |
| --- | --- | --- |
| Understanding model ready after download | 5.5 s | 3.3 s |
| Understanding one message | about 0.26 s | about 0.15 s |
| Full answer from a vertical agent | 1.3 to 4 s | 1.3 to 4 s |

On iPhone a 1.1 GB chat model crashed the browser and a 0.4 GB one needed about 0.9 GB of extra memory at peak, which is why understanding moved to the 0.3 GB meaning model.

**How it is kept honest.** Every release is tested on the live site in the iPhone, Android and desktop browser engines before it is announced. An automated check runs every live example each morning and raises an alert if a vertical agent stops answering.

**What is not yet known : demand.** Bubble records nothing about what people ask, by design, so this document cannot yet show which requests people make most or how often they come back. That evidence will come from the vertical agents' side, through the referral codes Bubble has asked them for, without Bubble ever storing a request.

## Architecture and files

Bubble is a set of small parts with one job each, so that each can be tested and replaced on its own. The whole thing is plain JavaScript that runs in the browser, plus one tiny relay. All code is in this repository, in the folders below.

**The web app (`web/`), in the order a request passes through it :**

| File | What it does |
| --- | --- |
| `index.html` | The single page : header, chat, input box and the Why Bubble, Privacy and Memory panels |
| `app.js` | The screen : example buttons that are shown only if their agent answers, result cards, "book 2" style picks, the optional download |
| `core.js` | The order of the blocks : guard, understand, refine, route, act, remember, reply |
| `intent.js` | Understanding : combines the meaning model's choice with code that reads places, dates and follow-ups |
| `classify.js` | Compares a message's 768 numbers with the example sentences and picks the closest kind of request |
| `need_vectors.json`, `needs_examples.json` | The 207 example sentences across 19 kinds of request with their numbers |
| `india.js` | Code knowledge of India : 50 plus cities, about 150 neighbourhoods, brands, Hinglish words, typo fixing |
| `memory.js` | The three memories (conversation, habits, things you told it), stored only in the browser, viewable and erasable |
| `route.js` | Which apps fit a request and the app links with your search filled in |
| `flows.js` | Calls the vertical agents (travel, prices, dishes, rentals, property and RERA checks, stamp duty), checks and cleans their results and turns them into cards |
| `agents.js` | The list of vertical agents and the one-time login flow (OAuth) for those that need it |
| `bubble.js` | The MCP client and the guards against money moves and hidden instructions |
| `a2a.js` | The A2A client for handing a task to another company's agent |
| `a2aflows.js` | The live A2A flows : currency through AllRatesToday and events abroad through What's Up In |
| `index.json` | Bubble's own index of 33,915 open MCP servers (re-checked 15 Dec 2026) |
| `finder.js`, `finder.json` | The any-agent fallback : 222 open Indian agents with their descriptions, tool names and on-device model vectors. When Bubble has no built-in way, it matches the request by meaning (or by words if the model isn't downloaded), offers up to 3 agents, and runs one through that agent's own input form. Read-only tools only |
| `a2a_index.json` | 1,866 public A2A agents with their agent card addresses |
| `site.js`, `_headers` | Serves the site and the model file from Bubble's own address, with the security headers iPhone Safari needs |
| `privacy.html` | The privacy notice under India's DPDP Act |

**The relay (`relay/`) :** `worker.js` forwards a request to an approved vertical agent when that agent blocks calls from web pages. It accepts only addresses on its list (`hosts.js`, 5,555 hosts), passes only agent messages, limits each address to 120 calls a minute and stores nothing.

**The tests (`tests/`) :** the 278 generated requests and the three held-out sets with their runner (`run300.mjs`), the generator (`gen300.mjs`), unit tests, a stand-in A2A agent (`a2a_mock.mjs`) and the browser test that drives the live site in iPhone, Android and desktop engines (`browser.mjs`).

**The tools (`tools/`) :** the scripts that read the MCP registry and re-check every server (`census_fetch.py`, `recheck.py`) and the scripts that compared the three meaning models and built the example numbers (`embcmp.py`, `embexport.py`).

**The first prototype (`prototype/`) :** the original Python version (`bubble.py`, `agent.py`, `harness2.py`) that proved discovery and tool calls against the live registry before any interface existed. It also holds `modeltest.py`, which tested chat models on a laptop.

Left out on purpose : access keys, logs, the 370 MB raw registry download and model files, which are downloaded from their publishers.

**Run it yourself :** `cd web && node ../tests/serve.mjs` serves the app locally; `node ../tests/run300.mjs ../tests/india300.json` runs the understanding tests. Deployment uses Cloudflare Workers (`wrangler deploy` in `web/` and `relay/`).

## What building it taught

Each lesson below cost at least one failed version. The middle column is what actually happened.

**About the market**

| Lesson | What happened | What Bubble does now |
| --- | --- | --- |
| Who an agent can call is decided by business, not by code | Swiggy, Zomato and Cleartrip all publish MCP servers. All three refused Bubble's login request because only apps they have approved may connect | Partnerships come first; the code to connect is already written |
| The open doors belong to companies that want demand | The four vertical agents open to anyone are mid-sized. The market leaders in food, cabs and rail are closed | Start with the open ones, show the demand, then approach the leaders |
| A registry is not a directory | 331,902 registry entries turned out to be 85,676 distinct servers, the registry search matches names only and many listed servers do not respond | Bubble keeps its own tested index of open servers, re-checked regularly (33,915 in Dec 2026) |
| "Dead" often means "we gave up too early" | The first census marked Zomato and Paytm Travel as dead because our checker timed out. A slower re-check found 10,788 more open servers | Retry slowly before calling anything dead |

**About the product**

| Lesson | What happened | What Bubble does now |
| --- | --- | --- |
| A list of links is not an answer | Version 0.1 answered "cab Malad to Andheri" with Open Uber, Open Ola, Open Rapido. The first tester said : I can open those myself | Live results come first; a link appears only where no agent can answer |
| Write in the user's words | Labels like "service" and "language brain" meant nothing to testers | Every label says what the user gets |
| A follow-up only makes sense against what is on screen | "need only boat" after a headphones search was read as a new request and failed | Bubble holds the current task and reads each message as new, refine, pick or chat |
| First impressions decide | A visitor from a resume link met a 0.3 GB download prompt before seeing anything work | Examples that work anywhere come first; the download is offered only after an answer |
| Say what you cannot do | "Anything" in the welcome line promised cabs and medicine that ended in links | The welcome line lists exactly what is live |

**About the technology**

| Lesson | What happened | What Bubble does now |
| --- | --- | --- |
| Understanding does not need a chat model | A 1.1 GB chat model crashed iPhone Safari. A 0.4 GB one fit but rarely picked the right tool | A 0.3 GB meaning model picks the kind of request; code does the rest |
| Exact things belong in code | "kal", "parso", "under 2000" and "Borivali means Mumbai" must never be guessed | Dates, amounts, places and money refusals are rules with tests |
| Rules must be cautious too | Typo fixing turned "best" into "pest" and "station" into "ration" | A word is corrected only when it is long, starts with the same letter and is not a real word already |
| One brain on every device | To stop iPhone crashes, agent calls were switched off on iPhone without asking. That removed the whole point of the product | One path for every device, designed for the weakest phone first |
| iPhone Safari has its own rules | It refused model files served from another site, needed a stricter security header and looped when a crash was remembered as success | Models are served from Bubble's own address and a crash guard resets safely |
| Memory is three different things | A request about "office lunch" quietly set the user's office address | Conversation, habits and stated facts are kept apart; changing a fact needs an explicit "my office is" |
| An agent's data quality becomes yours | Shopping results put a Rs 150 "iPhone 15" sticker next to the phone; some prices came in paise | Every result is sanity-checked and junk is removed before it is shown |
| Separate parts keep cost and risk down | Guards, understanding, routing and memory each fail differently | Each is its own file with its own tests and adding a vertical agent is one line of data |

**About testing**

| Lesson | What happened | What Bubble does now |
| --- | --- | --- |
| A test set you tune on stops being a test | Two held-out sets were used while fixing mistakes and drifted to 100 percent | One final exam is never looked at while building; its score (23 of 25) is reported as is |
| "It works" means it worked on the device | Several fixes passed in code and failed on a real iPhone | Every release is run on the live site in iPhone, Android and desktop engines before it is announced |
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

Instinct and Hark are compared in detail below because their public record is the clearest. They already finish jobs Bubble cannot. They get past the closed doors the same way : by holding the user's accounts and driving websites on their own servers. Bubble takes the opposite bet.

| | Instinct | Hark | Bubble |
| --- | --- | --- | --- |
| How it gets a job done | Connected accounts, stored credentials and a computer of its own ([Carly](https://www.usecarly.com/blog/what-is-instinct-ai/)) | A cloud agent that browses websites for you ([Sacra](https://sacra.com/c/hark/)) | Calls the companies' own agents over MCP and A2A |
| Where the thinking happens | Its servers | Its servers, with its own models | The user's device |
| What it holds about you | Access to messages, email, payments and travel data ([Cybernews](https://cybernews.com/ai-news/instinct-ai-agent-access-sold-ebay/)) | Persistent memory and a credentials vault it says even Hark cannot open ([TechRepublic](https://www.techrepublic.com/article/news-hark-pro-free-ai-assistant/)) | Nothing on a server; memory stays in the browser |
| Price to the user | Invite only | Free, with tiers at $20 and $100 a month ([Aixploria](https://www.aixploria.com/en/hark-ai/)) | Free |
| Money behind it | Valued at $10 billion ([Cybernews](https://cybernews.com/ai-news/instinct-ai-agent-access-sold-ebay/)) | $705 million raised at a $6 billion valuation ([Sacra](https://sacra.com/c/hark/)) | Self-funded experiment |
| Finishes a purchase today | Yes | Yes | No |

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
| A small meaning model hits its ceiling | Requests that need reasoning ("plan a weekend under 20,000 for two") fail | Add an on-device chat model for those requests as phones get stronger, keeping the meaning model for the rest |
| Open vertical agents are small and may disappear | An open agent stops answering or changes its tools | A daily check catches it the same morning and the agent list is one line per agent |
| Commission bends the results | Users or vertical agents see ranking follow payment | The neutrality rule : disclosed rates, one rate per category, the user's order always |
| No money for distribution | Usage stays at testers and readers of this document | Licensing to phone makers, operators and banks who already own distribution |

## Sources

- Bubble, live : [bubble.connectswapnil.workers.dev](https://bubble.connectswapnil.workers.dev)
- MCP registry read for the census : [registry.modelcontextprotocol.io](https://registry.modelcontextprotocol.io)
- Swiggy Builders access rules : [mcp.swiggy.com/builders](https://mcp.swiggy.com/builders/docs/operate/access/)
- Zomato MCP access terms : [ecommerceguide.com](https://ecommerceguide.com/mcp/zomato-mcp-server/)
- Muse and Dots launches : [incrypted.com](https://incrypted.com/?p=401494)
- Instinct : [usecarly.com](https://www.usecarly.com/blog/what-is-instinct-ai/), [cybernews.com](https://cybernews.com/ai-news/instinct-ai-agent-access-sold-ebay/), [vellum.ai](https://www.vellum.ai/blog/official-instinct-breakdown)
- Hark : [sacra.com](https://sacra.com/c/hark/), [techrepublic.com](https://www.techrepublic.com/article/news-hark-pro-free-ai-assistant/), [aixploria.com](https://www.aixploria.com/en/hark-ai/)
- Model used for understanding : [EmbeddingGemma 300M](https://huggingface.co/ggml-org/embeddinggemma-300M-GGUF), run in the browser with [wllama](https://github.com/ngxson/wllama)

Feedback, challenges and "this is wrong" are welcome : open an issue or write to connectswapnil@gmail.com.
