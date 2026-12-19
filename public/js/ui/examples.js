// Sample sentences to start from, per language code (shown under an empty text box; one click converts).

export const EXAMPLES = {
  "en-us": ["I think these three things are worth it.", "Hello, how are you today?", "The quick brown fox jumps over the lazy dog.", "Thank you very much."],
  "en-gb": ["My brother thinks the weather is rather bad.", "Would you like a cup of tea?", "It's a lovely day, isn't it?", "Good morning, everyone."],
  fr: ["Tu veux du pain ou du riz ?", "Bonjour tout le monde.", "Je voudrais un café, s'il vous plaît.", "Il fait beau aujourd'hui."],
  de: ["Ich habe heute keine Zeit für Bücher.", "Guten Morgen, wie geht es dir?", "Ich hätte gern ein Bier.", "Vielen Dank."],
  "es-es": ["El perro de mi vecino corre mucho.", "Buenos días, ¿cómo estás?", "Me gustaría un café, por favor.", "Mucho gusto."],
  "es-419": ["Los perros de mi vecino corren mucho.", "Buenos días, ¿cómo andas?", "Quisiera un jugo, por favor.", "Muchas gracias."],
  it: ["Vorrei un caffè, per favore.", "Buongiorno, come stai?", "La pizza è buonissima.", "Grazie mille."],
  "pt-pt": ["Bom dia, como está?", "Queria um café, por favor.", "O pão está quente.", "Muito obrigado."],
  "pt-br": ["Bom dia, tudo bem?", "Eu queria um café, por favor.", "Minha mãe mora no Rio de Janeiro.", "Muito obrigado."],
  hi: ["नमस्ते, आप कैसे हैं?", "मुझे चाय पसंद है।", "धन्यवाद", "मेरा नाम राम है।"],
  ru: ["Мама моет большое окно.", "Здравствуйте, как дела?", "Спасибо большое.", "Я люблю чай."],
  ch: ["我是学生，他是老师。", "你好", "谢谢你，我爱你。", "nǐ hǎo"],
  ja: ["今日は疲れたから、お酒を飲みます。", "日本語を勉強しています。", "ありがとうございます", "ohayou gozaimasu"],
  ko: ["서울에서 물을 마셔요.", "안녕하세요", "감사합니다", "맛있어요"],
  ipa: ["bɔ̃ʒuʁ", "ɛlo wɜːld"],
};

// Languages whose input is not plain text get a one-line hint (i18n key `hint_<code>`).
export const HINTED = new Set(["ch", "ja", "ko", "ipa"]);
