#!/usr/bin/env python3
"""Check the JS port of Pronunciada's text front-ends (public/js/practice/text/: en fr es it pt ru de ko zh)
against the Python original (pronunciada.core.phones_for, pinned 1.4.1).

Writes the Python targets of a list of texts, in order, as JSON lines; tools/port_check.mjs builds the
JS targets of the same texts with one front-end (same order: the front-end keeps a word cache) and
lists every difference.

    PRONUNCIADA_PYTHON=~/.venvs/pronunciada/bin/python npm run port:check            # fixture texts, every language
    PRONUNCIADA_PYTHON=~/.venvs/pronunciada/bin/python npm run port:check -- --full  # + every lexicon word
    ... npm run port:check -- --lang fr,es   # only these languages (default: all)
    ... npm run port:check -- --write    # rewrite test/fixtures/pronunciada-<lang>.jsonl.gz (npm test reads them)
    ... npm run port:copy                # copy the lexicon files into public/practice/lex/

The fixture texts: the lesson items (English), the corpus of ../vietify/test/testcases/<lang>*, TRICKY and
TRICKY_LANG below, a sample of the lexicon words, reversed and capitalised words (letter rules,
abbreviations), runs of 8 words and numbers with decimals, ordinals and huge values (--full: all of them).

Chinese takes its pinyin from pinyin-pro, not from pypinyin as Python does, so its rows also hold pypinyin's readings:
the JS front-end is checked with those (words, script, tones, sounds must be equal).
"""
import argparse
import gzip
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

PINNED = "1.4.1"
ROOT = Path(__file__).resolve().parent.parent
LEX_OUT = ROOT / "public" / "practice" / "lex"
CORPUS = ROOT.parent / "vietify" / "test" / "testcases"
FIXTURE_WORDS = 1500        # lexicon words in a fixture (--full: all)

# per language: corpus folders, lexicon file whose words are sampled, files copied to public/practice/lex/,
# ordinal suffixes of the number tokens
LANGS = {
    "en": dict(corpus=["en-*"], words="en.tsv.gz", files=["en.tsv.gz", "en_lts.tsv.gz"], ords=["st", "nd", "rd", "th", "s", "'s"]),
    "fr": dict(corpus=["fr"], words="fr.tsv.gz", files=["fr.tsv.gz", "fr_lts.tsv.gz"], ords=["er", "re", "ère", "e", "ème", "es", "èmes"]),
    "es": dict(corpus=["es-*"], words="es_words.txt.gz", files=["es_words.txt.gz"], ords=["º", "ª", "°", "o", "a", "er", "ra", "do", "da", "to", "vo", "no", "mo"]),
    "it": dict(corpus=["it"], words="it.tsv.gz", files=["it.tsv.gz", "it_lts.tsv.gz"], ords=["º", "ª", "°"]),
    "pt": dict(corpus=["pt-*"], words="pt.tsv.gz", files=["pt.tsv.gz"], ords=["º", "ª", "°", "o", "a"]),
    "ru": dict(corpus=["ru"], words="ru.tsv.gz",
               files=["ru.tsv.gz", "ru_stress.tsv.gz", "ru_stress_extra.tsv.gz", "ru_stress_fix.tsv.gz", "ru_vowels.json"],
               ords=["-й", "-го", "-му", "й", "е", "-я", "-е", "-х", "-ми", "-ю", "-ое", "-ая", "-ой"]),
    "de": dict(corpus=["de"], words="de.tsv.gz", files=["de.tsv.gz", "de_lts.tsv.gz", "en.tsv.gz", "en_lts.tsv.gz"], ords=[]),
    "ko": dict(corpus=["ko"], words=None, files=[], ords=[]),  # no lexicon: hangul() below
    "zh": dict(corpus=[], words=None, files=[], ords=[]),  # no lexicon: chinese() below; the corpus is pinyin
}


def fixture(lang):
    return ROOT / "test" / "fixtures" / f"pronunciada-{lang}.jsonl.gz"


