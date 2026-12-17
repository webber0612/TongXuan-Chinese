import type { DisplayLanguageCode } from "../../lib/displayLanguages";

/**
 * Interface text for first-run setup. Every display language must provide every key:
 * TypeScript fails the build when a language or a key is missing.
 */
export interface SetupCopy {
  stepOf: string;
  next: string;
  back: string;
  languageTitle: string;
  languageSub: string;
  languageDone: string;
  childTitle: string;
  childSub: string;
  nameLabel: string;
  namePlaceholder: string;
  nameRequired: string;
  ageLabel: string;
  ageOptional: string;
  agePlus: string;
  avatarLabel: string;
  avatarOption: string;
  handLabel: string;
  handRight: string;
  handLeft: string;
  scriptTitle: string;
  scriptSub: string;
  recommended: string;
  dualTitle: string;
  dualDesc: string;
  zhuyinTitle: string;
  zhuyinDesc: string;
  pinyinTitle: string;
  pinyinDesc: string;
  finish: string;
}

export const SETUP_COPY: Record<DisplayLanguageCode, SetupCopy> = {
  en: {
    stepOf: "Step {step} of {total}",
    next: "Next",
    back: "Back",
    languageTitle: "Which language should the app use?",
    languageSub: "Buttons and instructions will use this language. Lessons stay in Chinese. You can change it later in the menu.",
    languageDone: "Done",
    childTitle: "Who is learning?",
    childSub: "A parent can fill this in together with the child.",
    nameLabel: "Child's name",
    namePlaceholder: "For example, Leo",
    nameRequired: "Type a name to continue.",
    ageLabel: "Age",
    ageOptional: "optional",
    agePlus: "13+",
    avatarLabel: "Pick a buddy",
    avatarOption: "Buddy",
    handLabel: "Writing hand",
    handRight: "Right hand",
    handLeft: "Left hand",
    scriptTitle: "How should the Chinese look?",
    scriptSub: "This only changes how lesson text is written. You can change it later.",
    recommended: "Recommended",
    dualTitle: "Both: Traditional + Zhuyin, Simplified + Pinyin",
    dualDesc: "Shows both forms side by side. Good if you are not sure.",
    zhuyinTitle: "Traditional characters + Zhuyin (ㄅㄆㄇ)",
    zhuyinDesc: "Used in Taiwan.",
    pinyinTitle: "Simplified characters + Pinyin (pīnyīn)",
    pinyinDesc: "Used in mainland China and Singapore.",
    finish: "Let's start!",
  },
  "zh-Hant": {
    stepOf: "第 {step} 步，共 {total} 步",
    next: "下一步",
    back: "上一步",
    languageTitle: "App 要用哪種語言？",
    languageSub: "按鈕和說明會用這個語言顯示，課文仍然是中文。之後可以在選單裡更改。",
    languageDone: "完成",
    childTitle: "誰要學中文？",
    childSub: "家長可以陪孩子一起填。",
    nameLabel: "孩子的名字",
    namePlaceholder: "例如：安安",
    nameRequired: "請輸入名字才能繼續。",
    ageLabel: "年齡",
    ageOptional: "可不填",
    agePlus: "13 歲以上",
    avatarLabel: "挑一個學習夥伴",
    avatarOption: "夥伴",
    handLabel: "寫字的手",
    handRight: "右手",
    handLeft: "左手",
    scriptTitle: "中文要怎麼顯示？",
    scriptSub: "只會改變課文的字體與標音，之後可以再改。",
    recommended: "推薦",
    dualTitle: "雙軌：繁體＋注音、簡體＋拼音",
    dualDesc: "兩種寫法並排顯示，不確定時選這個。",
    zhuyinTitle: "繁體字＋注音（ㄅㄆㄇ）",
    zhuyinDesc: "臺灣使用的寫法。",
    pinyinTitle: "簡體字＋拼音（pīnyīn）",
    pinyinDesc: "中國大陸與新加坡使用的寫法。",
    finish: "開始學習！",
  },
  "zh-Hans": {
    stepOf: "第 {step} 步，共 {total} 步",
    next: "下一步",
    back: "上一步",
    languageTitle: "App 要用哪种语言？",
    languageSub: "按钮和说明会用这个语言显示，课文仍然是中文。之后可以在菜单里更改。",
    languageDone: "完成",
    childTitle: "谁要学中文？",
    childSub: "家长可以陪孩子一起填。",
    nameLabel: "孩子的名字",
    namePlaceholder: "例如：安安",
    nameRequired: "请输入名字才能继续。",
    ageLabel: "年龄",
    ageOptional: "可不填",
    agePlus: "13 岁以上",
    avatarLabel: "挑一个学习伙伴",
    avatarOption: "伙伴",
    handLabel: "写字的手",
    handRight: "右手",
    handLeft: "左手",
    scriptTitle: "中文要怎么显示？",
    scriptSub: "只会改变课文的字体与标音，之后可以再改。",
    recommended: "推荐",
    dualTitle: "双轨：繁体＋注音、简体＋拼音",
    dualDesc: "两种写法并排显示，不确定时选这个。",
    zhuyinTitle: "繁体字＋注音（ㄅㄆㄇ）",
    zhuyinDesc: "台湾使用的写法。",
    pinyinTitle: "简体字＋拼音（pīnyīn）",
    pinyinDesc: "中国大陆与新加坡使用的写法。",
    finish: "开始学习！",
  },
  es: {
    stepOf: "Paso {step} de {total}",
    next: "Siguiente",
    back: "Atrás",
    languageTitle: "¿En qué idioma quieres usar la app?",
    languageSub: "Los botones y las instrucciones usarán este idioma. Las lecciones siguen en chino. Puedes cambiarlo luego en el menú.",
    languageDone: "Listo",
    childTitle: "¿Quién va a aprender?",
    childSub: "Un padre o una madre puede completarlo junto con el niño.",
    nameLabel: "Nombre del niño o la niña",
    namePlaceholder: "Por ejemplo, Lucía",
    nameRequired: "Escribe un nombre para continuar.",
    ageLabel: "Edad",
    ageOptional: "opcional",
    agePlus: "13+",
    avatarLabel: "Elige un compañero",
    avatarOption: "Compañero",
    handLabel: "Mano para escribir",
    handRight: "Derecha",
    handLeft: "Izquierda",
    scriptTitle: "¿Cómo se debe ver el chino?",
    scriptSub: "Solo cambia cómo se escribe el texto de las lecciones. Puedes cambiarlo luego.",
    recommended: "Recomendado",
    dualTitle: "Ambos: tradicional + zhuyin, simplificado + pinyin",
    dualDesc: "Muestra las dos formas juntas. Buena opción si no estás seguro.",
    zhuyinTitle: "Caracteres tradicionales + zhuyin (ㄅㄆㄇ)",
    zhuyinDesc: "Se usa en Taiwán.",
    pinyinTitle: "Caracteres simplificados + pinyin (pīnyīn)",
    pinyinDesc: "Se usa en China continental y Singapur.",
    finish: "¡Empecemos!",
  },
  ja: {
    stepOf: "ステップ {step} / {total}",
    next: "次へ",
    back: "戻る",
    languageTitle: "アプリの表示言語を選んでください",
    languageSub: "ボタンや説明がこの言語で表示されます。レッスンは中国語のままです。あとでメニューから変更できます。",
    languageDone: "完了",
    childTitle: "だれが学びますか？",
    childSub: "保護者の方がお子さまと一緒に入力できます。",
    nameLabel: "お子さまの名前",
    namePlaceholder: "例：はると",
    nameRequired: "名前を入力すると次へ進めます。",
    ageLabel: "年齢",
    ageOptional: "任意",
    agePlus: "13歳以上",
    avatarLabel: "なかまを選ぼう",
    avatarOption: "なかま",
    handLabel: "字を書く手",
    handRight: "右手",
    handLeft: "左手",
    scriptTitle: "中国語の表示方法",
    scriptSub: "レッスンの文字と発音記号の表示だけが変わります。あとで変更できます。",
    recommended: "おすすめ",
    dualTitle: "両方：繁体字＋注音、簡体字＋ピンイン",
    dualDesc: "両方を並べて表示します。迷ったらこちら。",
    zhuyinTitle: "繁体字＋注音（ㄅㄆㄇ）",
    zhuyinDesc: "台湾で使われています。",
    pinyinTitle: "簡体字＋ピンイン（pīnyīn）",
    pinyinDesc: "中国大陸とシンガポールで使われています。",
    finish: "はじめよう！",
  },
  ko: {
    stepOf: "{total}단계 중 {step}단계",
    next: "다음",
    back: "이전",
    languageTitle: "앱을 어떤 언어로 볼까요?",
    languageSub: "버튼과 안내가 이 언어로 표시됩니다. 수업 내용은 중국어 그대로입니다. 나중에 메뉴에서 바꿀 수 있어요.",
    languageDone: "완료",
    childTitle: "누가 배우나요?",
    childSub: "부모님이 아이와 함께 입력할 수 있어요.",
    nameLabel: "아이 이름",
    namePlaceholder: "예: 민준",
    nameRequired: "이름을 입력하면 다음으로 넘어갈 수 있어요.",
    ageLabel: "나이",
    ageOptional: "선택",
    agePlus: "13세 이상",
    avatarLabel: "친구를 골라요",
    avatarOption: "친구",
    handLabel: "글씨 쓰는 손",
    handRight: "오른손",
    handLeft: "왼손",
    scriptTitle: "중국어를 어떻게 보여 줄까요?",
    scriptSub: "수업 글자와 발음 표기 방식만 바뀝니다. 나중에 바꿀 수 있어요.",
    recommended: "추천",
    dualTitle: "둘 다: 번체자＋주음, 간체자＋병음",
    dualDesc: "두 가지를 나란히 보여 줍니다. 잘 모르겠으면 이것을 고르세요.",
    zhuyinTitle: "번체자＋주음(ㄅㄆㄇ)",
    zhuyinDesc: "대만에서 쓰는 방식입니다.",
    pinyinTitle: "간체자＋병음(pīnyīn)",
    pinyinDesc: "중국 본토와 싱가포르에서 쓰는 방식입니다.",
    finish: "시작해요!",
  },
};

export function fillCopy(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, String(value)), template);
}
