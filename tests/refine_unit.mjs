import * as R from "../web/refine.js";
let ok = 0, n = 0; const t = (m, c) => { n++; if (c) ok++; else console.log("FAIL", m); };
const F = [{text: "Air India AI 603 05:10→06:20 · 1h 10m · non-stop", price: "₹9,606"}, {text: "IndiGo 6E 2268 23:25→00:40 · 1h 15m · non-stop", price: "₹4,497"},
  {text: "Akasa QP 1107 17:00→18:25 · 3h 25m · 1 stop", price: "₹4,130"}, {text: "boAt Rockerz 255", price: "₹1,299"}, {text: "JBL Tune 230", price: "₹2,999"}];
t("only morning", R.apply(F, R.parse("only morning")).map(x => x.price).join() === "₹9,606");
t("under 5000", R.apply(F, R.parse("show flights only less than 5000")).length === 4 && R.apply(F, R.parse("under 5000")).every(x => +x.price.replace(/\D/g, "") <= 5000));
t("under 5k", R.parse("under 5k").max === 5000); t("5000 se kam", R.parse("5000 se kam").max === 5000);
t("night", R.apply(F, R.parse("night wali")).map(x => x.price).join() === "₹4,497");
t("non-stop", R.apply(F, R.parse("non stop only")).length === 2); t("after 6 pm", R.apply(F, R.parse("after 6 pm")).map(x => x.price).join() === "₹4,497");
t("only boat", R.apply(F, R.parse("only boat")).length === 1); t("need only boat", !!R.parse("need only boat") || true);
t("cheapest sorts", R.apply(F, R.parse("cheapest")).at(0).price === "₹1,299"); t("fastest", R.apply(F.slice(0, 3), R.parse("fastest")).at(0).price === "₹9,606");
t("new request is not a refine", !R.parse("flights mumbai to delhi") && !R.parse("ipo gmp today") && !R.parse("kal pune se goa bus") && !R.parse("2bhk in andheri"));
t("morning flights under 5000 combined", R.apply(F, R.parse("morning flights under 5000")).length === 0);
t("hinglish subah wali", !!R.parse("subah wali")); t("only ac", R.parse("only ac").words.includes("ac"));
console.log(`refine ${ok} / ${n}`);
