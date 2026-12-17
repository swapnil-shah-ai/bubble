import fs from "fs"; import * as B from "../web/bridge.js"; import * as FD from "../web/finder.js";
B.setMap(JSON.parse(fs.readFileSync("../web/fieldmap.json", "utf8")));
let ok = 0, n = 0; const t = (m, c) => { n++; if (c) ok++; else console.log("FAIL", m); };
const T = Object.values(JSON.parse(fs.readFileSync("./fixtures/fe_tools.json", "utf8")));
const host = "www.fareeagle.com", q = "flight mumbai to goa on 24 dec for 2";
// 1. entry tools: what can start from words alone
const entry = FD.rankTools(T, q).filter(x => B.startable(x));
t("search is an entry tool", entry.some(x => x.name === "search_flights")); t("prepare needs a token first", !entry.some(x => x.name === "prepare_flight_booking"));
t("create needs a session first", !entry.some(x => x.name === "create_flight_booking"));
t("money tools never", !FD.rankTools(T, q).some(x => FD.kind(x) === "money"));
const s1 = await B.fill(T.find(x => x.name === "search_flights"), host, {q, form: {from: "Mumbai", to: "Goa"}});
t("origin/destination filled", s1.origin === "Mumbai" && s1.destination === "Goa"); t("adults from 'for 2'", s1.adults === 2);
// 2. pick a flight -> its next step is locking that fare with its own token
const res = JSON.parse(fs.readFileSync("./fixtures/fe_search.txt", "utf8")), item = res.flights[0];
const nx = B.nextTools(T, res, item); t("after picking a flight: prepare", nx[0]?.name === "prepare_flight_booking");
const p2 = await B.fill(nx[0], host, {q, carry: B.carryFrom(res, item)}); t("token carried", p2.booking_token === item.booking_token);
t("no next step without a pick", !B.nextTools(T, res, null).some(x => x.name === "prepare_flight_booking"));
// 3. after locking -> create booking with the session, two passengers, first from the user
const prep = JSON.parse(fs.readFileSync("./fixtures/fe_prep.txt", "utf8"));
const nx2 = B.nextTools(T, prep, null); t("after prepare: create booking first", nx2[0]?.name === "create_flight_booking");
const p3 = await B.fill(nx2[0], host, {q, contact: {name: "Asha Rao", phone: "9800000000", email: "a@b.in"}, carry: {...B.carryFrom(prep), adults: 2}});
t("session carried", p3.booking_session === prep.booking_session); t("2 passengers", p3.passengers?.length === 2);
t("first passenger is the user", p3.passengers[0].first_name === "Asha" && p3.passengers[0].last_name === "Rao");
t("contact filled", p3.contact_email === "a@b.in" && p3.contact_phone === "9800000000"); t("dry run offered", B.hasDryRun(nx2[0]));
t("gender is a choice", B.fieldsOf(nx2[0].inputSchema).find(f => f.k === "passengers").sub.find(s => s.k === "gender").en?.join() === "M,F");
// 4. IndiaRestros booking ids are carried from a restaurant item
console.log(`bridge ${ok} / ${n}`);
