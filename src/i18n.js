// Internationalization (i18n).
//
// English is the default. Bengali is complete. The other popular languages
// below cover the core interface (navigation, buttons, labels, send /
// receive / foundation screens); longer explanatory paragraphs fall back
// to English until a native-speaker translation is contributed — see the
// coverage table in README.md. Contributions welcome (CONTRIBUTING.md).
//
// Seed phrases always stay in English: BIP39 wordlists are language-
// specific and the English list is the universal standard every wallet
// understands. Translating seed words would break recovery elsewhere.

export const LANGUAGE_STORAGE_KEY = "os-noncustodial-wallet:language:v1";
export const DEFAULT_LANGUAGE = "en";

export const LANGUAGES = [
  { code: "en", name: "English", dir: "ltr" },
  { code: "bn", name: "বাংলা (Bengali)", dir: "ltr" },
  { code: "ar", name: "العربية (Arabic)", dir: "rtl" },
  { code: "hi", name: "हिन्दी (Hindi)", dir: "ltr" },
  { code: "zh", name: "中文 (Chinese)", dir: "ltr" },
  { code: "ja", name: "日本語 (Japanese)", dir: "ltr" },
  { code: "fa", name: "فارسی (Persian)", dir: "rtl" },
  { code: "id", name: "Bahasa Indonesia", dir: "ltr" },
  { code: "es", name: "Español (Spanish)", dir: "ltr" },
  { code: "fr", name: "Français (French)", dir: "ltr" },
  { code: "pt", name: "Português (Portuguese)", dir: "ltr" },
  { code: "ru", name: "Русский (Russian)", dir: "ltr" },
  { code: "ur", name: "اردو (Urdu)", dir: "rtl" },
  { code: "tr", name: "Türkçe (Turkish)", dir: "ltr" },
  { code: "ko", name: "한국어 (Korean)", dir: "ltr" },
  { code: "de", name: "Deutsch (German)", dir: "ltr" },
  { code: "vi", name: "Tiếng Việt (Vietnamese)", dir: "ltr" },
];

export function isRtlLanguage(code) {
  return LANGUAGES.find((l) => l.code === code)?.dir === "rtl";
}

export function loadLanguage(storage = globalThis.localStorage) {
  try {
    const code = storage?.getItem(LANGUAGE_STORAGE_KEY);
    return LANGUAGES.some((l) => l.code === code) ? code : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function saveLanguage(code, storage = globalThis.localStorage) {
  if (!LANGUAGES.some((l) => l.code === code)) return DEFAULT_LANGUAGE;
  try { storage?.setItem(LANGUAGE_STORAGE_KEY, code); } catch { /* ignore */ }
  return code;
}

/** Translate `key` for `lang`, falling back to English, then to the key. */
export function t(lang, key, vars = {}) {
  const text = TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) =>
    vars[name] === undefined ? `{${name}}` : String(vars[name]));
}