TRICKY = [
    "Think about it.", "THINK", "I can't do it, can you?", "the apple and the pear", "What a day!",
    "Get it out of the box.", "He told him his name.", "Mr. Smith met Dr. Jones at 5 p.m.",
    "NASA and the FBI", "U.N. U.S.A.", "e.g. this, i.e. that", "It costs $5 & 10% more.",
    "In 1999 and 2024 and 1905 and 1900 and 2005.", "the 1990s and 80s", "my 21st birthday, the 3rd time",
    "3.14 and 1,000,000 and 2,5", "o'er the hills, bless'd and lov'd", "heav'n ev'ry pow'r", "whate'er where'er",
    "rock 'n' roll", "John's dog's bone", "well-known mother-in-law", "Æthiopia and the œuvre",
    "glorpy snarfle blixit", "unblinkingly misremembered", "button bottle rhythm", "running jumping singing",
    "better water city", "Hello world", "  spaced   out  ", "na\u00efve caf\u00e9 r\u00e9sum\u00e9",
    "\uff28\uff45\uff4c\uff4c\uff4f", "soft\u00adhyphen zero\u200bwidth", "tab\there", "and", "a", "the end",
    "x", "I", "a.m.", "100", "0", "007", "1st", "12th", "1,234.56", "5%", "@home", "°C", "Q&A",
    "", "   ", "123456789012345678901234567890123456789", "a" * 101,
]

# per language, beyond TRICKY (which every language also gets: numbers, symbols, blanks, long runs)
TRICKY_LANG = {
    "fr": ["L'homme et l'enfant", "Qu'est-ce que c'est ?", "Les amis arrivent aujourd'hui.", "Ils ont un grand hôtel.",
           "Vingt-et-un, quatre-vingt-dix-neuf, mille deux cent trente-quatre", "quelqu'un jusqu'à lorsqu'il",
           "M. Dupont et Mme Martin, Dr Petit, etc.", "C'est 5 € ou 10 % de plus, n° 3", "le 1er mai, la 2e fois, 21ème",
           "3,14 et 1 000 000 et 2.5", "Ça va très bien, merci beaucoup !", "Un petit héros haut", "NASA et SNCF",
           "peut-être, c'est-à-dire, est-ce", "Nous avons des enfants. Vous êtes ici.", "jusqu'ici presqu'île", "œuf cœur"],
    "es": ["¿Cómo estás? ¡Muy bien!", "El niño y la niña", "México, Texas y Oaxaca", "Tengo 21 años y 1,5 euros",
           "veintiuno de enero, el 1º y el 2ª", "Sr. López y Dra. García, Ud.", "quiero que quien guerra güero",
           "Cien mil, 1.000, 3.14, 2,5 y 100 000", "Los EE.UU. y la ONU", "ayer hoy muy cuando fuimos a la escuela",
           "rock web wifi jazz show hockey", "Hay 3 mil 500 personas", "5 % de 20 €", "agua huevo hielo cuota"],
    "it": ["L'amico dell'anno", "Dove vai, Maria?", "Sig. Rossi e Dott. Bianchi", "il 1° e la 2ª volta, 21°",
           "Ho 23 anni e 1,5 euro, 1.234.567", "quell'uomo e un'altra", "Perché sì? Più o meno.", "nell'acqua sull'albero",
           "gli zii dell'università", "123 e 118 e 1000023", "città virtù caffè", "NASA e USA", "buon giorno, bell'amico"],
    "pt": ["Olá, como você está?", "O meu amigo não vem", "Sr. Silva e Dra. Costa", "Tenho 21 anos e 1,5 real, 1.101",
           "o 1º e a 2ª vez, 21º", "pão mãe põe três não", "quando guerra frequência cinquenta", "exame texto explicar",
           "mil cento e um, 2.200.000.000.000", "R$ 5 e 10 % a mais", "srd", "o ônibus é bom, tchau", "UFRJ e EUA", "ele disse que sim"],
    "ru": ["Привет, как дела?", "Я иду в школу к другу с мамой", "Ёлка и ёж", "мо\u0301й сло\u0301во",
           "В 2024 году было 3,5 млн. человек", "21-й век и 3-го числа, 100-й", "т.е. и т.д. и т.п.", "км, кг, см и тыс.",
           "что его солнце чтобы", "NASA и США", "из-за чего-то кто-нибудь", "1 000 000 и 2.5 и 0,25", "Сегодня хорошая погода.",
           "в воскресенье с сыном к кому", "здравствуйте, пожалуйста"],
    "de": ["Guten Morgen, wie geht's?", "Ich habe 21 Jahre, 1.234,56 Euro und 3,5 %", "im Jahr 1999 und 1905 und 2024",
           "z.B. das, d.h. dies, u.a. usw. bzw.", "Dr. Müller und Prof. Schmidt, Hr. Meier", "Straßenbahnhaltestelle Donaudampfschifffahrt",
           "Kivu-See und Nord-Süd-Verbindung", "Computer, Handy, Team, Bluetooth, Jeans", "ÄÖÜ äöü ß", "NASA und EU, die USA", "Zwölf Boxkämpfer",
           "der die das den dem des ein eine", "Haus Häuser Hausmeister Arbeitszeit", "Mio. und Mrd., ca. 5 kg"],
    "ko": ["안녕하세요. 만나서 반갑습니다!", "국물이 같이 좋다. 신라 읽다 123", "값이 비싸요", "밟다 밟아 밟는 밟", "옷 안에 꽃잎", "할 일이 많아요",
           "무슨 일 있어요?", "나의 의사 희망 주의 의의", "독립문 종로 설날 침략", "좋아 좋고 좋네 않다 않는 잃다 잃어", "굳이 닫히다 핥이다 같이",
           "닭이 닭과 닭 여덟 삶다 앉다 없다 읊다 값", "커피 2잔, 물 3병", "저는 29살이에요", "20살 21살 99살 100살", "7시 30분, 13시 5분, 12시간",
           "6월 10월 11월 6 월", "3개월 5개국 3개 20개 19명 30명", "010-1234-5678", "50% 3.5% 1,234,567원", "10000 110000 100000000 1000000000000",
           "K팝 BTS와 LG", "It's 한국", "ㅋㅋㅋ 네ㅋ", "한국語 中国", "２０２４년 ５월", "½컵 ²개 ①번", "(서울) 부산·대구 “네” 1.2.3", "안녕\n하세요\t네",
           "각 낱 닻 부엌 앞 꽃 밭 히읗", "ª가 ß나 ʰ다 Ⅳ라 Å마"],
    "zh": ["我们一起去公园吧", "银行行长在长沙长大", "他得了第一名，觉得很高兴！", "这个音乐会在首都北京", "重庆的重要工厂重新开工", "他慢慢地走过来了",
           "有效地寻找", "东西太重了，我拿不动", "你数一数有多少数字", "校长在学校校对文章", "這個週末我們一起去臺灣旅行", "頭髮長了，要去理髮", "乾隆皇帝很乾淨",
           "她的头发很漂亮", "小老虎很好玩", "展览馆", "我也想买五把好雨伞", "想想，走走，姐姐，小姐，哪里", "是不是？好不好？看一看", "看不见 看得见 对不起 怎么样 不对",
           "一个 一天 一年 一起 统一 第一 十一 一月 一号 一九九五 一万 二十一万 一百一十", "花儿 女儿 哪儿 玩儿 一点儿 新生儿 儿子", "孩子 原子 分子 王子 桌子",
           "他去过北京。过来！", "顯著的著作，看著我", "2019年 2个 第2 2年 2000 200 20 12 10 0 007 13800138000", "3.5 45% 7,000 1,234,567.8 1,2,3 1,2.5%",
           "我有2019個蘋果，10000元，3.5億", "２０２４年５月１日，百分之５０％", "我爱Beijing和K-pop！", "〇 二〇二四年", "他说：“你好。”", "面包 很高 安静 看书 新年",
           "雨 吕 绿 女 略 学 月 元 云 用 有 翁 我", "资次四 知吃是日 波破摸佛", "嗯 哦 欸 呣 哼", "期 企业 危险 质量 知识 研究 星期 突击", "吉野家 㐀", "あ你 안好 ½个 ②你", "12345678901234567890个"],
}

