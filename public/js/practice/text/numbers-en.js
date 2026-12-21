// English number speller, ported from pronunciada/text/numbers.py (1.4.1). BigInt: numbers up to 10^36.

const ONES = ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen "
  + "fifteen sixteen seventeen eighteen nineteen").split(" ");
const TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const SCALES = ("_ thousand million billion trillion quadrillion quintillion sextillion septillion "
  + "octillion nonillion decillion").split(" ");
const LIMIT = 10n ** 36n;
const ORD = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };

function below1000(n) {
  const h = n / 100n;
  const r = Number(n % 100n);
  const low = r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? `-${ONES[r % 10]}` : "");
  if (!h) return low;
  return `${ONES[Number(h)]} hundred${r ? ` and ${low}` : ""}`;
}

export function cardinal(n) {
  if (n >= LIMIT) throw new RangeError(`${n} is too large (limit ${LIMIT})`);
  if (n < 1000n) return below1000(n);
  const k = Math.floor((String(n).length - 1) / 3);
  const unit = 1000n ** BigInt(k);
  const c = n / unit;
  const r = n % unit;
  let s = `${below1000(c)} ${SCALES[k]}`;
  if (r) s += (r < 100n ? " and " : ", ") + cardinal(r);
  return s;
}

export function ordinal(n) {
  const s = cardinal(n);
  const cut = Math.max(s.lastIndexOf(" "), s.lastIndexOf("-")) + 1;
  const head = s.slice(0, cut);
  let last = s.slice(cut);
  if (ORD[last]) last = ORD[last];
  else if (last.endsWith("y")) last = `${last.slice(0, -1)}ieth`;
  else last += "th";
  return head + last;
}

/** Years in pairs of digits: 1999 nineteen ninety-nine, 1905 nineteen oh-five, 1900 nineteen hundred. */
export function year(n) {
  if (n >= 10000n) return cardinal(n);
  const high = n / 100n;
  const low = n % 100n;
  if (!high || (high % 10n === 0n && low < 10n)) return cardinal(n);
  if (!low) return `${cardinal(high)} hundred`;
  return `${cardinal(high)} ${low < 10n ? `oh-${ONES[Number(low)]}` : cardinal(low)}`;
}

export function num2words(value, to = "cardinal") {
  return { cardinal, ordinal, year }[to](BigInt(value));
}
