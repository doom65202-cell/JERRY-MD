const settingsStore = require("./settingsStore");

const SUPPORTED_LANGUAGES = [
  "english",
  "swahili",
  "french",
  "german",
  "portuguese",
  "arabic",
  "russian",
  "mandarin",
  "mexican", // Mexican Spanish
];

// Best-effort translations for the bot's core recurring strings. These are
// not professionally verified — worth a native-speaker check before
// relying on them for anything formal. Anything not covered here just
// falls back to English so the bot never shows a blank/broken string.
const STRINGS = {
  greeting_autoreply: {
    english: "Hello, greetings to you too, this is a WhatsApp automation bot that is active in this account. The owner will respond to you in a few, meanwhile, type \".menu\"/\".help\" to see what I can do.",
    swahili: "Habari, salamu kwako pia, huyu ni roboti wa kiotomatiki wa WhatsApp anayefanya kazi kwenye akaunti hii. Mmiliki atakujibu hivi punde, wakati huo huo, andika \".menu\"/\".help\" kuona ninachoweza kufanya.",
    french: "Bonjour, salutations à vous aussi, ceci est un bot d'automatisation WhatsApp actif sur ce compte. Le propriétaire vous répondra sous peu, en attendant, tapez \".menu\"/\".help\" pour voir ce que je peux faire.",
    german: "Hallo, ebenfalls Grüße an dich, dies ist ein WhatsApp-Automatisierungsbot, der auf diesem Konto aktiv ist. Der Besitzer wird dir bald antworten, tippe in der Zwischenzeit \".menu\"/\".help\", um zu sehen, was ich kann.",
    portuguese: "Olá, saudações para você também, este é um bot de automação do WhatsApp ativo nesta conta. O proprietário responderá em breve, enquanto isso, digite \".menu\"/\".help\" para ver o que posso fazer.",
    arabic: "مرحبًا، وتحياتي لك أيضًا، هذا بوت أتمتة واتساب نشط على هذا الحساب. سيرد عليك المالك قريبًا، وفي هذه الأثناء اكتب \".menu\"/\".help\" لترى ما يمكنني فعله.",
    russian: "Привет, и вам того же, это бот автоматизации WhatsApp, активный на этом аккаунте. Владелец скоро вам ответит, а пока введите \".menu\"/\".help\", чтобы увидеть, что я умею.",
    mandarin: "你好，也向你问好，这是一个在此账号上运行的 WhatsApp 自动化机器人。主人稍后会回复你，同时输入 \".menu\"/\".help\" 查看我能做什么。",
    mexican: "Hola, saludos para ti también, este es un bot de automatización de WhatsApp activo en esta cuenta. El dueño te responderá en breve, mientras tanto, escribe \".menu\"/\".help\" para ver qué puedo hacer.",
  },
  unrecognised_command: {
    english: "Error!!\nUnidentified Command! 😒😒\nType \".help\" For assistance",
    swahili: "Hitilafu!!\nAmri Haitambuliki! 😒😒\nAndika \".help\" Kwa Usaidizi",
    french: "Erreur !!\nCommande non reconnue ! 😒😒\nTapez \".help\" pour de l'aide",
    german: "Fehler!!\nUnbekannter Befehl! 😒😒\nTippe \".help\" für Hilfe",
    portuguese: "Erro!!\nComando não reconhecido! 😒😒\nDigite \".help\" para ajuda",
    arabic: "خطأ!!\nأمر غير معروف! 😒😒\nاكتب \".help\" للمساعدة",
    russian: "Ошибка!!\nНеизвестная команда! 😒😒\nВведите \".help\" для помощи",
    mandarin: "错误!!\n无法识别的命令！😒😒\n输入 \".help\" 获取帮助",
    mexican: "¡Error!!\n¡Comando no reconocido! 😒😒\nEscribe \".help\" para ayuda",
  },
};

function t(key, lang) {
  const language = lang || settingsStore.getGlobal("language", "english");
  return STRINGS[key]?.[language] || STRINGS[key]?.english || key;
}

function setLanguage(lang) {
  const normalized = (lang || "").trim().toLowerCase();
  if (!SUPPORTED_LANGUAGES.includes(normalized)) return null;
  settingsStore.setGlobal("language", normalized);
  return normalized;
}

function getLanguage() {
  return settingsStore.getGlobal("language", "english");
}

module.exports = { t, setLanguage, getLanguage, SUPPORTED_LANGUAGES };