PINYIN = ["ni3 hao3", "nǐ hǎo", "nǐhǎo, wǒ shì Mínmín!", "xī'ān xi1an1 xian1", "zhi1·dao4 =zen3'me5'=yang4", "huār nar3 na3r nü3 lv4 nǚ'ér",
          "xiao3lao3hu3 zhan3lan3guan3", "wo3 xiang3 mai3 yu3san3", "ma1ma jie3jie5 ma0", "zhuāng shuǐ liú jiǒng xióng quánmiàn", "Hen3 Gao1", "wo3 hen3 hao3. hao3!"]


def hangul(full):
    """Every coda before every onset, in one word and across two; every syllable alone. Not full: two vowels, one syllable in 7."""
    from pronunciada.hangul import L, T, V

    block = lambda l, v, t: chr(0xAC00 + (L.index(l) * 21 + V.index(v)) * 28 + T.index(t))
    out = []
    for t in T:
        for l in L:
            for v in V if full else "ㅏㅣ":
                a, b = block("ㄱ", "ㅏ", t), block(l, v, "")
                out += [a + b, f"{a} {b}"]
    out += [chr(c) for c in range(0xAC00, 0xAC00 + 11172, 1 if full else 7)]
    out += ["".join(chr(0xAC00 + (i * 7919 + k * 5557) % 11172) + " " * (k % 3 == 2) for k in range(12)) for i in range(5000 if full else 300)]
    counters = ["살", "시", "시간", "명", "개", "개월", "월", "번", " 병", "%", "원"]
    return out + [f"{n}{c}" for n in range(0, 101, 1 if full else 3) for c in counters]


