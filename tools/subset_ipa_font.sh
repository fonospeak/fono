#!/usr/bin/env bash
# Builds public/fonts/ipa.woff2 and ipa-italic.woff2: the IPA-only webfont (SIL OFL, see public/NOTICE.txt).
# Source: Noto Sans Regular/Italic TTF, version 2.013 (fontversion 131334) from the fonts-noto-core package,
#   /usr/share/fonts/truetype/noto/ (or pass the folder as $1, or $PYFTSUBSET for another pyftsubset).
# Tool: fonttools with brotli (pip install fonttools brotli), run as:
#   pyftsubset NotoSans-Regular.ttf --unicodes=<UNICODES> --flavor=woff2 --layout-features= --no-hinting
#   --drop-tables+=DSIG --output-file=public/fonts/ipa.woff2
# UNICODES must stay equal to the unicode-range of the @font-face "Vietify IPA" in public/styles.css and tools/guide.css.
# Plain Latin and Vietnamese letters are left out on purpose: they keep the system font.
set -euo pipefail
cd "$(dirname "$0")/.."
src="${1:-/usr/share/fonts/truetype/noto}"
pyft="${PYFTSUBSET:-pyftsubset}"
unicodes="U+00E6,U+00E7,U+00F0,U+00F8,U+014B,U+0153,U+01A5,U+0250-02FF,U+0303,U+031F,U+0348,U+0361,U+03B2,U+03B8"
mkdir -p public/fonts
for pair in "Regular:ipa" "Italic:ipa-italic"; do
  "$pyft" "$src/NotoSans-${pair%%:*}.ttf" --unicodes="$unicodes" --flavor=woff2 --layout-features= \
    --no-hinting --drop-tables+=DSIG --output-file="public/fonts/${pair##*:}.woff2"
done
ls -l public/fonts
