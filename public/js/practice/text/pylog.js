// Natural logarithm rounded correctly to the nearest double, as CPython's math.log (glibc) gives it in all but
// vanishingly rare cases. Math.log of V8 differs from it in the last digit for some arguments, and the targets
// compare exact floats (tools/port_check.py). Fixed-point BigInt, ln(y) = 2 atanh((y-1)/(y+1)).

const P = 256n;
const ONE = 1n << P;

function atanhSeries(z) {
  // z = scaled fraction with |z| < 0.2
  const neg = z < 0n;
  const a = neg ? -z : z;
  const z2 = (a * a) >> P;
  let term = a;
  let sum = 0n;
  for (let n = 1n; term !== 0n; n += 2n) {
    sum += term / n;
    term = (term * z2) >> P;
  }
  return neg ? -sum : sum;
}

const LN2 = 2n * atanhSeries(ONE / 3n);

const bits = new DataView(new ArrayBuffer(8));

/** log(x) for a finite x > 0. */
export function log(x) {
  if (!(x > 0) || !Number.isFinite(x)) return Math.log(x);
  bits.setFloat64(0, x);
  const hi = bits.getUint32(0);
  const lo = bits.getUint32(4);
  const exp = (hi >>> 20) & 0x7ff;
  let m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
  let e;
  if (exp === 0) { // subnormal
    e = -1074;
  } else {
    m |= 1n << 52n;
    e = exp - 1075;
  }
  if (m === 1n << 52n && e === -52) return 0; // x == 1
  const bl = m.toString(2).length;
  let k = e + bl;
  let y = m << (P - BigInt(bl)); // y in [0.5, 1)
  if (y * y < 1n << (2n * P - 1n)) { // y < sqrt(1/2)
    y <<= 1n;
    k -= 1;
  }
  const z = ((y - ONE) << P) / (y + ONE);
  const r = BigInt(k) * LN2 + 2n * atanhSeries(z);
  return Number(r) / 2 ** Number(P);
}
