export type LanguageId = "es" | "ja" | "fr" | "de";

export interface Phrase {
  /** English meaning. Always natural English, not a literal gloss. */
  en: string;
  /** The phrase in the target language, with correct script. */
  target: string;
  /** Latin transliteration for scripts that need one (Japanese). */
  romanization?: string;
  /** One short teaching note shown as the explanation. */
  note: string;
}

export interface Skill {
  id: string;
  title: string;
  level: "A1" | "A2" | "B1";
  summary: string;
  phrases: Phrase[];
}

export interface LanguagePack {
  id: LanguageId;
  name: string;
  nativeName: string;
  /** Short code shown in the language mark, e.g. ES. */
  code: string;
  tagline: string;
  speechLocale: string;
  /** Some scripts are taught through romanization for beginners. */
  romanized: boolean;
  skills: Skill[];
}

const spanish: LanguagePack = {
  id: "es",
  name: "Spanish",
  nativeName: "Español",
  code: "ES",
  tagline: "Warm, widely spoken, and forgiving of mistakes.",
  speechLocale: "es-ES",
  romanized: false,
  skills: [
    {
      id: "greetings",
      title: "First hellos",
      level: "A1",
      summary: "Greet someone, introduce yourself, and leave politely.",
      phrases: [
        { en: "Hello, how are you?", target: "Hola, ¿cómo estás?", note: "Estás is the informal you; use está with a stranger or an elder." },
        { en: "Good morning.", target: "Buenos días.", note: "Spanish greetings agree with the noun: días is masculine plural." },
        { en: "Good afternoon.", target: "Buenas tardes.", note: "Use tardes from lunchtime until dark; then it becomes buenas noches." },
        { en: "My name is Ana.", target: "Me llamo Ana.", note: "Literally 'I call myself Ana'. Also correct: Mi nombre es Ana." },
        { en: "Nice to meet you.", target: "Mucho gusto.", note: "The standard reply is igualmente, 'likewise'." },
        { en: "See you later.", target: "Hasta luego.", note: "Hasta means 'until'; luego means 'later'." },
      ],
    },
    {
      id: "ser-estar",
      title: "Ser and estar",
      level: "A1",
      summary: "Two verbs for 'to be', and when each one is right.",
      phrases: [
        { en: "I am a student.", target: "Soy estudiante.", note: "Ser describes identity and role: soy estudiante." },
        { en: "I am at home.", target: "Estoy en casa.", note: "Estar describes location, even a permanent one: estoy en casa." },
        { en: "She is tired.", target: "Ella está cansada.", note: "A temporary state takes estar: está cansada." },
        { en: "We are from Mexico.", target: "Somos de México.", note: "Origin uses ser: somos de México." },
        { en: "The coffee is hot.", target: "El café está caliente.", note: "A current condition takes estar: está caliente." },
        { en: "He is a teacher.", target: "Él es profesor.", note: "Profession is identity, so ser: él es profesor." },
      ],
    },
    {
      id: "present-verbs",
      title: "Everyday verbs",
      level: "A1",
      summary: "Talk about what you do, want, and read in the present.",
      phrases: [
        { en: "I speak Spanish.", target: "Yo hablo español.", note: "Regular -ar verbs take -o for yo: hablo." },
        { en: "You study every day.", target: "Tú estudias todos los días.", note: "The tú form of -ar verbs ends in -as: estudias." },
        { en: "We live in Madrid.", target: "Nosotros vivimos en Madrid.", note: "-ir verbs take -imos for nosotros: vivimos." },
        { en: "They work here.", target: "Ellos trabajan aquí.", note: "Ellos takes -an for -ar verbs: trabajan." },
        { en: "She reads a book.", target: "Ella lee un libro.", note: "Leer is irregular in the yo form (leo) but ella lee is regular." },
        { en: "I want water.", target: "Quiero agua.", note: "Querer changes e to ie: quiero, not quero." },
      ],
    },
    {
      id: "numbers",
      title: "Numbers and prices",
      level: "A1",
      summary: "Count, ask a price, and talk about age.",
      phrases: [
        { en: "I have three books.", target: "Tengo tres libros.", note: "Tengo is the yo form of tener, used for possession." },
        { en: "There are twelve chairs.", target: "Hay doce sillas.", note: "Hay means both 'there is' and 'there are'." },
        { en: "Twenty people live here.", target: "Veinte personas viven aquí.", note: "Veinte is twenty; it does not change with gender." },
        { en: "My brother is fifteen.", target: "Mi hermano tiene quince años.", note: "Age uses tener, literally 'has fifteen years'." },
        { en: "It costs eight euros.", target: "Cuesta ocho euros.", note: "Cuesta is the singular form of costar." },
        { en: "We need four tickets.", target: "Necesitamos cuatro boletos.", note: "Necesitamos is the nosotros form of necesitar." },
      ],
    },
  ],
};