export const TRANSLATIONS = {
  en: {
    tagline: "your keys, your coins",
    unauditedTitle: "Unaudited software — testnet first.",
    unauditedBody: "This wallet has not been security-audited. Learn on testnets and do not store large funds here. Your seed phrase never leaves this device; anyone who gets your seed phrase or password controls your funds completely.",
    language: "Language",
    welcomeBack: "Welcome back",
    welcomeTitle: "Your multichain wallet, from one seed phrase",
    welcomeBody: "One BIP39 seed phrase controls your EVM (Ethereum, Polygon, BNB Chain, Arbitrum, Base), Bitcoin and Solana accounts. No account, no server, no tracking — everything is signed locally in your browser.",
    privacyBody: "Privacy: every time you open Receive, a fresh address appears automatically, so payments are harder to trace back to you.",
    password: "Password",
    passwordPlaceholder: "Your wallet password",
    unlock: "Unlock wallet",
    create: "Create new wallet",
    import: "Import existing seed phrase",
    footer: "Open source (MIT) · Non-custodial · Testnets are the default on every chain",
    writeSeed: "Write down your seed phrase",
    seedBody: "These 24 words are the only backup of your wallet on every chain. Write them on paper, in order, and keep them offline. Never share them with anyone — no support team will ever ask. If you lose them, nobody can recover your funds. Seed words are always in English (the universal BIP39 standard), whatever interface language you choose.",
    writtenCheck: "I have written down my seed phrase and stored it somewhere safe.",
    setPassword: "Set a password (at least 8 characters)",
    repeatPassword: "Repeat password",
    saveWallet: "Save encrypted wallet",
    back: "Back",
    importTitle: "Import wallet",
    importBody: "Enter your existing 12 or 24-word BIP39 seed phrase. It is encrypted with your password and stored only on this device.",
    seedPhrase: "Seed phrase",
    importSave: "Import & save encrypted wallet",
    receive: "Receive", send: "Send", addresses: "Addresses", foundation: "Foundation",
    network: "Network", testnet: "testnet",
    mainnetWarn: "Mainnet selected — real funds. Transactions on {network} move real money and cannot be undone.",
    receiveNote: "This address is only for this receive. Next time you open Receive, a different fresh address will appear automatically.",
    copyAddress: "Copy address", copied: "Copied ✓", explorer: "Explorer ↗",
    loadingBalances: "Loading balances…", refresh: "Refresh balance",
    yourAddresses: "Your addresses", balance: "Balance",
    previous: "previous", receiving: "receiving", total: "total",
    autoLock: "This wallet locks automatically whenever you leave it. Enter your password to come back in.",
    privacyFooter: "Privacy note: a fresh address per receive makes tracing harder, but it does not prevent hacking and does not guarantee anonymity. Amounts, timing and later combining funds can still link addresses. Protection from hacking comes from keeping your seed phrase and password secret.",
    sendTitle: "Send {symbol}", fromAddress: "Send from address",
    freshNote: "Fresh addresses start empty: sending from one needs gas funded to that exact address first. The primary address (#0) is the default.",
    btcSendNote: "Bitcoin send can spend from any of your rotated addresses. Spending several addresses in one transaction links them on-chain — the confirmation screen will tell you if that is about to happen.",
    recipient: "Recipient address", amount: "Amount ({symbol})",
    review: "Review send", checking: "Checking balance and network fee…",
    confirmTitle: "Confirm send",
    confirmMainnet: "Mainnet — real funds. This cannot be undone.",
    networkFee: "Network fee",
    signingNote: "Signing happens locally on this device. Your seed phrase is never sent anywhere.",
    signSend: "Sign & send", cancel: "Cancel", sending: "Sending…", sent: "Sent. Transaction:",
    foundationTitle: "Foundation security reserve",
    reserveBody: "The proposed foundation keeps a security reserve that is almost never spent. It exists only to respond to brand-new security threats — quantum-computer hacking, AI-driven attacks — by funding stronger protective technology, independent audits, and education (including in Bengali).",
    donateInvite: "If this wallet helps you and you would like to support that work, you are warmly welcome to donate — only if you wish, any amount, whenever you like. Donating is never required: every feature of this wallet is free for everyone, donor or not, and there is no pressure and no reminder nagging.",
    zeroFee: "This wallet charges no fee at all. You only pay each network's own fee to its miners/validators.",
    donate: "Donate to the foundation",
    donateNotOpen: "Donations are not open yet: the foundation's public multisig addresses have not been set up, so there is nowhere official to donate to. Please do not send funds to any address claiming to be this project.",
    donateThanks: "Thank you for considering a donation. Enter any amount you wish, then review and sign — it is entirely your choice.",
  },
  bn: {
    tagline: "আপনার চাবি, আপনার কয়েন",
    unauditedTitle: "অডিট হয়নি — প্রথমে testnet-এ শিখুন।",
    unauditedBody: "এই ওয়ালেটের সিকিউরিটি অডিট এখনো হয়নি। Testnet-এ শিখুন, বড় টাকা এখানে রাখবেন না। আপনার seed phrase এই ডিভাইসের বাইরে কখনো যায় না; seed phrase বা পাসওয়ার্ড কেউ পেলে আপনার সব টাকার নিয়ন্ত্রণ তার হাতে চলে যাবে।",
    language: "ভাষা",
    welcomeBack: "আবার স্বাগতম",
    welcomeTitle: "এক seed phrase-এই আপনার মাল্টিচেইন ওয়ালেট",
    welcomeBody: "একটি BIP39 seed phrase দিয়েই আপনার EVM (Ethereum, Polygon, BNB Chain, Arbitrum, Base), Bitcoin ও Solana অ্যাকাউন্ট চলবে। কোনো অ্যাকাউন্ট নেই, সার্ভার নেই, ট্র্যাকিং নেই — সব সই হয় আপনার ব্রাউজারেই।",
    privacyBody: "প্রাইভেসি: Receive খুললেই অটোমেটিক নতুন অ্যাড্রেস আসে, তাই পেমেন্ট ট্রেস করা কঠিন হয়।",
    password: "পাসওয়ার্ড",
    passwordPlaceholder: "আপনার ওয়ালেটের পাসওয়ার্ড",
    unlock: "ওয়ালেট আনলক করুন",
    create: "নতুন ওয়ালেট বানান",
    import: "পুরনো seed phrase ঢোকান",
    footer: "ওপেন সোর্স (MIT) · Non-custodial · সব চেইনে testnet-ই ডিফল্ট",
    writeSeed: "Seed phrase লিখে রাখুন",
    seedBody: "এই ২৪টি শব্দই সব চেইনে আপনার ওয়ালেটের একমাত্র ব্যাকআপ। কাগজে পরপর লিখে অফলাইনে রাখুন। কাউকে কখনো দেবেন না — কোনো সাপোর্ট টিম কখনো চাইবে না। হারালে কেউ টাকা ফিরিয়ে দিতে পারবে না। ইন্টারফেসের ভাষা যাই হোক, seed-এর শব্দ সবসময় ইংরেজিতে থাকে (সবার জন্য একই BIP39 স্ট্যান্ডার্ড)।",
    writtenCheck: "আমি seed phrase লিখে নিরাপদ জায়গায় রেখেছি।",
    setPassword: "পাসওয়ার্ড দিন (কমপক্ষে ৮ অক্ষর)",
    repeatPassword: "পাসওয়ার্ড আবার দিন",
    saveWallet: "এনক্রিপ্ট করে ওয়ালেট সেভ করুন",
    back: "পেছনে",
    importTitle: "ওয়ালেট ইম্পোর্ট করুন",
    importBody: "আপনার পুরনো ১২ বা ২৪ শব্দের BIP39 seed phrase দিন। এটি পাসওয়ার্ড দিয়ে এনক্রিপ্ট হয়ে শুধু এই ডিভাইসেই থাকবে।",
    seedPhrase: "Seed phrase",
    importSave: "ইম্পোর্ট করে এনক্রিপ্ট সেভ করুন",
    receive: "রিসিভ", send: "সেন্ড", addresses: "অ্যাড্রেসসমূহ", foundation: "ফাউন্ডেশন",
    network: "নেটওয়ার্ক", testnet: "testnet",
    mainnetWarn: "Mainnet বাছা হয়েছে — আসল টাকা। {network}-এ ট্রানজ্যাকশন মানে আসল টাকা নড়বে, ফেরত আনা যাবে না।",
    receiveNote: "এই অ্যাড্রেসটা শুধু এই রিসিভের জন্য। পরের বার Receive খুললে অটোমেটিক আরেকটা নতুন অ্যাড্রেস আসবে।",
    copyAddress: "অ্যাড্রেস কপি করুন", copied: "কপি হয়েছে ✓", explorer: "Explorer ↗",
    loadingBalances: "ব্যালান্স লোড হচ্ছে…", refresh: "ব্যালান্স রিফ্রেশ করুন",
    yourAddresses: "আপনার অ্যাড্রেসসমূহ", balance: "ব্যালান্স",
    previous: "আগের", receiving: "রিসিভ হচ্ছে", total: "মোট",
    autoLock: "ওয়ালেট থেকে বের হলেই এটি অটোমেটিক লক হয়ে যায়। ফিরতে পাসওয়ার্ড দিন।",
    privacyFooter: "প্রাইভেসি নোট: প্রতি রিসিভে নতুন অ্যাড্রেস ট্রেস করা কঠিন করে, কিন্তু হ্যাকিং আটকায় না, পুরো অজ্ঞাতও করে না। টাকার পরিমাণ, সময় আর পরে টাকা এক করলে অ্যাড্রেসের যোগসূত্র বের হতে পারে। হ্যাকিং থেকে রক্ষা পেতে seed phrase ও পাসওয়ার্ড গোপন রাখুন।",
    sendTitle: "{symbol} পাঠান", fromAddress: "যে অ্যাড্রেস থেকে পাঠাবেন",
    freshNote: "নতুন অ্যাড্রেস খালি থাকে: সেখান থেকে পাঠাতে আগে ওই অ্যাড্রেসেই গ্যাস পাঠাতে হয়। মূল অ্যাড্রেস (#0)-ই ডিফল্ট।",
    btcSendNote: "Bitcoin যেকোনো রোটেটেড অ্যাড্রেস থেকে খরচ হতে পারে। এক ট্রানজ্যাকশনে অনেক অ্যাড্রেস খরচ হলে সেগুলো অন-চেইনে যুক্ত হয়ে যায় — কনফার্মেশন স্ক্রিনে তা জানানো হবে।",
    recipient: "প্রাপকের অ্যাড্রেস", amount: "পরিমাণ ({symbol})",
    review: "সেন্ড যাচাই করুন", checking: "ব্যালান্স ও নেটওয়ার্ক ফি যাচাই হচ্ছে…",
    confirmTitle: "সেন্ড কনফার্ম করুন",
    confirmMainnet: "Mainnet — আসল টাকা। ফেরত আনা যাবে না।",
    networkFee: "নেটওয়ার্ক ফি",
    signingNote: "সই হয় এই ডিভাইসেই। আপনার seed phrase কোথাও পাঠানো হয় না।",
    signSend: "সই করে পাঠান", cancel: "বাতিল", sending: "পাঠানো হচ্ছে…", sent: "পাঠানো হয়েছে। ট্রানজ্যাকশন:",
    foundationTitle: "ফাউন্ডেশন সিকিউরিটি রিজার্ভ",
    reserveBody: "প্রস্তাবিত ফাউন্ডেশন একটি সিকিউরিটি রিজার্ভ রাখবে, যা প্রায় কখনোই খরচ হবে না। এটি শুধু একদম নতুন সিকিউরিটি হুমকির জন্য — কোয়ান্টাম কম্পিউটারের হ্যাকিং, AI হ্যাকিং আক্রমণ — শক্তিশালী প্রযুক্তি, স্বাধীন অডিট আর শিক্ষার (বাংলাসহ) খরচে।",
    donateInvite: "এই ওয়ালেট আপনার কাজে লাগলে আর আপনি চাইলে, সানন্দে ডোনেশন দিতে পারেন — শুধু নিজের ইচ্ছায়, যেকোনো পরিমাণ, যখন খুশি। ডোনেশন কখনোই বাধ্যতামূলক নয়: ডোনার হোন বা না হোন, ওয়ালেটের সব সুবিধা সবার জন্য ফ্রি, কোনো চাপ নেই, বারবার মনে করিয়ে বিরক্তও করা হবে না।",
    zeroFee: "এই ওয়ালেট কোনো ফি নেয় না। আপনি শুধু প্রতিটি নেটওয়ার্কের নিজের ফি তার মাইনার/ভ্যালিডেটরদের দেন।",
    donate: "ফাউন্ডেশনে ডোনেশন দিন",
    donateNotOpen: "ডোনেশন এখনো চালু হয়নি: ফাউন্ডেশনের পাবলিক multisig অ্যাড্রেস তৈরি হয়নি, তাই অফিসিয়ালি ডোনেশন দেওয়ার জায়গা এখনো নেই। এই প্রজেক্টের নাম করে কেউ অ্যাড্রেস দিলে সেখানে টাকা পাঠাবেন না।",
    donateThanks: "ডোনেশনের কথা ভাবার জন্য ধন্যবাদ। নিজের ইচ্ছামতো পরিমাণ লিখে যাচাই করে সই করুন — পুরোটাই আপনার সিদ্ধান্ত।",
  },
  // Core-interface translations; long paragraphs fall back to English.
  ar: { language: "اللغة", receive: "استلام", send: "إرسال", addresses: "العناوين", foundation: "المؤسسة", network: "الشبكة", password: "كلمة المرور", unlock: "فتح المحفظة", create: "إنشاء محفظة جديدة", import: "استيراد عبارة الاسترداد", back: "رجوع", copyAddress: "نسخ العنوان", copied: "تم النسخ ✓", refresh: "تحديث الرصيد", balance: "الرصيد", autoLock: "تُقفل هذه المحفظة تلقائيًا عند مغادرتها. أدخل كلمة المرور للعودة.", recipient: "عنوان المستلم", amount: "المبلغ ({symbol})", review: "مراجعة الإرسال", confirmTitle: "تأكيد الإرسال", networkFee: "رسوم الشبكة", signSend: "التوقيع والإرسال", cancel: "إلغاء", donate: "تبرع", zeroFee: "هذه المحفظة لا تفرض أي رسوم.", tagline: "مفاتيحك، عملاتك" },
  hi: { language: "भाषा", receive: "प्राप्त करें", send: "भेजें", addresses: "पते", foundation: "फाउंडेशन", network: "नेटवर्क", password: "पासवर्ड", unlock: "वॉलेट खोलें", create: "नया वॉलेट बनाएं", import: "सीड फ्रेज़ आयात करें", back: "वापस", copyAddress: "पता कॉपी करें", copied: "कॉपी हुआ ✓", refresh: "बैलेंस रीफ़्रेश करें", balance: "बैलेंस", autoLock: "वॉलेट छोड़ते ही यह अपने आप लॉक हो जाता है। वापस आने के लिए पासवर्ड डालें।", recipient: "प्राप्तकर्ता का पता", amount: "राशि ({symbol})", review: "भेजना जांचें", confirmTitle: "भेजना पुष्टि करें", networkFee: "नेटवर्क शुल्क", signSend: "साइन करके भेजें", cancel: "रद्द करें", donate: "दान करें", zeroFee: "यह वॉलेट कोई शुल्क नहीं लेता।", tagline: "आपकी कुंजी, आपके सिक्के" },
  zh: { language: "语言", receive: "接收", send: "发送", addresses: "地址", foundation: "基金会", network: "网络", password: "密码", unlock: "解锁钱包", create: "创建新钱包", import: "导入助记词", back: "返回", copyAddress: "复制地址", copied: "已复制 ✓", refresh: "刷新余额", balance: "余额", autoLock: "离开钱包时会自动锁定。输入密码即可返回。", recipient: "收款地址", amount: "金额 ({symbol})", review: "检查发送", confirmTitle: "确认发送", networkFee: "网络费", signSend: "签名并发送", cancel: "取消", donate: "捐赠", zeroFee: "本钱包不收取任何费用。", tagline: "你的密钥，你的币" },
  ja: { language: "言語", receive: "受取", send: "送信", addresses: "アドレス", foundation: "財団", network: "ネットワーク", password: "パスワード", unlock: "ウォレットを開く", create: "新しいウォレットを作成", import: "シードフレーズをインポート", back: "戻る", copyAddress: "アドレスをコピー", copied: "コピーしました ✓", refresh: "残高を更新", balance: "残高", autoLock: "ウォレットを離れると自動的にロックされます。戻るにはパスワードを入力してください。", recipient: "受取アドレス", amount: "金額 ({symbol})", review: "送信を確認", confirmTitle: "送信の確認", networkFee: "ネットワーク手数料", signSend: "署名して送信", cancel: "キャンセル", donate: "寄付する", zeroFee: "このウォレットは手数料を一切取りません。", tagline: "あなたの鍵、あなたのコイン" },
  fa: { language: "زبان", receive: "دریافت", send: "ارسال", addresses: "نشانی‌ها", foundation: "بنیاد", network: "شبکه", password: "رمز عبور", unlock: "باز کردن کیف پول", create: "ساخت کیف پول جدید", import: "وارد کردن عبارت بازیابی", back: "بازگشت", copyAddress: "کپی نشانی", copied: "کپی شد ✓", refresh: "به‌روزرسانی موجودی", balance: "موجودی", autoLock: "با ترک کیف پول، به‌طور خودکار قفل می‌شود. برای بازگشت رمز عبور را وارد کنید.", recipient: "نشانی گیرنده", amount: "مبلغ ({symbol})", review: "بررسی ارسال", confirmTitle: "تأیید ارسال", networkFee: "کارمزد شبکه", signSend: "امضا و ارسال", cancel: "لغو", donate: "اهدا", zeroFee: "این کیف پول هیچ کارمزدی نمی‌گیرد.", tagline: "کلید شما، سکه شما" },
  id: { language: "Bahasa", receive: "Terima", send: "Kirim", addresses: "Alamat", foundation: "Yayasan", network: "Jaringan", password: "Kata sandi", unlock: "Buka dompet", create: "Buat dompet baru", import: "Impor frasa seed", back: "Kembali", copyAddress: "Salin alamat", copied: "Tersalin ✓", refresh: "Muat ulang saldo", balance: "Saldo", autoLock: "Dompet terkunci otomatis saat Anda meninggalkannya. Masukkan kata sandi untuk kembali.", recipient: "Alamat penerima", amount: "Jumlah ({symbol})", review: "Tinjau kiriman", confirmTitle: "Konfirmasi kiriman", networkFee: "Biaya jaringan", signSend: "Tanda tangani & kirim", cancel: "Batal", donate: "Donasi", zeroFee: "Dompet ini tidak memungut biaya apa pun.", tagline: "kunci Anda, koin Anda" },
  es: { language: "Idioma", receive: "Recibir", send: "Enviar", addresses: "Direcciones", foundation: "Fundación", network: "Red", password: "Contraseña", unlock: "Desbloquear billetera", create: "Crear billetera nueva", import: "Importar frase semilla", back: "Atrás", copyAddress: "Copiar dirección", copied: "Copiado ✓", refresh: "Actualizar saldo", balance: "Saldo", autoLock: "La billetera se bloquea automáticamente al salir. Ingrese su contraseña para volver.", recipient: "Dirección del destinatario", amount: "Cantidad ({symbol})", review: "Revisar envío", confirmTitle: "Confirmar envío", networkFee: "Comisión de red", signSend: "Firmar y enviar", cancel: "Cancelar", donate: "Donar", zeroFee: "Esta billetera no cobra ninguna comisión.", tagline: "tus claves, tus monedas" },
  fr: { language: "Langue", receive: "Recevoir", send: "Envoyer", addresses: "Adresses", foundation: "Fondation", network: "Réseau", password: "Mot de passe", unlock: "Déverrouiller le portefeuille", create: "Créer un nouveau portefeuille", import: "Importer la phrase de récupération", back: "Retour", copyAddress: "Copier l'adresse", copied: "Copié ✓", refresh: "Actualiser le solde", balance: "Solde", autoLock: "Le portefeuille se verrouille automatiquement dès que vous le quittez. Entrez votre mot de passe pour revenir.", recipient: "Adresse du destinataire", amount: "Montant ({symbol})", review: "Vérifier l'envoi", confirmTitle: "Confirmer l'envoi", networkFee: "Frais de réseau", signSend: "Signer et envoyer", cancel: "Annuler", donate: "Faire un don", zeroFee: "Ce portefeuille ne prélève aucun frais.", tagline: "vos clés, vos pièces" },
  pt: { language: "Idioma", receive: "Receber", send: "Enviar", addresses: "Endereços", foundation: "Fundação", network: "Rede", password: "Senha", unlock: "Desbloquear carteira", create: "Criar nova carteira", import: "Importar frase semente", back: "Voltar", copyAddress: "Copiar endereço", copied: "Copiado ✓", refresh: "Atualizar saldo", balance: "Saldo", autoLock: "A carteira bloqueia automaticamente ao sair. Digite sua senha para voltar.", recipient: "Endereço do destinatário", amount: "Valor ({symbol})", review: "Revisar envio", confirmTitle: "Confirmar envio", networkFee: "Taxa de rede", signSend: "Assinar e enviar", cancel: "Cancelar", donate: "Doar", zeroFee: "Esta carteira não cobra nenhuma taxa.", tagline: "suas chaves, suas moedas" },
  ru: { language: "Язык", receive: "Получить", send: "Отправить", addresses: "Адреса", foundation: "Фонд", network: "Сеть", password: "Пароль", unlock: "Разблокировать кошелёк", create: "Создать новый кошелёк", import: "Импортировать сид-фразу", back: "Назад", copyAddress: "Копировать адрес", copied: "Скопировано ✓", refresh: "Обновить баланс", balance: "Баланс", autoLock: "Кошелёк автоматически блокируется при выходе. Введите пароль, чтобы вернуться.", recipient: "Адрес получателя", amount: "Сумма ({symbol})", review: "Проверить отправку", confirmTitle: "Подтвердить отправку", networkFee: "Сетевая комиссия", signSend: "Подписать и отправить", cancel: "Отмена", donate: "Пожертвовать", zeroFee: "Этот кошелёк не взимает никакой комиссии.", tagline: "ваши ключи, ваши монеты" },
  ur: { language: "زبان", receive: "وصول کریں", send: "بھیجیں", addresses: "پتے", foundation: "فاؤنڈیشن", network: "نیٹ ورک", password: "پاس ورڈ", unlock: "والٹ کھولیں", create: "نیا والٹ بنائیں", import: "سیڈ فریز درآمد کریں", back: "واپس", copyAddress: "پتہ کاپی کریں", copied: "کاپی ہو گیا ✓", refresh: "بیلنس تازہ کریں", balance: "بیلنس", autoLock: "والٹ چھوڑتے ہی یہ خودکار طور پر لاک ہو جاتا ہے۔ واپسی کے لیے پاس ورڈ درج کریں۔", recipient: "وصول کنندہ کا پتہ", amount: "رقم ({symbol})", review: "بھیجنا جانچیں", confirmTitle: "بھیجنے کی تصدیق", networkFee: "نیٹ ورک فیس", signSend: "دستخط کر کے بھیجیں", cancel: "منسوخ", donate: "عطیہ دیں", zeroFee: "یہ والٹ کوئی فیس نہیں لیتا۔", tagline: "آپ کی چابیاں، آپ کے سکے" },
  tr: { language: "Dil", receive: "Al", send: "Gönder", addresses: "Adresler", foundation: "Vakıf", network: "Ağ", password: "Parola", unlock: "Cüzdanı aç", create: "Yeni cüzdan oluştur", import: "Seed ifadesini içe aktar", back: "Geri", copyAddress: "Adresi kopyala", copied: "Kopyalandı ✓", refresh: "Bakiyeyi yenile", balance: "Bakiye", autoLock: "Cüzdandan ayrıldığınızda otomatik kilitlenir. Geri dönmek için parolanızı girin.", recipient: "Alıcı adresi", amount: "Tutar ({symbol})", review: "Gönderimi gözden geçir", confirmTitle: "Gönderimi onayla", networkFee: "Ağ ücreti", signSend: "İmzala ve gönder", cancel: "İptal", donate: "Bağış yap", zeroFee: "Bu cüzdan hiçbir ücret almaz.", tagline: "anahtarlarınız, paralarınız" },
  ko: { language: "언어", receive: "받기", send: "보내기", addresses: "주소", foundation: "재단", network: "네트워크", password: "비밀번호", unlock: "지갑 잠금 해제", create: "새 지갑 만들기", import: "시드 문구 가져오기", back: "뒤로", copyAddress: "주소 복사", copied: "복사됨 ✓", refresh: "잔액 새로고침", balance: "잔액", autoLock: "지갑을 떠나면 자동으로 잠깁니다. 돌아오려면 비밀번호를 입력하세요.", recipient: "받는 주소", amount: "금액 ({symbol})", review: "보내기 검토", confirmTitle: "보내기 확인", networkFee: "네트워크 수수료", signSend: "서명하고 보내기", cancel: "취소", donate: "기부하기", zeroFee: "이 지갑은 수수료를 전혀 받지 않습니다.", tagline: "당신의 키, 당신의 코인" },
  de: { language: "Sprache", receive: "Empfangen", send: "Senden", addresses: "Adressen", foundation: "Stiftung", network: "Netzwerk", password: "Passwort", unlock: "Wallet entsperren", create: "Neue Wallet erstellen", import: "Seed-Phrase importieren", back: "Zurück", copyAddress: "Adresse kopieren", copied: "Kopiert ✓", refresh: "Guthaben aktualisieren", balance: "Guthaben", autoLock: "Die Wallet sperrt sich automatisch, sobald Sie sie verlassen. Geben Sie Ihr Passwort ein, um zurückzukehren.", recipient: "Empfängeradresse", amount: "Betrag ({symbol})", review: "Senden prüfen", confirmTitle: "Senden bestätigen", networkFee: "Netzwerkgebühr", signSend: "Signieren & senden", cancel: "Abbrechen", donate: "Spenden", zeroFee: "Diese Wallet erhebt keine Gebühr.", tagline: "Ihre Schlüssel, Ihre Coins" },
  vi: { language: "Ngôn ngữ", receive: "Nhận", send: "Gửi", addresses: "Địa chỉ", foundation: "Quỹ", network: "Mạng", password: "Mật khẩu", unlock: "Mở khóa ví", create: "Tạo ví mới", import: "Nhập cụm từ hạt giống", back: "Quay lại", copyAddress: "Sao chép địa chỉ", copied: "Đã sao chép ✓", refresh: "Làm mới số dư", balance: "Số dư", autoLock: "Ví tự động khóa khi bạn rời đi. Nhập mật khẩu để quay lại.", recipient: "Địa chỉ người nhận", amount: "Số tiền ({symbol})", review: "Xem lại giao dịch gửi", confirmTitle: "Xác nhận gửi", networkFee: "Phí mạng", signSend: "Ký và gửi", cancel: "Hủy", donate: "Quyên góp", zeroFee: "Ví này không thu bất kỳ phí nào.", tagline: "khóa của bạn, coin của bạn" },
};