def chinese(full):
    """Sentences of Common Voice (CC0, in the pronunciada source tree next to the repos, if there), jieba's words, runs of words."""
    import jieba

    out = []
    for f in sorted((ROOT.parent / "vietify").glob(f"pronunciada-{PINNED}/bench/data/cv_real/zh-*.jsonl")):
        sentences = list(dict.fromkeys(json.loads(line)["sentence"] for line in f.read_text(encoding="utf-8").splitlines()))
        out += sentences[::1 if full else 5]
    jieba.initialize()
    words = [w for w, n in jieba.dt.FREQ.items() if n and all("\u4e00" <= c <= "\u9fff" for c in w)]
    out += words[::1 if full else 401]
    common = sorted(words, key=lambda w: -jieba.dt.FREQ[w])[:20000]
    out += ["".join(common[(i * 7919 + k * 5557) % len(common)] for k in range(7)) for i in range(20000 if full else 300)]
    third = [c for c in "我你好买小老想有五九也很美水手马雨伞给可以把写点早晚打反法使表走跑品海管理"]
    out += ["".join(third[(i * 31 + k * 17 + i * k) % len(third)] for k in range(3 + i % 5)) for i in range(5000 if full else 200)]
    return out + [f"{n}{c}" for n in range(0, 101, 1 if full else 7) for c in ["", "年", "个", "月", "号", "%", " 天"]]


def numbers(lang, full):
    """Number tokens: cardinals, decimals, thousands groups, ordinals, huge values, the edges of the spellers."""
    ords = LANGS[lang]["ords"]
    step = 1 if full else 37
    out = [str(n) for n in range(0, 3000, step)]
    out += [f"{n}{ords[n % len(ords)]}" for n in range(0, 300, 1 if full else 7)] if ords else []
    out += [f"{n}." for n in range(0, 40, 1 if full else 5)]
    for k in range(1, 40):
        out += [str(10 ** k), str(10 ** k - 1), str(2 * 10 ** k + 1), str(7 * 10 ** k + 123456789)]
        if ords:
            out += [f"{10 ** k}{ords[k % len(ords)]}", f"{10 ** k - 1}{ords[(k + 1) % len(ords)]}"]
    # es / pt ordinals at the float-log edges and scale boundaries
    for k in (6, 9, 12, 15, 18):
        top = 10 ** k
        for j in range(1, 5000 if full else 12):
            out += [str(top - j), str(top + j)]
            if ords:
                out.append(f"{top - j}{ords[j % len(ords)]}")
    for a in (0, 1, 2, 3, 12, 21, 100, 1234, 1000000):
        for b in ("0", "5", "05", "50", "14", "007", "123", "1234", "99999", "000000", "00001"):
            for sep in (",", "."):
                out.append(f"{a}{sep}{b}")
    out += ["1.234.567", "1 234 567", "1\u00a0234\u00a0567", "1,234,567", "1.234,56", "1,234.56", "12 345,5", "0,05", "3,0", "2,10",
            "1.000", "1,000", "10.000", "100 000", "1.5", "1,5", "0.00001", "0,00001", "123456789,123456789",
            "9" * 40 + ",5", "1" * 400, "1" * 5000, "5%", "5 %", "20 €", "$3", "3 + 4 = 7", "12 345", "12  345"]
    return out


def reexec():
    py = os.environ.get("PRONUNCIADA_PYTHON")
    if py and not os.environ.get("_PORT_CHECK_REEXEC"):
        os.environ["_PORT_CHECK_REEXEC"] = "1"
        os.execv(py, [py, *sys.argv])


def lex_dir():
    import pronunciada

    return Path(pronunciada.__file__).parent / "data" / "lex"


def lexicon_words(lang):
    name = LANGS[lang]["words"]
    with gzip.open(lex_dir() / name, "rt", encoding="utf-8") as f:
        return [line.rstrip("\n").split("\t", 1)[0] for line in f if line[:1] != "#" and line.strip()]