const japanese: LanguagePack = {
  id: "ja",
  name: "Japanese",
  nativeName: "日本語",
  code: "JA",
  tagline: "Start with sounds and politeness, not kanji overload.",
  speechLocale: "ja-JP",
  romanized: true,
  skills: [
    {
      id: "greetings",
      title: "Polite hellos",
      level: "A1",
      summary: "The greetings you will use every single day.",
      phrases: [
        { en: "Hello.", target: "こんにちは", romanization: "konnichiwa", note: "こんにちは is written with は as the particle, but pronounced wa." },
        { en: "Good morning.", target: "おはようございます", romanization: "ohayou gozaimasu", note: "The ございます ending makes it polite; おはよう alone is casual." },
        { en: "My name is Ana.", target: "私の名前はアナです", romanization: "watashi no namae wa ana desu", note: "の links 'my' to 'name'; は marks the topic and is read wa." },
        { en: "Nice to meet you.", target: "はじめまして", romanization: "hajimemashite", note: "Used the first time you meet someone. Reply with よろしくお願いします." },
        { en: "Thank you.", target: "ありがとうございます", romanization: "arigatou gozaimasu", note: "Drop ございます only with friends; it is casual." },
        { en: "See you later.", target: "またあとで", romanization: "mata ato de", note: "また means again, あとで means later." },
      ],
    },
    {
      id: "hiragana",
      title: "Hiragana sounds",
      level: "A1",
      summary: "Read your first characters and short words.",
      phrases: [
        { en: "The sound a.", target: "あ", romanization: "a", note: "あ is the first hiragana vowel. It is not the letter A in an alphabet; it is a syllable." },
        { en: "The sound ka.", target: "か", romanization: "ka", note: "か combines k with the vowel a." },
        { en: "Cat.", target: "ねこ", romanization: "neko", note: "ね (ne) + こ (ko). Japanese has no spaces between words here." },
        { en: "Dog.", target: "いぬ", romanization: "inu", note: "い (i) + ぬ (nu)." },
        { en: "Water.", target: "みず", romanization: "mizu", note: "ず is written zu, from the s-row with a voicing mark." },
        { en: "School.", target: "がっこう", romanization: "gakkou", note: "The small っ doubles the next consonant: gak-kou." },
      ],
    },
    {
      id: "particles",
      title: "は, が, and を",
      level: "A1",
      summary: "The three particles that unlock basic sentences.",
      phrases: [
        { en: "I am a student.", target: "私は学生です", romanization: "watashi wa gakusei desu", note: "は marks the topic: as for me, I am a student." },
        { en: "The cat is here.", target: "猫がいます", romanization: "neko ga imasu", note: "が marks the subject that exists; います is for living things." },
        { en: "I like Japanese.", target: "日本語が好きです", romanization: "nihongo ga suki desu", note: "With 好き, the thing you like takes が." },
        { en: "This is a book.", target: "これは本です", romanization: "kore wa hon desu", note: "これ means 'this'; は introduces what you say about it." },
        { en: "Where is the station?", target: "駅はどこですか", romanization: "eki wa doko desu ka", note: "か at the end turns the sentence into a question." },
        { en: "I eat sushi.", target: "寿司を食べます", romanization: "sushi o tabemasu", note: "を marks the direct object; it is pronounced o." },
      ],
    },
    {
      id: "numbers",
      title: "Numbers in use",
      level: "A1",
      summary: "Read kanji numbers and use them in a sentence.",
      phrases: [
        { en: "One.", target: "一", romanization: "ichi", note: "一 is one. The reading ichi is used when counting on its own." },
        { en: "Three.", target: "三", romanization: "san", note: "三 is three, read san." },
        { en: "Ten.", target: "十", romanization: "juu", note: "十 is ten; eleven is 十一 (juu ichi)." },
        { en: "Twenty.", target: "二十", romanization: "nijuu", note: "二十 is two-ten, read nijuu." },
        { en: "It is five hundred yen.", target: "五百円です", romanization: "gohyakuen desu", note: "百 is hundred; 五百 is gohyaku, not gohyaku-hyaku." },
        { en: "There are two cats.", target: "猫が二匹います", romanization: "neko ga nihiki imasu", note: "匹 is the counter for small animals: nihiki." },
      ],
    },
  ],
};

