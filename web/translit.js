// translit.js - Hindi, Marathi and Gujarati script to the Roman letters the rest of Bubble reads.
// Common words come from a small dictionary; anything else is spelled out sound by sound.
const DICT = {
  "से": "se", "में": "mein", "मे": "mein", "मुझे": "mujhe", "चाहिए": "chahiye", "चाहिये": "chahiye", "बस": "bus", "ट्रेन": "train", "रेल": "train", "फ्लाइट": "flight", "उड़ान": "flight",
  "कल": "kal", "आज": "aaj", "परसों": "parso", "का": "ka", "की": "ki", "के": "ke", "को": "ko", "है": "hai", "हैं": "hai", "जाना": "jana", "टिकट": "ticket", "सस्ता": "sasta", "सस्ती": "sasti",
  "दिल्ली": "delhi", "मुंबई": "mumbai", "पुणे": "pune", "गोवा": "goa", "बेंगलुरु": "bangalore", "बैंगलोर": "bangalore", "अहमदाबाद": "ahmedabad", "जयपुर": "jaipur", "हैदराबाद": "hyderabad", "चेन्नई": "chennai", "कोलकाता": "kolkata", "लखनऊ": "lucknow", "इंदौर": "indore", "सूरत": "surat", "नागपुर": "nagpur", "वडोदरा": "vadodara", "नासिक": "nashik",
  "बिरयानी": "biryani", "पिज़्ज़ा": "pizza", "पिज्जा": "pizza", "खाना": "khana", "किराया": "rent", "किराए": "rent", "फ्लैट": "flat", "घर": "ghar", "होटल": "hotel", "दाम": "price", "कीमत": "price", "कितने": "kitne", "कितना": "kitna", "मौसम": "mausam", "पर": "par", "बारिश": "barish",
  "पुण्याहून": "pune se", "गोव्याला": "goa", "मला": "", "जायचे": "jana", "आहे": "hai", "मुंबईहून": "mumbai se",
  "થી": "se", "માં": "mein", "મારે": "", "જવું": "jana", "છે": "hai", "બસ": "bus", "ટ્રેન": "train", "ફ્લાઇટ": "flight", "કાલે": "kal", "આજે": "aaj",
  "અમદાવાદ": "ahmedabad", "સુરત": "surat", "વડોદરા": "vadodara", "રાજકોટ": "rajkot", "મુંબઈ": "mumbai", "દિલ્હી": "delhi", "પુણે": "pune", "ગોવા": "goa", "બિરયાની": "biryani", "ભાડે": "rent",
};
const CONS = "k kh g gh n ch chh j jh n t th d dh n t th d dh n n p ph b bh m y r r l l l v sh sh s h".split(" ");
const VOW = {"अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au"};
const MAT = {"ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ं": "n", "ँ": "n", "ः": "h", "्": ""};
// Gujarati sits 0x180 above Devanagari with the same layout, so it is shifted down and read the same way
const toDeva = w => w.replace(/[\u0A80-\u0AFF]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x180));
function sound(w) {
  w = toDeva(w).replace(/\u093C/g, ""); let out = "";
  for (let i = 0; i < w.length; i++) { const c = w[i], code = c.charCodeAt(0);
    if (VOW[c]) { out += VOW[c]; continue; }
    if (code >= 0x0915 && code <= 0x0939) { out += CONS[code - 0x0915] || ""; const nx = w[i + 1];
      if (!(nx && MAT[nx] !== undefined) && i < w.length - 1) out += "a"; continue; }
    if (MAT[c] !== undefined) { out += MAT[c]; continue; }
    if (code >= 0x0966 && code <= 0x096F) { out += code - 0x0966; continue; }
    out += c; }
  return out;
}
export const hasIndic = q => /[\u0900-\u097F\u0A80-\u0AFF]/.test(q);
export function toRoman(q) {
  if (!hasIndic(q)) return q;
  return String(q).split(/(\s+)/).map(w => { if (!hasIndic(w)) return w; const bare = w.replace(/[।,.?!]/g, "");
    if (DICT[bare] !== undefined) return DICT[bare];
    for (const suf of ["से", "में", "का", "की", "के", "को", "थी", "માં", "ला", "हून"]) if (bare.endsWith(suf) && DICT[bare.slice(0, -suf.length)]) return DICT[bare.slice(0, -suf.length)] + " " + (DICT[suf] ?? "");
    return sound(bare); }).join("").replace(/\s+/g, " ").trim();
}