def texts(lang, full):
    out = []
    if lang == "en":
        for f in sorted((ROOT / "practice" / "lessons").glob("en*.json")):
            out += [t for les in json.loads(f.read_text(encoding="utf-8"))["lessons"] for t in les["items"]]
    for pattern in LANGS[lang]["corpus"]:
        for f in sorted(CORPUS.glob(f"{pattern}/*.txt")):
            out += [line.strip() for line in f.read_text(encoding="utf-8").splitlines() if line.strip()]
    out += TRICKY + TRICKY_LANG.get(lang, [])
    if lang == "ko":
        return out + hangul(full) + numbers(lang, full)
    if lang == "zh":
        out += [t for les in json.loads((ROOT / "practice" / "lessons" / "zh.json").read_text(encoding="utf-8"))["lessons"] for t in les["items"]]
        # Latin letters alone are read as pinyin, which Python has as another function (PINYIN)
        return [t for t in out + chinese(full) + numbers(lang, full) if not re.search(r"[A-Za-z]", unicodedata.normalize("NFKD", t)) or re.search(r"[\u3400-\u9fff]", t)]
    words = lexicon_words(lang)
    step = 1 if full else (40 if lang == "en" else max(40, len(words) // FIXTURE_WORDS))
    out += words[::step]
    out += [w[::-1] for w in words[::step * 5]]                    # mostly unknown: letter rules
    out += [w.upper() for w in words[::step * 25]] + [w.capitalize() for w in words[3::step * 25]]
    out += [" ".join(words[i:i + 8]) for i in range(7, len(words) - 8, step * 50)]   # cross-word rules
    out += numbers(lang, full)
    return out


def targets(items, lang):
    from pronunciada.core import phones_for, phones_from_pinyin

    extra = {}
    if lang == "zh":
        from pronunciada.text import get_g2p

        for text in PINYIN:
            yield {"text": text, "pinyin": [w["syllables"] for w in phones_from_pinyin(text)["words"]]}
        g2p, lazy = get_g2p("zh"), get_g2p("zh")._lazy

        def record(words, **options):
            out = lazy(words, **options)
            extra["alone" if isinstance(words, str) else "readings"].append([words, out[0]] if isinstance(words, str) else out)
            return out

        g2p._lazy = record
    for text in items:
        if lang == "zh":
            extra = {"readings": [], "alone": []}
            g2p._cit.clear()
        try:
            yield {"text": text, "target": phones_for(text, lang), **extra}
        except (ValueError, TypeError) as e:
            yield {"text": text, "error": type(e).__name__}


def write(path, items, lang):
    with gzip.open(path, "wt", encoding="utf-8") as f:
        for row in targets(items, lang):
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def main():
    reexec()
    ap = argparse.ArgumentParser()
    ap.add_argument("--full", action="store_true", help="every lexicon word and number, not a sample")
    ap.add_argument("--write", action="store_true", help="rewrite the fixtures")
    ap.add_argument("--copy", action="store_true", help="copy the lexicon files into public/practice/lex/")
    ap.add_argument("--part", default="0/1", help="only slice i of n of the texts, as i/n: run the slices of a --full check side by side")
    ap.add_argument("--lang", default=",".join(LANGS), help="comma-separated Pronunciada codes (default: all)")
    args = ap.parse_args()
    langs = args.lang.split(",")
    for lang in langs:
        if lang not in LANGS:
            raise SystemExit(f"unknown language {lang}; one of {', '.join(LANGS)}")
    try:
        import pronunciada
    except ImportError:
        raise SystemExit("pronunciada not installed: set PRONUNCIADA_PYTHON (see tools/make_targets.py)")
    if pronunciada.__version__ != PINNED:
        raise SystemExit(f"pronunciada {pronunciada.__version__} installed, need {PINNED}")
    if args.copy:
        LEX_OUT.mkdir(parents=True, exist_ok=True)
        names = sorted({n for lang in langs for n in LANGS[lang]["files"]})
        for name in names:
            shutil.copyfile(lex_dir() / name, LEX_OUT / name)
        # sizes + version, committed: tools/assets.mjs packs the files as a release asset and checks them
        sizes = {p.name: p.stat().st_size for p in sorted(LEX_OUT.iterdir()) if p.name != "files.json"}
        (LEX_OUT / "files.json").write_text(json.dumps({"pronunciada": PINNED, "files": sizes}, indent=1) + "\n")
        print(f"copied {len(names)} files to {LEX_OUT.relative_to(ROOT)} (+ files.json)")
        return
    part, parts = map(int, args.part.split("/"))
    if args.write and parts > 1:
        raise SystemExit("--write needs every text")
    failed = 0
    for lang in langs:
        items = texts(lang, args.full)[part::parts]
        if args.write:
            path = fixture(lang)
            path.parent.mkdir(parents=True, exist_ok=True)
            write(path, items, lang)
            print(f"wrote {len(items)} targets to {path.relative_to(ROOT)}")
            continue
        print(f"[{lang}] ", end="", flush=True)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "targets.jsonl.gz"
            write(path, items, lang)
            failed += bool(subprocess.call(["node", str(ROOT / "tools" / "port_check.mjs"), str(path), lang]))
    raise SystemExit(1 if failed else 0)


if __name__ == "__main__":
    main()