const french: LanguagePack = {
  id: "fr",
  name: "French",
  nativeName: "Français",
  code: "FR",
  tagline: "Sound patterns, politeness, and the verbs you actually need.",
  speechLocale: "fr-FR",
  romanized: false,
  skills: [
    {
      id: "greetings",
      title: "First hellos",
      level: "A1",
      summary: "Meet someone, introduce yourself, and say goodbye.",
      phrases: [
        { en: "Hello, how are you?", target: "Bonjour, comment allez-vous ?", note: "Allez-vous is the polite vous form; use tu with friends." },
        { en: "Good evening.", target: "Bonsoir.", note: "Bonsoir replaces bonjour after roughly six in the evening." },
        { en: "My name is Ana.", target: "Je m'appelle Ana.", note: "Literally 'I call myself Ana'. The reflexive verb is s'appeler." },
        { en: "Nice to meet you.", target: "Enchanté.", note: "Add an e (enchantée) when the speaker is feminine; it sounds the same." },
        { en: "Thank you very much.", target: "Merci beaucoup.", note: "Beaucoup means 'a lot'; merci alone is also polite." },
        { en: "See you tomorrow.", target: "À demain.", note: "À plus tard means 'see you later' more generally." },
      ],
    },
    {
      id: "etre-avoir",
      title: "Être and avoir",
      level: "A1",
      summary: "The two verbs every French sentence leans on.",
      phrases: [
        { en: "I am French.", target: "Je suis français.", note: "Français becomes française for a feminine speaker." },
        { en: "She is tired.", target: "Elle est fatiguée.", note: "Être is used for states: elle est fatiguée." },
        { en: "We have a dog.", target: "Nous avons un chien.", note: "Avoir is irregular: nous avons." },
        { en: "They are at home.", target: "Ils sont à la maison.", note: "The preposition à contracts with la: à la maison." },
        { en: "I am twenty years old.", target: "J'ai vingt ans.", note: "Age uses avoir: literally 'I have twenty years'." },
        { en: "He has blue eyes.", target: "Il a les yeux bleus.", note: "French uses the definite article for body parts: les yeux." },
      ],
    },
    {
      id: "present-verbs",
      title: "Everyday verbs",
      level: "A1",
      summary: "Regular -er verbs and a few useful irregulars.",
      phrases: [
        { en: "I speak French.", target: "Je parle français.", note: "Parler is regular: je parle, tu parles, il parle." },
        { en: "You study every day.", target: "Tu étudies tous les jours.", note: "Étudier keeps the accent in the tu form: étudies." },
        { en: "We live in Paris.", target: "Nous habitons à Paris.", note: "Habiter means to live in a place; vivre is broader." },
        { en: "They work here.", target: "Ils travaillent ici.", note: "The -ent ending of ils travaillent is silent." },
        { en: "She reads a book.", target: "Elle lit un livre.", note: "Lire is irregular: elle lit." },
        { en: "I want water.", target: "Je veux de l'eau.", note: "After vouloir, use de: de l'eau, not l'eau directly." },
      ],
    },
    {
      id: "articles",
      title: "Articles and gender",
      level: "A1",
      summary: "Le, la, les, un, une, des — and why gender matters.",
      phrases: [
        { en: "The boy.", target: "Le garçon", note: "Garçon is masculine, so le." },
        { en: "The girl.", target: "La fille", note: "Fille is feminine, so la." },
        { en: "The books.", target: "Les livres", note: "Les is the plural article for both genders." },
        { en: "A house.", target: "Une maison", note: "Maison is feminine, so une." },
        { en: "The water.", target: "L'eau", note: "Eau begins with a vowel, so le contracts to l'." },
        { en: "Some apples.", target: "Des pommes", note: "Des is the plural indefinite article: some." },
      ],
    },
  ],
};

