import { structure } from "../web/structure.js"; import * as H from "../web/harness.js";
const TR = [["Dadar JU Express · 00:15→08:30 · 8h 15m · SL: WL 90", 305], ["Shatabdi Express · 06:20→12:40 · 6h 20m · CC: WL 80", 1400], ["Suryanagari Express · 13:25→20:25 · 7h 0m · SL: AVL 12", 335],
  ["Karnavati Express · 13:55→20:50 · 6h 55m · 2S: WL 24", 200], ["Gujarat Mail · 22:00→05:45 · 7h 45m · 3A: RAC 7", 790], ["Vande Bharat Express · 15:45→21:15 · 5h 30m · CC: AVL 40", 1385]].map(([text, p]) => structure({text, price: "₹" + p}));
const FL = [["IndiGo 6E 2268 · 23:25→00:40 · 1h 15m · non-stop", 5877], ["Akasa QP 1121 · 06:10→09:55 · 3h 45m · 1 stop", 5420], ["IndiGo 6E 553 · 09:00→10:15 · 1h 15m · non-stop", 7120]].map(([text, p]) => structure({text, price: "₹" + p}));
let ok = 0, n = 0; const t = (name, got, want) => { n++; const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) ok++; else console.log("FAIL", name, "got", g, "want", w); };
const R = (a, F, q) => H.run(a, F, q);
// what the iPhone's 2B actually wrote for "just give me CC and 3A"
t("CC and 3A (two eq -> either)", R({action: "filter", where: [{field: "class", op: "eq", value: "CC"}, {field: "class", op: "eq", value: "3A"}]}, TR).indices, [1, 4, 5]);
t("class = AC -> AC flag", R({action: "filter", where: [{field: "class", op: "eq", value: "AC"}]}, TR).indices, [1, 4, 5]);
t("cheapest AC (pick + AC)", R({action: "pick", by: "price", order: "lowest", where: [{field: "class", op: "in", value: ["1A", "2A", "3A", "CC"]}]}, TR).index, 4);
t("cheapest overall", R({action: "pick", by: "price", order: "lowest"}, TR).index, 3);
t("fastest", R({action: "pick", by: "duration", order: "lowest"}, TR).index, 5);
t("seats available (status word)", R({action: "filter", where: [{field: "status", op: "in", value: ["AVL"]}]}, TR).indices, [2, 5]);
t("confirmed AC", R({action: "filter", where: [{field: "class", op: "in", value: ["CC", "3A"]}, {field: "status", op: "eq", value: "AVL"}]}, TR).indices, [5]);
t("leaving after 1 pm", R({action: "filter", where: [{field: "departs", op: "gt", value: "13:00"}]}, TR).indices, [2, 3, 4, 5]);
t("non-stop only", R({action: "filter", where: [{field: "stops", op: "eq", value: 0}]}, FL).indices, [0, 2]);
t("cheapest non-stop", R({action: "pick", by: "price", order: "lowest", where: [{field: "stops", op: "eq", value: "0"}]}, FL).index, 0);
t("compare 1 and 3", R({action: "compare", items: [1, 3]}, TR).indices, [0, 2]);
t("compare out of range", R({action: "compare", items: [1, 9]}, TR).type, "invalid");
t("made-up number rejected", R({action: "answer", text: "The 1 stop is 145 minutes longer"}, FL).type, "invalid");
t("grounded answer kept", R({action: "answer", text: "Akasa costs ₹5,420 and takes 225 minutes."}, FL).type, "answer");
t("unknown field dropped -> invalid filter", R({action: "filter", where: [{field: "wifi", op: "eq", value: true}]}, TR).type, "invalid");
t("pick on missing field", R({action: "pick", by: "rating"}, TR).type, "invalid");
t("ask agent", R({action: "ask_agent", question: "Refund policy?"}, TR).type, "ask_agent");
t("bad action", R({action: "book"}, TR).type, "invalid");
t("parse with prefix", H.parse('{"action":"filter","where":[{"field":"class","op":"eq","value":"CC"}]} trailing'), {action: "filter", where: [{field: "class", op: "eq", value: "CC"}]});
t("parse quote inside text", H.parse('{"action":"answer","text":"He said \\"hi\\" {ok}"}').text, 'He said "hi" {ok}');
t("parse broken", H.parse('{"action":"answer","text":"unterminated'), null);
console.log(`harness tests: ${ok}/${n}`);
{ const T = (text, p, cl) => structure({text, price: "₹" + p, classes: cl.map(([name, price]) => ({name, price}))});
  const F = [T("Vande Bharat Express · 06:00→11:35 · 5h 35m · CC: WL 98", 1220, [["CC", 1220], ["CC Tatkal", 1455], ["EC", 2315]]), T("Gujarat Mail · 22:00→05:45 · 7h 45m · SL: WL 40", 305, [["SL", 305], ["3A", 790], ["SL Tatkal", 420]]), T("Karnavati Express · 13:55→20:50 · 6h 55m · 2S: WL 45", 200, [["2S", 200], ["CC", 745], ["CC Tatkal", 905]])];
  const t2 = (name, got, want) => console.log(JSON.stringify(got) === JSON.stringify(want) ? "ok  " + name : `FAIL ${name}: ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  t2("CC or 3A uses full class list", H.run({action: "filter", where: [{field: "class", op: "eq", value: "CC"}, {field: "class", op: "eq", value: "3A"}]}, F).indices, [0, 1, 2]);
  t2("cheapest AC by class fare", H.run({action: "pick", by: "price", order: "lowest", where: [{field: "class", op: "eq", value: "AC"}]}, F).index, 2);
  t2("cheapest 3A", H.run({action: "pick", by: "price", order: "lowest", where: [{field: "class", op: "in", value: ["3A"]}]}, F).value, 790);
  t2("cheapest tatkal", H.run({action: "pick", by: "price", order: "lowest", where: [{field: "tatkal", op: "eq", value: true}]}, F).value, 420); }
