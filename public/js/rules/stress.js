// Port of vietify/rules/stress.py: the stress mark of the eSpeak languages that show
// stress (GEN-022). eSpeak's mark stands before the vowel, inside a syllable, so it
// rides on its vowel as a combining sign; inputs/ipa/frontend.js reads it from there.

export const STRESS_SIGN = "\u0301";

/** Move eSpeak's primary mark onto the vowel it stands before; the secondary ˌ is dropped. */
export function markStress(ipa) {
  ipa = ipa.replaceAll("ˌ", "");
  // a mark before a glide (Russian ё/ю/я `ˈja`) belongs to the vowel after it
  // a tilde (nasal vowel, Portuguese) stays next to its vowel: the sign goes after it
  return ipa.replace(/ˈ(j?\S)(\u0303?)/gu, `$1$2${STRESS_SIGN}`).replaceAll("ˈ", "");
}