const german: LanguagePack = {
  id: "de",
  name: "German",
  nativeName: "Deutsch",
  code: "DE",
  tagline: "Clear rules, compound words, and a surprisingly regular core.",
  speechLocale: "de-DE",
  romanized: false,
  skills: [
    {
      id: "greetings",
      title: "First hellos",
      level: "A1",
      summary: "Greet people formally and informally.",
      phrases: [
        { en: "Hello, how are you?", target: "Hallo, wie geht es dir?", note: "Dir is informal; use Ihnen in a formal situation." },
        { en: "Good morning.", target: "Guten Morgen.", note: "Morgen is masculine, so the adjective ends in -en in the accusative." },
        { en: "My name is Ana.", target: "Ich heiße Ana.", note: "Heißen means 'to be called'. Literally 'I am called Ana'." },
        { en: "Nice to meet you.", target: "Freut mich.", note: "Short for Es freut mich, 'it pleases me'." },
        { en: "Thank you very much.", target: "Vielen Dank.", note: "Vielen Dank is slightly more formal than Danke schön." },
        { en: "See you tomorrow.", target: "Bis morgen.", note: "Bis means 'until'; use bis später for 'see you later'." },
      ],
    },
    {
      id: "sein-haben",
      title: "Sein and haben",
      level: "A1",
      summary: "The two anchor verbs, including their irregular forms.",
      phrases: [
        { en: "I am German.", target: "Ich bin Deutscher.", note: "Deutscher is the masculine noun form; use deutsch as an adjective." },
        { en: "She is tired.", target: "Sie ist müde.", note: "Sein is irregular: ich bin, du bist, sie ist." },
        { en: "We have a dog.", target: "Wir haben einen Hund.", note: "Hund is masculine, so einen in the accusative." },
        { en: "They are at home.", target: "Sie sind zu Hause.", note: "Zu Hause means at home; nach Hause means going home." },
        { en: "I am twenty years old.", target: "Ich bin zwanzig Jahre alt.", note: "German uses sein for age, not haben." },
        { en: "He has blue eyes.", target: "Er hat blaue Augen.", note: "Augen is plural; the adjective takes -e." },
      ],
    },
    {
      id: "present-verbs",
      title: "Everyday verbs",
      level: "A1",
      summary: "Regular present-tense endings and two common irregulars.",
      phrases: [
        { en: "I speak German.", target: "Ich spreche Deutsch.", note: "Regular -en verbs: ich spreche, du sprichst (irregular)." },
        { en: "You study every day.", target: "Du lernst jeden Tag.", note: "Lernen is regular: du lernst." },
        { en: "We live in Berlin.", target: "Wir wohnen in Berlin.", note: "Wohnen is regular: wir wohnen." },
        { en: "They work here.", target: "Sie arbeiten hier.", note: "Arbeiten adds an e before -n: sie arbeiten." },
        { en: "She reads a book.", target: "Sie liest ein Buch.", note: "Lesen changes e to ie: sie liest." },
        { en: "I want water.", target: "Ich möchte Wasser.", note: "Möchte is the polite form of wollen: I would like." },
      ],
    },
    {
      id: "articles",
      title: "Articles and cases",
      level: "A1",
      summary: "Der, die, das — and the accusative that changes one of them.",
      phrases: [
        { en: "The man.", target: "Der Mann", note: "Mann is masculine, so der in the nominative." },
        { en: "The woman.", target: "Die Frau", note: "Frau is feminine, so die." },
        { en: "The child.", target: "Das Kind", note: "Kind is neuter, so das." },
        { en: "The books.", target: "Die Bücher", note: "Plural always uses die in the nominative." },
        { en: "A house.", target: "Ein Haus", note: "Haus is neuter; ein is the same for masculine and neuter." },
        { en: "I see the dog.", target: "Ich sehe den Hund", note: "In the accusative, der becomes den: den Hund." },
      ],
    },
  ],
};

export const languagePacks: Record<LanguageId, LanguagePack> = { es: spanish, ja: japanese, fr: french, de: german };
export const languageList: LanguagePack[] = [spanish, japanese, french, german];

export function isLanguageId(value: string): value is LanguageId {
  return value === "es" || value === "ja" || value === "fr" || value === "de";
}

export function getPack(lang: string): LanguagePack | undefined {
  return isLanguageId(lang) ? languagePacks[lang] : undefined;
}

export function getSkill(lang: string, skillId: string): Skill | undefined {
  return getPack(lang)?.skills.find((skill) => skill.id === skillId);
}

export function getRootSkill(lang: string): string | undefined {
  return getPack(lang)?.skills[0]?.id;
}

/** Total authored phrases, used only for the honest "corpus size" line in the footer. */
export const corpusSize = languageList.reduce(
  (total, language) => total + language.skills.reduce((sum, skill) => sum + skill.phrases.length, 0),
  0,
);
