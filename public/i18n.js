// Languages, translations and IAST → Indic script transliteration.
// Shared by the app (window) and the notification server (worker).
//
// In any string, [[iast text]] is transliterated into the language's script,
// so Sanskrit terms are spelled the same way everywhere.
(function (global) {
  // ---------- transliteration ----------
  const CONS = ['k', 'kh', 'g', 'gh', 'ṅ', 'c', 'ch', 'j', 'jh', 'ñ', 'ṭ', 'ṭh', 'ḍ', 'ḍh', 'ṇ',
    't', 'th', 'd', 'dh', 'n', 'p', 'ph', 'b', 'bh', 'm', 'y', 'r', 'l', 'v', 'ś', 'ṣ', 's', 'h'];
  const VOWELS = ['a', 'ā', 'i', 'ī', 'u', 'ū', 'ṛ', 'ṝ', 'ḷ', 'e', 'ai', 'o', 'au'];

  const SCRIPTS = {
    deva: {
      c: [...'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह'],
      v: ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ऋ', 'ॠ', 'ऌ', 'ए', 'ऐ', 'ओ', 'औ'],
      s: ['', 'ा', 'ि', 'ी', 'ु', 'ू', 'ृ', 'ॄ', 'ॢ', 'े', 'ै', 'ो', 'ौ'],
      virama: '्', anusvara: 'ं', visarga: 'ः',
    },
    telu: {
      c: [...'కఖగఘఙచఛజఝఞటఠడఢణతథదధనపఫబభమయరలవశషసహ'],
      v: ['అ', 'ఆ', 'ఇ', 'ఈ', 'ఉ', 'ఊ', 'ఋ', 'ౠ', 'ఌ', 'ఏ', 'ఐ', 'ఓ', 'ఔ'],
      s: ['', 'ా', 'ి', 'ీ', 'ు', 'ూ', 'ృ', 'ౄ', 'ౢ', 'ే', 'ై', 'ో', 'ౌ'],
      virama: '్', anusvara: 'ం', visarga: 'ః',
    },
    knda: {
      c: [...'ಕಖಗಘಙಚಛಜಝಞಟಠಡಢಣತಥದಧನಪಫಬಭಮಯರಲವಶಷಸಹ'],
      v: ['ಅ', 'ಆ', 'ಇ', 'ಈ', 'ಉ', 'ಊ', 'ಋ', 'ೠ', 'ಌ', 'ಏ', 'ಐ', 'ಓ', 'ಔ'],
      s: ['', 'ಾ', 'ಿ', 'ೀ', 'ು', 'ೂ', 'ೃ', 'ೄ', 'ೢ', 'ೇ', 'ೈ', 'ೋ', 'ೌ'],
      virama: '್', anusvara: 'ಂ', visarga: 'ಃ',
    },
    mlym: {
      c: [...'കഖഗഘങചഛജഝഞടഠഡഢണതഥദധനപഫബഭമയരലവശഷസഹ'],
      v: ['അ', 'ആ', 'ഇ', 'ഈ', 'ഉ', 'ഊ', 'ഋ', 'ൠ', 'ഌ', 'ഏ', 'ഐ', 'ഓ', 'ഔ'],
      s: ['', 'ാ', 'ി', 'ീ', 'ു', 'ൂ', 'ൃ', 'ൄ', 'ൢ', 'േ', 'ൈ', 'ോ', 'ൌ'],
      virama: '്', anusvara: 'ം', visarga: 'ഃ',
    },
    // Tamil with Grantha letters and superscript numbers for the voiced and
    // aspirated stops (க க² க³ க⁴), as in Śrī Vaiṣṇava stotra books.
    taml: {
      c: [...'ககககஙசசஜஜஞடடடடணததததநபபபபமயரலவஶஷஸஹ'],
      sup: ['', '²', '³', '⁴', '', '', '²', '', '²', '', '', '²', '³', '⁴', '',
        '', '²', '³', '⁴', '', '', '²', '³', '⁴', '', '', '', '', '', '', '', '', ''],
      v: ['அ', 'ஆ', 'இ', 'ஈ', 'உ', 'ஊ', 'ரு', 'ரூ', 'லு', 'ஏ', 'ஐ', 'ஓ', 'ஔ'],
      s: ['', 'ா', 'ி', 'ீ', 'ு', 'ூ', '்ரு', '்ரூ', '்லு', 'ே', 'ை', 'ோ', 'ௌ'],
      virama: '்', anusvara: 'ம்', visarga: '꞉',
    },
  };

  function tokenize(text) {
    const s = text.normalize('NFC').toLowerCase();
    const out = [];
    for (let i = 0; i < s.length;) {
      const two = s.slice(i, i + 2);
      let k;
      if ((k = CONS.indexOf(two)) >= 0 && two.length === 2) { out.push({ c: k }); i += 2; continue; }
      if ((k = VOWELS.indexOf(two)) >= 0 && two.length === 2) { out.push({ v: k }); i += 2; continue; }
      if (two === '||') { out.push({ p: '॥' }); i += 2; continue; }
      const ch = s[i];
      if ((k = CONS.indexOf(ch)) >= 0) out.push({ c: k });
      else if ((k = VOWELS.indexOf(ch)) >= 0) out.push({ v: k });
      else if (ch === 'ṃ') out.push({ m: 1 });
      else if (ch === 'ḥ') out.push({ h: 1 });
      else if (ch === '|') out.push({ p: '।' });
      else out.push({ p: ch });
      i++;
    }
    return out;
  }

  // opts.nasal: a nasal before another consonant is written as anusvara (సంధ్యా, not సన్ధ్యా).
  // opts.finalM: word-final m is written as anusvara (వందనం).
  const NASALS = new Set([4, 9, 14, 19, 24]);
  function translit(text, script, opts = {}) {
    const S = SCRIPTS[script];
    if (!S) return text;
    const t = tokenize(text);
    let out = '';
    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (x.c !== undefined) {
        const base = S.c[x.c], sup = (S.sup && S.sup[x.c]) || '';
        const nx = t[i + 1];
        if (nx && nx.v !== undefined) {
          const sign = S.s[nx.v];
          out += sign.startsWith(S.virama) ? base + S.virama + sup + sign.slice(S.virama.length) : base + sign + sup;
          i++;
        } else if (opts.nasal && NASALS.has(x.c) && nx && nx.c !== undefined) out += S.anusvara;
        else if (opts.finalM && x.c === 24 && (!nx || nx.p !== undefined)) out += S.anusvara;
        else out += base + S.virama + sup;
      } else if (x.v !== undefined) out += S.v[x.v];
      else if (x.m) out += S.anusvara;
      else if (x.h) out += S.visarga;
      else out += x.p;
    }
    return out;
  }

  // ---------- languages ----------
  const LANGS = [
    { code: 'en', label: 'English', script: null, locale: null },
    { code: 'sa', label: 'संस्कृतम्', script: 'deva', locale: 'en-US' }, // no Sanskrit locale exists: Sanskrit weekdays, English months, AM/PM
    { code: 'ta', label: 'தமிழ்', script: 'taml', locale: 'ta-IN-u-nu-latn' },
    { code: 'te', label: 'తెలుగు', script: 'telu', locale: 'te-IN-u-nu-latn', opts: { nasal: true, finalM: true } },
    { code: 'kn', label: 'ಕನ್ನಡ', script: 'knda', locale: 'kn-IN-u-nu-latn', opts: { nasal: true, finalM: true } },
    { code: 'ml', label: 'മലയാളം', script: 'mlym', locale: 'ml-IN-u-nu-latn', opts: { finalM: true } },
  ];
  const byCode = Object.fromEntries(LANGS.map((l) => [l.code, l]));
  const lang = (code) => byCode[code] || byCode.en;

  const NAMES = { pratah: 'Prātaḥ Sandhyā', madhya: 'Mādhyāhnika', sayam: 'Sāyaṃ Sandhyā' };
  const BRAND = 'Sandhyāvandanam';

  const RULES = {
    en: {
      pratah: 'Offer arghya while the stars are still visible, before the sun’s disc rises. Sit for gāyatrī japa until sunrise.',
      madhya: 'Complete before the sun begins its westward descent at solar noon, ahead of tiruvārādhanam and the midday meal.',
      sayam: 'Offer arghya while the sun is still clearly above the horizon. Continue gāyatrī japa through twilight until the stars appear.',
    },
    sa: {
      pratah: 'तारकासु दृश्यमानासु सूर्यबिम्बोदयात् पूर्वम् अर्घ्यं प्रदद्यात्। सूर्योदयपर्यन्तम् आसीनः गायत्रीजपं कुर्यात्।',
      madhya: 'मध्याह्ने सूर्यस्य पश्चिमाभिमुखगमनात् पूर्वं, भगवदाराधनात् माध्याह्निकभोजनाच्च प्राक् समापयेत्।',
      sayam: 'सूर्ये क्षितिजात् उपरि स्पष्टं दृश्यमाने अर्घ्यं प्रदद्यात्। नक्षत्रदर्शनपर्यन्तं गायत्रीजपं कुर्यात्।',
    },
    ta: {
      pratah: 'நட்சத்திரங்கள் தெரியும்போதே, சூரிய பிம்பம் உதிக்கும் முன் [[arghyam]] அளிக்கவும். சூரிய உதயம் வரை அமர்ந்து [[gāyatrī japam]] செய்யவும்.',
      madhya: 'நண்பகலில் சூரியன் மேற்கு நோக்கிச் சாயத் தொடங்கும் முன், திருவாராதனத்துக்கும் மதிய உணவுக்கும் முன்பாக முடிக்கவும்.',
      sayam: 'சூரியன் அடிவானத்துக்கு மேல் தெளிவாகத் தெரியும்போதே [[arghyam]] அளிக்கவும். நட்சத்திரங்கள் தோன்றும் வரை [[gāyatrī japam]] தொடரவும்.',
    },
    te: {
      pratah: 'నక్షత్రాలు కనిపిస్తుండగానే, సూర్యబింబం ఉదయించే ముందు అర్ఘ్యం ఇవ్వండి. సూర్యోదయం వరకు కూర్చుని గాయత్రీ జపం చేయండి.',
      madhya: 'మధ్యాహ్నం సూర్యుడు పడమటి వైపు వాలడం మొదలయ్యే ముందు, తిరువారాధనం మరియు మధ్యాహ్న భోజనానికి ముందే పూర్తి చేయండి.',
      sayam: 'సూర్యుడు క్షితిజం పైన స్పష్టంగా కనిపిస్తుండగానే అర్ఘ్యం ఇవ్వండి. నక్షత్రాలు కనిపించే వరకు గాయత్రీ జపం కొనసాగించండి.',
    },
    kn: {
      pratah: 'ನಕ್ಷತ್ರಗಳು ಕಾಣುತ್ತಿರುವಾಗಲೇ, ಸೂರ್ಯಬಿಂಬ ಉದಯಿಸುವ ಮೊದಲು ಅರ್ಘ್ಯ ನೀಡಿ. ಸೂರ್ಯೋದಯದವರೆಗೆ ಕುಳಿತು ಗಾಯತ್ರೀ ಜಪ ಮಾಡಿ.',
      madhya: 'ಮಧ್ಯಾಹ್ನ ಸೂರ್ಯನು ಪಶ್ಚಿಮದ ಕಡೆಗೆ ಇಳಿಯಲು ಆರಂಭಿಸುವ ಮೊದಲು, ತಿರುವಾರಾಧನೆ ಮತ್ತು ಮಧ್ಯಾಹ್ನದ ಊಟಕ್ಕೆ ಮುಂಚೆ ಮುಗಿಸಿ.',
      sayam: 'ಸೂರ್ಯನು ದಿಗಂತದ ಮೇಲೆ ಸ್ಪಷ್ಟವಾಗಿ ಕಾಣುತ್ತಿರುವಾಗಲೇ ಅರ್ಘ್ಯ ನೀಡಿ. ನಕ್ಷತ್ರಗಳು ಕಾಣಿಸುವವರೆಗೆ ಗಾಯತ್ರೀ ಜಪ ಮುಂದುವರಿಸಿ.',
    },
    ml: {
      pratah: 'നക്ഷത്രങ്ങൾ കാണുമ്പോൾത്തന്നെ, സൂര്യബിംബം ഉദിക്കുന്നതിനു മുമ്പ് അർഘ്യം നൽകുക. സൂര്യോദയം വരെ ഇരുന്ന് ഗായത്രീജപം ചെയ്യുക.',
      madhya: 'നട്ടുച്ചയ്ക്ക് സൂര്യൻ പടിഞ്ഞാറോട്ട് ചായാൻ തുടങ്ങുന്നതിനു മുമ്പ്, തിരുവാരാധനത്തിനും ഉച്ചഭക്ഷണത്തിനും മുമ്പായി പൂർത്തിയാക്കുക.',
      sayam: 'സൂര്യൻ ചക്രവാളത്തിനു മുകളിൽ വ്യക്തമായി കാണുമ്പോൾത്തന്നെ അർഘ്യം നൽകുക. നക്ഷത്രങ്ങൾ തെളിയുന്നതുവരെ ഗായത്രീജപം തുടരുക.',
    },
  };

  const STR = {
    en: {
      now: 'now', settings: 'Settings', next: 'Next', nextTomorrow: 'Next · tomorrow', uttamaNow: 'Uttama kāla · now', left: 'left',
      offerBefore: 'Offer arghya before <b>{t}</b>', uttamaRange: 'Uttama kāla <b>{range}</b>',
      late: '<b>{name}</b> is kālātīta. Offer prāyaścitta arghya before <b>{t}</b> ({left} left).',
      today: 'Today', prayBy: 'Prāyaścitta arghya by {t}',
      sunrise: 'Sūryodaya', noon: 'Madhyāhna', sunset: 'Sūryāsta',
      notifications: 'Notifications', turnOn: 'Turn on notifications', turnOff: 'Turn off notifications',
      test: 'Send a test notification', sending: 'Sending…', sent: 'Sent — check your notifications', failed: 'Failed',
      pushOn: 'On. You’ll be notified 30, 15 and 0 minutes before each uttama kāla, even when the app is closed.',
      pushOff: 'Reminders 30, 15 and 0 minutes before each uttama kāla, even when the app is closed.',
      pushInstall: 'On iPhone, add this page to your Home Screen first: tap <b>Share → Add to Home Screen</b>, then open it from there.',
      pushUnsupported: 'This device doesn’t support web notifications (iOS 16.4 or later is needed).',
      pushDenied: 'Notifications are turned off for this app. Turn them on in Settings → Notifications → Sandhyā.',
      serverDown: 'The notification server isn’t reachable. Try again in a moment.',
      pushError: 'Could not turn on notifications.',
      timeFormat: 'Time format', auto: 'Auto', h12: '12-hour', h24: '24-hour',
      autoNote: 'Auto follows your device’s region settings.', language: 'Language',
      calendar: 'Calendar', calAdd: 'Add reminders to Calendar',
      calNote: 'An offline backup: 60 days of Calendar events with the same alerts.',
      calMoved: 'You have moved since adding Calendar events — add them again for this location.',
      calRunsOut: 'Calendar events run out on {d} — add the next batch.',
      calRunsOutNow: 'Calendar events have run out — add the next batch.',
      calAdded: 'Calendar events added through {d}.',
      footer: '1 ghaṭikā = 24 minutes · uttama kāla per Śrī Vaiṣṇava āhnika<br>Times are local solar times computed for your position.',
      whereTitle: 'Where are you?',
      whereBody: 'Sunrise, solar noon and sunset are worked out from your location, so the windows are right wherever you are.',
      useLoc: 'Use my location', locating: 'Locating…',
      locDenied: 'Location permission was denied. Allow it in Settings → Privacy & Security → Location Services → Safari Websites.',
      locFail: 'Could not get your location. Try again.', locNone: 'Location is not available in this browser.',
      noSunTitle: 'No sunrise today', noSunBody: 'The sun does not rise or set at this latitude today.',
      nInMin: 'Uttama kāla begins in {m} minutes · {range}', nNow: 'Uttama kāla begins now · arghya before {t}',
      nTestBody: 'Notifications are working. You will be reminded 30, 15 and 0 minutes before each uttama kāla.',
      icsDesc: 'Uttama kāla {range}.\nPrāyaścitta arghya by {t}.\n{rule}',
      icsIn: '{name} in {m} minutes', icsNow: '{name} — uttama kāla begins',
      instTitle: "Add to your Home Screen",
      instIntro: "Notifications only work when the app is opened from your Home Screen. It takes a few taps in Safari.",
      instStep: "Step {n} of {total}",
      instS1Ios27: "Tap <b>≡</b> in the address bar, then <b>Share</b>",
      instS1New: "Tap <b>•••</b>, then <b>Share</b>",
      instS1Old: "Tap <b>Share</b> in the toolbar",
      instS2: "Tap <b>Add to Home Screen</b> (under <b>View More</b> if hidden)",
      instS3New: "Keep <b>Open as Web App</b> on, then tap <b>Add</b>",
      instS3Old: "Tap <b>Add</b>",
      instS4: "Open <b>Sandhyā</b> from your Home Screen",
      instNext: "Next",
      instBack: "Back",
      instDone: "Done",
      instSkip: "Continue in Safari for now",
      instAllSet: "All set. Open Sandhyā from your Home Screen — you can close this Safari tab.",
      // Android (Chrome) only; iOS keeps the keys above.
      aInstBtn: "Install",
      aInstTitle: "Install Sandhyā",
      aInstIntro: "Install it to get its own icon and open it full screen. Reminders work either way.",
      aInstNow: "Install now",
      aInstS1: "Tap <b>⋮</b> at the top right of Chrome",
      aInstS1Other: "Open your browser’s menu (<b>⋮</b> or <b>≡</b>)",
      aInstS2: "Tap <b>Add to home screen</b> (or <b>Install app</b>)",
      aInstS2Other: "Tap <b>Add to home screen</b>, <b>Install</b> or <b>Add page to → Home screen</b>",
      aInstS3: "Tap <b>Install</b>",
      aInstS4: "Open <b>Sandhyā</b> from your home screen or app list",
      aInstSkip: "Not now",
      aInstAllSet: "All set. Open Sandhyā from your home screen — you can close this tab.",
      aBanner: "Install Sandhyā as an app: its own icon, full screen.",
      aPushUnsupported: "This browser doesn’t support web notifications. Open this page in Chrome.",
      aPushDenied: "Notifications are blocked for this site. Allow them in Chrome: ⋮ → Settings → Site settings → Notifications.",
      aAutoNote: "Auto follows your language’s usual clock — browsers can’t read Android’s 24-hour switch. If it looks wrong, choose 12-hour or 24-hour.",
      aLocDenied: "Location permission was denied. Allow it in Chrome: ⋮ → Settings → Site settings → Location, and check that Location is on in Android’s quick settings.",
      aCalNote: "An offline backup: a file of 60 days of events with the same alerts. Google Calendar on Android can’t open it — import it at calendar.google.com (Settings → Import & export), or open it in another calendar app.",
      // Galaxy Watch / Wear OS app only (wear/).
      wExact: "Allow exact alarms",
      wExactNote: "Without this, reminders may arrive a few minutes late.",
      wNotifDenied: "Notifications are off for Sandhyā. Turn them on in the watch’s Settings → Notifications.",
      wDoubleNote: "If your phone’s reminders also reach this watch, turn off Sandhyā (or Chrome) in Galaxy Wearable → Notifications, so each reminder buzzes once.",
      wAutoNote: "Auto follows the watch’s 24-hour setting.",
    },
    sa: {
      now: 'इदानीम्', settings: 'विन्यासाः', next: 'अनन्तरम्', nextTomorrow: 'अनन्तरम् · श्वः', uttamaNow: 'उत्तमकालः · इदानीम्', left: 'अवशिष्टम्',
      offerBefore: '<b>{t}</b> पूर्वम् अर्घ्यं प्रदद्यात्', uttamaRange: 'उत्तमकालः <b>{range}</b>',
      late: '<b>{name}</b> — कालातीतम्। <b>{t}</b> पूर्वं प्रायश्चित्तार्घ्यं प्रदद्यात् ({left} अवशिष्टम्)।',
      today: 'अद्य', prayBy: 'प्रायश्चित्तार्घ्यम् — {t} पर्यन्तम्',
      sunrise: 'सूर्योदयः', noon: 'मध्याह्नः', sunset: 'सूर्यास्तः',
      notifications: 'सूचनाः', turnOn: 'सूचनाः आरभताम्', turnOff: 'सूचनाः विरमन्ताम्',
      test: 'परीक्षासूचनां प्रेषय', sending: 'प्रेष्यते…', sent: 'प्रेषिता — सूचनाः पश्य', failed: 'विफलम्',
      pushOn: 'सक्रियम्। प्रत्येकस्मात् उत्तमकालात् 30, 15, 0 निमेषेभ्यः पूर्वं सूचना आगमिष्यति, अनुप्रयोगे पिहिते ऽपि।',
      pushOff: 'प्रत्येकस्मात् उत्तमकालात् 30, 15, 0 निमेषेभ्यः पूर्वं स्मारणम्, अनुप्रयोगे पिहिते ऽपि।',
      pushInstall: 'iPhone-मध्ये प्रथमम् इदं पृष्ठं Home Screen-इत्यत्र योजय: <b>Share → Add to Home Screen</b>, ततः तत्रतः उद्घाटय।',
      pushUnsupported: 'अस्मिन् उपकरणे जालसूचनाः न समर्थिताः (iOS 16.4 वा नूतनतरम् आवश्यकम्)।',
      pushDenied: 'अस्य अनुप्रयोगस्य सूचनाः निरुद्धाः। Settings → Notifications → Sandhyā इत्यत्र आरभस्व।',
      serverDown: 'सूचनासेवकः न लभ्यते। क्षणानन्तरं पुनः प्रयतस्व।', pushError: 'सूचनाः आरब्धुं न शक्यन्ते।',
      timeFormat: 'समयप्रारूपम्', auto: 'स्वतः', h12: '12-होरा', h24: '24-होरा',
      autoNote: '“स्वतः” भवतः यन्त्रस्य प्रदेशविन्यासम् अनुसरति।', language: 'भाषा',
      calendar: 'दिनदर्शिका', calAdd: 'दिनदर्शिकायां स्मारणानि योजय',
      calNote: 'अन्तर्जालं विना अपि: 60 दिनानां दिनदर्शिकाघटनाः, ताभिः एव सूचनाभिः सह।',
      calMoved: 'स्मारणयोजनानन्तरं भवान् स्थानान्तरं गतः — अस्य स्थानस्य कृते पुनः योजय।',
      calRunsOut: '{d} दिने स्मारणानि समाप्स्यन्ति — अग्रिमाणि योजय।',
      calRunsOutNow: 'स्मारणानि समाप्तानि — अग्रिमाणि योजय।', calAdded: '{d} पर्यन्तं स्मारणानि योजितानि।',
      footer: '1 घटिका = 24 निमेषाः · उत्तमकालः श्रीवैष्णवाह्निकानुसारम्<br>समयाः भवतः स्थानस्य स्थानीयसौरसमयाः।',
      whereTitle: 'भवान् कुत्र?',
      whereBody: 'सूर्योदयः, मध्याह्नः, सूर्यास्तः च भवतः स्थानात् गण्यन्ते, अतः यत्र कुत्रापि कालाः सम्यक् भवन्ति।',
      useLoc: 'मम स्थानम् उपयुङ्क्ष्व', locating: 'स्थानम् अन्विष्यते…',
      locDenied: 'स्थानानुमतिः निषिद्धा। Settings → Privacy & Security → Location Services → Safari Websites इत्यत्र अनुमन्यस्व।',
      locFail: 'स्थानं न लब्धम्। पुनः प्रयतस्व।', locNone: 'अस्मिन् जालदर्शके स्थानं न लभ्यते।',
      noSunTitle: 'अद्य सूर्योदयः नास्ति', noSunBody: 'अस्मिन् अक्षांशे अद्य सूर्यः न उदेति न अस्तमेति।',
      nInMin: 'उत्तमकालः {m} निमेषेषु आरभते · {range}', nNow: 'उत्तमकालः इदानीम् आरभते · {t} पूर्वम् अर्घ्यम्',
      nTestBody: 'सूचनाः सम्यक् कार्यं कुर्वन्ति। प्रत्येकस्मात् उत्तमकालात् 30, 15, 0 निमेषेभ्यः पूर्वं स्मारणं भविष्यति।',
      icsDesc: 'उत्तमकालः {range}।\nप्रायश्चित्तार्घ्यम् — {t} पर्यन्तम्।\n{rule}',
      icsIn: '{name} — {m} निमेषेषु', icsNow: '{name} — उत्तमकालः आरभते',
      instTitle: "मुखपटले योजय",
      instIntro: "मुखपटलात् उद्घाटिते एव अनुप्रयोगे सूचनाः कार्यं कुर्वन्ति। Safari-मध्ये कतिचन स्पर्शाः पर्याप्ताः।",
      instStep: "सोपानम् {n} / {total}",
      instS1Ios27: "सङ्केतपट्टिकायां <b>≡</b>, ततः <b>Share</b> स्पृश",
      instS1New: "<b>•••</b>, ततः <b>Share</b> स्पृश",
      instS1Old: "उपकरणपट्टिकायां <b>Share</b> स्पृश",
      instS2: "<b>Add to Home Screen</b> स्पृश (न दृश्यते चेत् <b>View More</b>)",
      instS3New: "<b>Open as Web App</b> सक्रियं स्थापय, ततः <b>Add</b> स्पृश",
      instS3Old: "<b>Add</b> स्पृश",
      instS4: "मुखपटलात् <b>Sandhyā</b> उद्घाटय",
      instNext: "अग्रे",
      instBack: "पृष्ठतः",
      instDone: "समाप्तम्",
      instSkip: "इदानीं Safari-मध्ये एव अनुवर्तस्व",
      instAllSet: "सर्वं सिद्धम्। मुखपटलात् Sandhyā उद्घाटय — इदं Safari-पृष्ठं पिधातुं शक्नोषि।",
      // Android (Chrome) only; iOS keeps the keys above.
      aInstBtn: "स्थापय",
      aInstTitle: "Sandhyā स्थापय",
      aInstIntro: "स्थापिते सति स्वकीयेन चिह्नेन सह पूर्णपटले उद्घाट्यते। स्मारणानि उभयथा अपि कार्यं कुर्वन्ति।",
      aInstNow: "इदानीं स्थापय",
      aInstS1: "Chrome-मध्ये उपरि दक्षिणतः <b>⋮</b> स्पृश",
      aInstS1Other: "जालदर्शकस्य सूचीम् (<b>⋮</b> वा <b>≡</b>) उद्घाटय",
      aInstS2: "<b>Add to home screen</b> (वा <b>Install app</b>) स्पृश",
      aInstS2Other: "<b>Add to home screen</b>, <b>Install</b> वा <b>Add page to → Home screen</b> स्पृश",
      aInstS3: "<b>Install</b> स्पृश",
      aInstS4: "मुखपटलात् अनुप्रयोगसूच्याः वा <b>Sandhyā</b> उद्घाटय",
      aInstSkip: "इदानीं न",
      aInstAllSet: "सर्वं सिद्धम्। मुखपटलात् Sandhyā उद्घाटय — इदं पृष्ठं पिधातुं शक्नोषि।",
      aBanner: "Sandhyā अनुप्रयोगरूपेण स्थापय: स्वकीयं चिह्नं, पूर्णपटलं च।",
      aPushUnsupported: "अस्मिन् जालदर्शके जालसूचनाः न समर्थिताः। इदं पृष्ठं Chrome-मध्ये उद्घाटय।",
      aPushDenied: "अस्य जालस्थानस्य सूचनाः निरुद्धाः। Chrome-मध्ये ⋮ → Settings → Site settings → Notifications इत्यत्र अनुमन्यस्व।",
      aAutoNote: "“स्वतः” भाषायाः सामान्यं समयप्रारूपम् अनुसरति — Android-इत्यस्य 24-होरा-विन्यासं जालदर्शकाः पठितुं न शक्नुवन्ति। अशुद्धं दृश्यते चेत् 12-होरा 24-होरा वा चिनु।",
      aLocDenied: "स्थानानुमतिः निषिद्धा। Chrome-मध्ये ⋮ → Settings → Site settings → Location इत्यत्र अनुमन्यस्व; Android-मध्ये Location सक्रियम् अस्ति इति अपि परीक्षस्व।",
      aCalNote: "अन्तर्जालं विना अपि: 60 दिनानां घटनानां सञ्चिका, ताभिः एव सूचनाभिः सह। Android-मध्ये Google Calendar इमाम् उद्घाटयितुं न शक्नोति — calendar.google.com-इत्यत्र (Settings → Import & export) आनय, अन्येन वा दिनदर्शिकानुप्रयोगेण उद्घाटय।",
      // Galaxy Watch / Wear OS app only (wear/).
      wExact: "सूक्ष्मसमयस्मारणानि अनुमन्यस्व",
      wExactNote: "अनेन विना स्मारणानि कतिपयनिमेषैः विलम्बेन आगन्तुं शक्नुवन्ति।",
      wNotifDenied: "Sandhyā-इत्यस्य सूचनाः निरुद्धाः। हस्तघटिकायाः Settings → Notifications इत्यत्र आरभस्व।",
      wDoubleNote: "दूरवाण्याः स्मारणानि अपि अस्यां हस्तघटिकायाम् आगच्छन्ति चेत्, Galaxy Wearable → Notifications इत्यत्र Sandhyā (वा Chrome) विरमय, येन प्रत्येकं स्मारणम् एकवारम् एव कम्पते।",
      wAutoNote: "“स्वतः” हस्तघटिकायाः 24-होरा-विन्यासम् अनुसरति।",
    },
    ta: {
      now: 'இப்போது', settings: 'அமைப்புகள்', next: 'அடுத்தது', nextTomorrow: 'அடுத்தது · நாளை', uttamaNow: '[[uttama kālam]] · இப்போது', left: 'மீதம்',
      offerBefore: '<b>{t}</b> முன்பாக [[arghyam]] அளிக்கவும்', uttamaRange: '[[uttama kālam]] <b>{range}</b>',
      late: '<b>{name}</b> [[kālātītam]] ஆகிவிட்டது. <b>{t}</b> முன்பாக [[prāyaścitta arghyam]] அளிக்கவும் ({left} மீதம்).',
      today: 'இன்று', prayBy: '[[prāyaścitta arghyam]]: {t} வரை',
      sunrise: 'சூரிய உதயம்', noon: 'நண்பகல்', sunset: 'சூரிய அஸ்தமனம்',
      notifications: 'அறிவிப்புகள்', turnOn: 'அறிவிப்புகளை இயக்கு', turnOff: 'அறிவிப்புகளை நிறுத்து',
      test: 'சோதனை அறிவிப்பு அனுப்பு', sending: 'அனுப்புகிறது…', sent: 'அனுப்பப்பட்டது — அறிவிப்புகளைப் பாருங்கள்', failed: 'தோல்வி',
      pushOn: 'இயக்கத்தில் உள்ளது. ஒவ்வொரு [[uttama kālam]] தொடங்குவதற்கு 30, 15, 0 நிமிடங்கள் முன்பு அறிவிப்பு வரும் — செயலி மூடியிருந்தாலும்.',
      pushOff: 'ஒவ்வொரு [[uttama kālam]] தொடங்குவதற்கு 30, 15, 0 நிமிடங்கள் முன்பு நினைவூட்டல் — செயலி மூடியிருந்தாலும்.',
      pushInstall: 'iPhone-இல் முதலில் இந்தப் பக்கத்தை முகப்புத் திரையில் சேர்க்கவும்: <b>Share → Add to Home Screen</b>, பிறகு அங்கிருந்து திறக்கவும்.',
      pushUnsupported: 'இந்தச் சாதனம் இணைய அறிவிப்புகளை ஆதரிக்கவில்லை (iOS 16.4 அல்லது புதியது தேவை).',
      pushDenied: 'இந்தச் செயலிக்கான அறிவிப்புகள் அணைக்கப்பட்டுள்ளன. Settings → Notifications → Sandhyā-வில் இயக்கவும்.',
      serverDown: 'அறிவிப்புச் சேவையகத்தை அணுக முடியவில்லை. சிறிது நேரத்தில் மீண்டும் முயலவும்.',
      pushError: 'அறிவிப்புகளை இயக்க முடியவில்லை.',
      timeFormat: 'நேர வடிவம்', auto: 'தானியங்கி', h12: '12-மணி', h24: '24-மணி',
      autoNote: '“தானியங்கி” உங்கள் சாதனத்தின் பிராந்திய அமைப்பைப் பின்பற்றும்.', language: 'மொழி',
      calendar: 'நாட்காட்டி', calAdd: 'நாட்காட்டியில் நினைவூட்டல்களைச் சேர்',
      calNote: 'இணையம் இல்லாமலும்: அதே எச்சரிக்கைகளுடன் 60 நாட்களுக்கான நாட்காட்டி நிகழ்வுகள்.',
      calMoved: 'நிகழ்வுகளைச் சேர்த்த பிறகு இடம் மாறியுள்ளீர்கள் — இந்த இடத்துக்கு மீண்டும் சேர்க்கவும்.',
      calRunsOut: 'நாட்காட்டி நிகழ்வுகள் {d} அன்று முடியும் — அடுத்த தொகுப்பைச் சேர்க்கவும்.',
      calRunsOutNow: 'நாட்காட்டி நிகழ்வுகள் முடிந்துவிட்டன — அடுத்த தொகுப்பைச் சேர்க்கவும்.',
      calAdded: '{d} வரை நாட்காட்டி நிகழ்வுகள் சேர்க்கப்பட்டுள்ளன.',
      footer: '1 [[ghaṭikā]] = 24 நிமிடங்கள் · [[uttama kālam]] [[śrīvaiṣṇava āhnika]] முறைப்படி<br>நேரங்கள் உங்கள் இடத்துக்கான உள்ளூர் சூரிய நேரங்கள்.',
      whereTitle: 'நீங்கள் எங்கே இருக்கிறீர்கள்?',
      whereBody: 'சூரிய உதயம், நண்பகல், சூரிய அஸ்தமனம் ஆகியவை உங்கள் இருப்பிடத்தைக் கொண்டு கணக்கிடப்படுகின்றன; எனவே எங்கிருந்தாலும் நேரங்கள் சரியாக இருக்கும்.',
      useLoc: 'என் இருப்பிடத்தைப் பயன்படுத்து', locating: 'இருப்பிடம் தேடப்படுகிறது…',
      locDenied: 'இருப்பிட அனுமதி மறுக்கப்பட்டது. Settings → Privacy & Security → Location Services → Safari Websites-இல் அனுமதிக்கவும்.',
      locFail: 'இருப்பிடத்தைப் பெற முடியவில்லை. மீண்டும் முயலவும்.', locNone: 'இந்த உலாவியில் இருப்பிடம் கிடைக்கவில்லை.',
      noSunTitle: 'இன்று சூரிய உதயம் இல்லை', noSunBody: 'இந்த அட்சரேகையில் இன்று சூரியன் உதிப்பதும் இல்லை, மறைவதும் இல்லை.',
      nInMin: '[[uttama kālam]] {m} நிமிடங்களில் தொடங்கும் · {range}',
      nNow: '[[uttama kālam]] இப்போது தொடங்குகிறது · {t} முன்பாக [[arghyam]]',
      nTestBody: 'அறிவிப்புகள் வேலை செய்கின்றன. ஒவ்வொரு [[uttama kālam]] தொடங்குவதற்கு 30, 15, 0 நிமிடங்கள் முன்பு நினைவூட்டப்படும்.',
      icsDesc: '[[uttama kālam]] {range}.\n[[prāyaścitta arghyam]]: {t} வரை.\n{rule}',
      icsIn: '{name} — {m} நிமிடங்களில்', icsNow: '{name} — [[uttama kālam]] தொடங்குகிறது',
      instTitle: "முகப்புத் திரையில் சேர்க்கவும்",
      instIntro: "முகப்புத் திரையிலிருந்து திறக்கும்போது மட்டுமே அறிவிப்புகள் வேலை செய்யும். Safari-இல் சில தட்டல்கள் போதும்.",
      instStep: "படி {n} / {total}",
      instS1Ios27: "முகவரிப் பட்டியில் <b>≡</b>, பிறகு <b>Share</b>-ஐத் தட்டவும்",
      instS1New: "<b>•••</b>, பிறகு <b>Share</b>-ஐத் தட்டவும்",
      instS1Old: "கருவிப்பட்டியில் <b>Share</b>-ஐத் தட்டவும்",
      instS2: "<b>Add to Home Screen</b>-ஐத் தட்டவும் (இல்லையெனில் <b>View More</b>)",
      instS3New: "<b>Open as Web App</b> இயக்கத்தில் வைத்து, <b>Add</b>-ஐத் தட்டவும்",
      instS3Old: "<b>Add</b>-ஐத் தட்டவும்",
      instS4: "முகப்புத் திரையிலிருந்து <b>Sandhyā</b>-வைத் திறக்கவும்",
      instNext: "அடுத்து",
      instBack: "முந்தையது",
      instDone: "முடிந்தது",
      instSkip: "இப்போதைக்கு Safari-இலேயே தொடரவும்",
      instAllSet: "எல்லாம் தயார். முகப்புத் திரையிலிருந்து Sandhyā-வைத் திறக்கவும் — இந்த Safari தாவலை மூடலாம்.",
      // Android (Chrome) only; iOS keeps the keys above.
      aInstBtn: "நிறுவு",
      aInstTitle: "Sandhyā-வை நிறுவவும்",
      aInstIntro: "நிறுவினால் தனி ஐகானுடன் முழுத் திரையில் திறக்கும். நினைவூட்டல்கள் இரண்டு வழியிலும் வேலை செய்யும்.",
      aInstNow: "இப்போது நிறுவு",
      aInstS1: "Chrome-இன் மேல் வலது மூலையில் <b>⋮</b>-ஐத் தட்டவும்",
      aInstS1Other: "உலாவியின் மெனுவைத் (<b>⋮</b> அல்லது <b>≡</b>) திறக்கவும்",
      aInstS2: "<b>Add to home screen</b> (அல்லது <b>Install app</b>)-ஐத் தட்டவும்",
      aInstS2Other: "<b>Add to home screen</b>, <b>Install</b> அல்லது <b>Add page to → Home screen</b>-ஐத் தட்டவும்",
      aInstS3: "<b>Install</b>-ஐத் தட்டவும்",
      aInstS4: "முகப்புத் திரை அல்லது செயலிப் பட்டியலிலிருந்து <b>Sandhyā</b>-வைத் திறக்கவும்",
      aInstSkip: "இப்போது வேண்டாம்",
      aInstAllSet: "எல்லாம் தயார். முகப்புத் திரையிலிருந்து Sandhyā-வைத் திறக்கவும் — இந்தத் தாவலை மூடலாம்.",
      aBanner: "Sandhyā-வைச் செயலியாக நிறுவவும்: தனி ஐகான், முழுத் திரை.",
      aPushUnsupported: "இந்த உலாவி இணைய அறிவிப்புகளை ஆதரிக்கவில்லை. இந்தப் பக்கத்தை Chrome-இல் திறக்கவும்.",
      aPushDenied: "இந்தத் தளத்திற்கான அறிவிப்புகள் தடுக்கப்பட்டுள்ளன. Chrome-இல் அனுமதிக்கவும்: ⋮ → Settings → Site settings → Notifications.",
      aAutoNote: "“தானியங்கி” உங்கள் மொழியின் வழக்கமான நேர முறையைப் பின்பற்றும் — Android-இன் 24-மணி அமைப்பை உலாவிகளால் படிக்க முடியாது. தவறாகத் தெரிந்தால் 12-மணி அல்லது 24-மணியைத் தேர்ந்தெடுக்கவும்.",
      aLocDenied: "இருப்பிட அனுமதி மறுக்கப்பட்டது. Chrome-இல் அனுமதிக்கவும்: ⋮ → Settings → Site settings → Location; Android-இல் Location இயக்கத்தில் உள்ளதா எனவும் பார்க்கவும்.",
      aCalNote: "இணையம் இல்லாமலும்: அதே எச்சரிக்கைகளுடன் 60 நாட்களுக்கான நிகழ்வுகளின் கோப்பு. Android-இல் Google Calendar இதைத் திறக்காது — calendar.google.com-இல் (Settings → Import & export) இறக்குமதி செய்யவும், அல்லது வேறு நாட்காட்டிச் செயலியில் திறக்கவும்.",
      // Galaxy Watch / Wear OS app only (wear/).
      wExact: "துல்லிய அலாரங்களை அனுமதிக்கவும்",
      wExactNote: "இது இல்லாவிட்டால் நினைவூட்டல்கள் சில நிமிடங்கள் தாமதமாக வரலாம்.",
      wNotifDenied: "Sandhyā-வுக்கான அறிவிப்புகள் அணைக்கப்பட்டுள்ளன. கடிகாரத்தின் Settings → Notifications-இல் இயக்கவும்.",
      wDoubleNote: "தொலைபேசியின் நினைவூட்டல்களும் இந்தக் கடிகாரத்தில் வந்தால், Galaxy Wearable → Notifications-இல் Sandhyā (அல்லது Chrome)-ஐ அணைக்கவும்; அப்போது ஒவ்வொரு நினைவூட்டலும் ஒருமுறை மட்டுமே அதிரும்.",
      wAutoNote: "“தானியங்கி” கடிகாரத்தின் 24-மணி அமைப்பைப் பின்பற்றும்.",
    },
    te: {
      now: 'ఇప్పుడు', settings: 'సెట్టింగ్‌లు', next: 'తదుపరి', nextTomorrow: 'తదుపరి · రేపు', uttamaNow: 'ఉత్తమ కాలం · ఇప్పుడు', left: 'మిగిలి ఉంది',
      offerBefore: '<b>{t}</b> లోపు అర్ఘ్యం ఇవ్వండి', uttamaRange: 'ఉత్తమ కాలం <b>{range}</b>',
      late: '<b>{name}</b> కాలాతీతమైంది. <b>{t}</b> లోపు ప్రాయశ్చిత్త అర్ఘ్యం ఇవ్వండి ({left} మిగిలి ఉంది).',
      today: 'ఈ రోజు', prayBy: 'ప్రాయశ్చిత్త అర్ఘ్యం {t} లోపు',
      sunrise: 'సూర్యోదయం', noon: 'మధ్యాహ్నం', sunset: 'సూర్యాస్తమయం',
      notifications: 'నోటిఫికేషన్లు', turnOn: 'నోటిఫికేషన్లు ఆన్ చేయండి', turnOff: 'నోటిఫికేషన్లు ఆఫ్ చేయండి',
      test: 'పరీక్ష నోటిఫికేషన్ పంపండి', sending: 'పంపుతోంది…', sent: 'పంపబడింది — నోటిఫికేషన్లు చూడండి', failed: 'విఫలమైంది',
      pushOn: 'ఆన్‌లో ఉంది. ప్రతి ఉత్తమ కాలానికి 30, 15, 0 నిమిషాల ముందు నోటిఫికేషన్ వస్తుంది — యాప్ మూసి ఉన్నా కూడా.',
      pushOff: 'ప్రతి ఉత్తమ కాలానికి 30, 15, 0 నిమిషాల ముందు గుర్తు చేస్తుంది — యాప్ మూసి ఉన్నా కూడా.',
      pushInstall: 'iPhone లో ముందుగా ఈ పేజీని హోమ్ స్క్రీన్‌కు జోడించండి: <b>Share → Add to Home Screen</b>, తర్వాత అక్కడి నుండి తెరవండి.',
      pushUnsupported: 'ఈ పరికరం వెబ్ నోటిఫికేషన్లకు మద్దతు ఇవ్వదు (iOS 16.4 లేదా కొత్తది అవసరం).',
      pushDenied: 'ఈ యాప్‌కు నోటిఫికేషన్లు ఆఫ్‌లో ఉన్నాయి. Settings → Notifications → Sandhyā లో ఆన్ చేయండి.',
      serverDown: 'నోటిఫికేషన్ సర్వర్ అందుబాటులో లేదు. కాసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.',
      pushError: 'నోటిఫికేషన్లు ఆన్ చేయలేకపోయాం.',
      timeFormat: 'సమయ ఫార్మాట్', auto: 'ఆటో', h12: '12-గంటలు', h24: '24-గంటలు',
      autoNote: '“ఆటో” మీ పరికరం ప్రాంత సెట్టింగ్‌లను అనుసరిస్తుంది.', language: 'భాష',
      calendar: 'క్యాలెండర్', calAdd: 'క్యాలెండర్‌లో రిమైండర్లు జోడించండి',
      calNote: 'ఆఫ్‌లైన్ ప్రత్యామ్నాయం: అవే అలర్ట్‌లతో 60 రోజుల క్యాలెండర్ ఈవెంట్లు.',
      calMoved: 'ఈవెంట్లు జోడించిన తర్వాత మీ స్థానం మారింది — ఈ స్థానానికి మళ్లీ జోడించండి.',
      calRunsOut: 'క్యాలెండర్ ఈవెంట్లు {d} న ముగుస్తాయి — తదుపరి బ్యాచ్ జోడించండి.',
      calRunsOutNow: 'క్యాలెండర్ ఈవెంట్లు ముగిశాయి — తదుపరి బ్యాచ్ జోడించండి.',
      calAdded: '{d} వరకు క్యాలెండర్ ఈవెంట్లు జోడించబడ్డాయి.',
      footer: '1 ఘటిక = 24 నిమిషాలు · శ్రీవైష్ణవ ఆహ్నికం ప్రకారం ఉత్తమ కాలం<br>సమయాలు మీ స్థానానికి స్థానిక సౌర సమయాలు.',
      whereTitle: 'మీరు ఎక్కడ ఉన్నారు?',
      whereBody: 'సూర్యోదయం, మధ్యాహ్నం, సూర్యాస్తమయం మీ స్థానం ఆధారంగా లెక్కిస్తాం, కాబట్టి మీరు ఎక్కడ ఉన్నా సమయాలు సరిగ్గా ఉంటాయి.',
      useLoc: 'నా స్థానాన్ని ఉపయోగించండి', locating: 'స్థానం కనుగొంటోంది…',
      locDenied: 'స్థాన అనుమతి నిరాకరించబడింది. Settings → Privacy & Security → Location Services → Safari Websites లో అనుమతించండి.',
      locFail: 'మీ స్థానం దొరకలేదు. మళ్లీ ప్రయత్నించండి.', locNone: 'ఈ బ్రౌజర్‌లో స్థానం అందుబాటులో లేదు.',
      noSunTitle: 'ఈ రోజు సూర్యోదయం లేదు', noSunBody: 'ఈ అక్షాంశంలో ఈ రోజు సూర్యుడు ఉదయించడు, అస్తమించడు.',
      nInMin: 'ఉత్తమ కాలం {m} నిమిషాల్లో మొదలవుతుంది · {range}', nNow: 'ఉత్తమ కాలం ఇప్పుడు మొదలైంది · {t} లోపు అర్ఘ్యం',
      nTestBody: 'నోటిఫికేషన్లు పనిచేస్తున్నాయి. ప్రతి ఉత్తమ కాలానికి 30, 15, 0 నిమిషాల ముందు గుర్తు చేస్తాం.',
      icsDesc: 'ఉత్తమ కాలం {range}.\nప్రాయశ్చిత్త అర్ఘ్యం {t} లోపు.\n{rule}',
      icsIn: '{name} — {m} నిమిషాల్లో', icsNow: '{name} — ఉత్తమ కాలం మొదలు',
      instTitle: "హోమ్ స్క్రీన్‌కు జోడించండి",
      instIntro: "హోమ్ స్క్రీన్ నుండి తెరిచినప్పుడే నోటిఫికేషన్లు పనిచేస్తాయి. Safari లో కొన్ని ట్యాప్‌లు చాలు.",
      instStep: "దశ {n} / {total}",
      instS1Ios27: "అడ్రస్ బార్‌లో <b>≡</b>, తర్వాత <b>Share</b> ట్యాప్ చేయండి",
      instS1New: "<b>•••</b>, తర్వాత <b>Share</b> ట్యాప్ చేయండి",
      instS1Old: "టూల్‌బార్‌లో <b>Share</b> ట్యాప్ చేయండి",
      instS2: "<b>Add to Home Screen</b> ట్యాప్ చేయండి (లేకపోతే <b>View More</b>)",
      instS3New: "<b>Open as Web App</b> ఆన్‌లో ఉంచి, <b>Add</b> ట్యాప్ చేయండి",
      instS3Old: "<b>Add</b> ట్యాప్ చేయండి",
      instS4: "హోమ్ స్క్రీన్ నుండి <b>Sandhyā</b> తెరవండి",
      instNext: "తదుపరి",
      instBack: "వెనుకకు",
      instDone: "పూర్తయింది",
      instSkip: "ప్రస్తుతానికి Safari లోనే కొనసాగించండి",
      instAllSet: "అంతా సిద్ధం. హోమ్ స్క్రీన్ నుండి Sandhyā ను తెరవండి — ఈ Safari ట్యాబ్‌ను మూసివేయవచ్చు.",
      // Android (Chrome) only; iOS keeps the keys above.
      aInstBtn: "ఇన్‌స్టాల్",
      aInstTitle: "Sandhyā ను ఇన్‌స్టాల్ చేయండి",
      aInstIntro: "ఇన్‌స్టాల్ చేస్తే సొంత ఐకాన్‌తో పూర్తి స్క్రీన్‌లో తెరుచుకుంటుంది. రిమైండర్లు రెండు విధాలా పనిచేస్తాయి.",
      aInstNow: "ఇప్పుడే ఇన్‌స్టాల్ చేయండి",
      aInstS1: "Chrome పై కుడి మూలలో <b>⋮</b> ట్యాప్ చేయండి",
      aInstS1Other: "బ్రౌజర్ మెనూ (<b>⋮</b> లేదా <b>≡</b>) తెరవండి",
      aInstS2: "<b>Add to home screen</b> (లేదా <b>Install app</b>) ట్యాప్ చేయండి",
      aInstS2Other: "<b>Add to home screen</b>, <b>Install</b> లేదా <b>Add page to → Home screen</b> ట్యాప్ చేయండి",
      aInstS3: "<b>Install</b> ట్యాప్ చేయండి",
      aInstS4: "హోమ్ స్క్రీన్ లేదా యాప్ జాబితా నుండి <b>Sandhyā</b> తెరవండి",
      aInstSkip: "ఇప్పుడు వద్దు",
      aInstAllSet: "అంతా సిద్ధం. హోమ్ స్క్రీన్ నుండి Sandhyā ను తెరవండి — ఈ ట్యాబ్‌ను మూసివేయవచ్చు.",
      aBanner: "Sandhyā ను యాప్‌గా ఇన్‌స్టాల్ చేయండి: సొంత ఐకాన్, పూర్తి స్క్రీన్.",
      aPushUnsupported: "ఈ బ్రౌజర్ వెబ్ నోటిఫికేషన్లకు మద్దతు ఇవ్వదు. ఈ పేజీని Chrome లో తెరవండి.",
      aPushDenied: "ఈ సైట్‌కు నోటిఫికేషన్లు బ్లాక్ చేయబడ్డాయి. Chrome లో అనుమతించండి: ⋮ → Settings → Site settings → Notifications.",
      aAutoNote: "“ఆటో” మీ భాషలోని సాధారణ సమయ విధానాన్ని అనుసరిస్తుంది — Android 24-గంటల సెట్టింగ్‌ను బ్రౌజర్లు చదవలేవు. తప్పుగా కనిపిస్తే 12-గంటలు లేదా 24-గంటలు ఎంచుకోండి.",
      aLocDenied: "స్థాన అనుమతి నిరాకరించబడింది. Chrome లో అనుమతించండి: ⋮ → Settings → Site settings → Location; Android లో Location ఆన్‌లో ఉందో కూడా చూడండి.",
      aCalNote: "ఆఫ్‌లైన్ ప్రత్యామ్నాయం: అవే అలర్ట్‌లతో 60 రోజుల ఈవెంట్ల ఫైల్. Android లో Google Calendar దీన్ని తెరవదు — calendar.google.com లో (Settings → Import & export) ఇంపోర్ట్ చేయండి, లేదా వేరే క్యాలెండర్ యాప్‌లో తెరవండి.",
      // Galaxy Watch / Wear OS app only (wear/).
      wExact: "ఖచ్చితమైన అలారాలను అనుమతించండి",
      wExactNote: "ఇది లేకపోతే రిమైండర్లు కొన్ని నిమిషాలు ఆలస్యంగా రావచ్చు.",
      wNotifDenied: "Sandhyā కు నోటిఫికేషన్లు ఆఫ్‌లో ఉన్నాయి. వాచ్ Settings → Notifications లో ఆన్ చేయండి.",
      wDoubleNote: "ఫోన్ రిమైండర్లు కూడా ఈ వాచ్‌కు వస్తే, Galaxy Wearable → Notifications లో Sandhyā (లేదా Chrome) ఆఫ్ చేయండి; అప్పుడు ప్రతి రిమైండర్ ఒక్కసారే వైబ్రేట్ అవుతుంది.",
      wAutoNote: "“ఆటో” వాచ్ 24-గంటల సెట్టింగ్‌ను అనుసరిస్తుంది.",
    },
    kn: {
      now: 'ಈಗ', settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು', next: 'ಮುಂದಿನದು', nextTomorrow: 'ಮುಂದಿನದು · ನಾಳೆ', uttamaNow: 'ಉತ್ತಮ ಕಾಲ · ಈಗ', left: 'ಬಾಕಿ',
      offerBefore: '<b>{t}</b> ಒಳಗೆ ಅರ್ಘ್ಯ ನೀಡಿ', uttamaRange: 'ಉತ್ತಮ ಕಾಲ <b>{range}</b>',
      late: '<b>{name}</b> ಕಾಲಾತೀತವಾಗಿದೆ. <b>{t}</b> ಒಳಗೆ ಪ್ರಾಯಶ್ಚಿತ್ತ ಅರ್ಘ್ಯ ನೀಡಿ ({left} ಬಾಕಿ).',
      today: 'ಇಂದು', prayBy: 'ಪ್ರಾಯಶ್ಚಿತ್ತ ಅರ್ಘ್ಯ {t} ಒಳಗೆ',
      sunrise: 'ಸೂರ್ಯೋದಯ', noon: 'ಮಧ್ಯಾಹ್ನ', sunset: 'ಸೂರ್ಯಾಸ್ತ',
      notifications: 'ಅಧಿಸೂಚನೆಗಳು', turnOn: 'ಅಧಿಸೂಚನೆಗಳನ್ನು ಆನ್ ಮಾಡಿ', turnOff: 'ಅಧಿಸೂಚನೆಗಳನ್ನು ಆಫ್ ಮಾಡಿ',
      test: 'ಪರೀಕ್ಷಾ ಅಧಿಸೂಚನೆ ಕಳುಹಿಸಿ', sending: 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…', sent: 'ಕಳುಹಿಸಲಾಗಿದೆ — ಅಧಿಸೂಚನೆಗಳನ್ನು ನೋಡಿ', failed: 'ವಿಫಲವಾಗಿದೆ',
      pushOn: 'ಆನ್ ಆಗಿದೆ. ಪ್ರತಿ ಉತ್ತಮ ಕಾಲಕ್ಕೆ 30, 15, 0 ನಿಮಿಷ ಮೊದಲು ಅಧಿಸೂಚನೆ ಬರುತ್ತದೆ — ಆ್ಯಪ್ ಮುಚ್ಚಿದ್ದರೂ.',
      pushOff: 'ಪ್ರತಿ ಉತ್ತಮ ಕಾಲಕ್ಕೆ 30, 15, 0 ನಿಮಿಷ ಮೊದಲು ಜ್ಞಾಪನೆ — ಆ್ಯಪ್ ಮುಚ್ಚಿದ್ದರೂ.',
      pushInstall: 'iPhone ನಲ್ಲಿ ಮೊದಲು ಈ ಪುಟವನ್ನು ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ಗೆ ಸೇರಿಸಿ: <b>Share → Add to Home Screen</b>, ನಂತರ ಅಲ್ಲಿಂದ ತೆರೆಯಿರಿ.',
      pushUnsupported: 'ಈ ಸಾಧನ ವೆಬ್ ಅಧಿಸೂಚನೆಗಳನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ (iOS 16.4 ಅಥವಾ ಹೊಸದು ಬೇಕು).',
      pushDenied: 'ಈ ಆ್ಯಪ್‌ನ ಅಧಿಸೂಚನೆಗಳು ಆಫ್ ಆಗಿವೆ. Settings → Notifications → Sandhyā ನಲ್ಲಿ ಆನ್ ಮಾಡಿ.',
      serverDown: 'ಅಧಿಸೂಚನೆ ಸರ್ವರ್ ಸಿಗುತ್ತಿಲ್ಲ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
      pushError: 'ಅಧಿಸೂಚನೆಗಳನ್ನು ಆನ್ ಮಾಡಲಾಗಲಿಲ್ಲ.',
      timeFormat: 'ಸಮಯ ಸ್ವರೂಪ', auto: 'ಸ್ವಯಂ', h12: '12-ಗಂಟೆ', h24: '24-ಗಂಟೆ',
      autoNote: '“ಸ್ವಯಂ” ನಿಮ್ಮ ಸಾಧನದ ಪ್ರದೇಶ ಸೆಟ್ಟಿಂಗ್ ಅನ್ನು ಅನುಸರಿಸುತ್ತದೆ.', language: 'ಭಾಷೆ',
      calendar: 'ಕ್ಯಾಲೆಂಡರ್', calAdd: 'ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಜ್ಞಾಪನೆಗಳನ್ನು ಸೇರಿಸಿ',
      calNote: 'ಆಫ್‌ಲೈನ್ ಪರ್ಯಾಯ: ಅದೇ ಎಚ್ಚರಿಕೆಗಳೊಂದಿಗೆ 60 ದಿನಗಳ ಕ್ಯಾಲೆಂಡರ್ ಘಟನೆಗಳು.',
      calMoved: 'ಘಟನೆಗಳನ್ನು ಸೇರಿಸಿದ ನಂತರ ನಿಮ್ಮ ಸ್ಥಳ ಬದಲಾಗಿದೆ — ಈ ಸ್ಥಳಕ್ಕೆ ಮತ್ತೆ ಸೇರಿಸಿ.',
      calRunsOut: 'ಕ್ಯಾಲೆಂಡರ್ ಘಟನೆಗಳು {d} ರಂದು ಮುಗಿಯುತ್ತವೆ — ಮುಂದಿನ ಗುಚ್ಛ ಸೇರಿಸಿ.',
      calRunsOutNow: 'ಕ್ಯಾಲೆಂಡರ್ ಘಟನೆಗಳು ಮುಗಿದಿವೆ — ಮುಂದಿನ ಗುಚ್ಛ ಸೇರಿಸಿ.',
      calAdded: '{d} ವರೆಗೆ ಕ್ಯಾಲೆಂಡರ್ ಘಟನೆಗಳನ್ನು ಸೇರಿಸಲಾಗಿದೆ.',
      footer: '1 ಘಟಿಕಾ = 24 ನಿಮಿಷ · ಶ್ರೀವೈಷ್ಣವ ಆಹ್ನಿಕದ ಪ್ರಕಾರ ಉತ್ತಮ ಕಾಲ<br>ಸಮಯಗಳು ನಿಮ್ಮ ಸ್ಥಳದ ಸ್ಥಳೀಯ ಸೌರ ಸಮಯಗಳು.',
      whereTitle: 'ನೀವು ಎಲ್ಲಿದ್ದೀರಿ?',
      whereBody: 'ಸೂರ್ಯೋದಯ, ಮಧ್ಯಾಹ್ನ ಮತ್ತು ಸೂರ್ಯಾಸ್ತವನ್ನು ನಿಮ್ಮ ಸ್ಥಳದಿಂದ ಲೆಕ್ಕ ಹಾಕಲಾಗುತ್ತದೆ, ಆದ್ದರಿಂದ ನೀವು ಎಲ್ಲಿದ್ದರೂ ಸಮಯಗಳು ಸರಿಯಾಗಿರುತ್ತವೆ.',
      useLoc: 'ನನ್ನ ಸ್ಥಳ ಬಳಸಿ', locating: 'ಸ್ಥಳ ಹುಡುಕಲಾಗುತ್ತಿದೆ…',
      locDenied: 'ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. Settings → Privacy & Security → Location Services → Safari Websites ನಲ್ಲಿ ಅನುಮತಿಸಿ.',
      locFail: 'ನಿಮ್ಮ ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', locNone: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ.',
      noSunTitle: 'ಇಂದು ಸೂರ್ಯೋದಯವಿಲ್ಲ', noSunBody: 'ಈ ಅಕ್ಷಾಂಶದಲ್ಲಿ ಇಂದು ಸೂರ್ಯ ಉದಯಿಸುವುದೂ ಇಲ್ಲ, ಅಸ್ತಮಿಸುವುದೂ ಇಲ್ಲ.',
      nInMin: 'ಉತ್ತಮ ಕಾಲ {m} ನಿಮಿಷಗಳಲ್ಲಿ ಆರಂಭ · {range}', nNow: 'ಉತ್ತಮ ಕಾಲ ಈಗ ಆರಂಭ · {t} ಒಳಗೆ ಅರ್ಘ್ಯ',
      nTestBody: 'ಅಧಿಸೂಚನೆಗಳು ಕೆಲಸ ಮಾಡುತ್ತಿವೆ. ಪ್ರತಿ ಉತ್ತಮ ಕಾಲಕ್ಕೆ 30, 15, 0 ನಿಮಿಷ ಮೊದಲು ಜ್ಞಾಪಿಸಲಾಗುತ್ತದೆ.',
      icsDesc: 'ಉತ್ತಮ ಕಾಲ {range}.\nಪ್ರಾಯಶ್ಚಿತ್ತ ಅರ್ಘ್ಯ {t} ಒಳಗೆ.\n{rule}',
      icsIn: '{name} — {m} ನಿಮಿಷಗಳಲ್ಲಿ', icsNow: '{name} — ಉತ್ತಮ ಕಾಲ ಆರಂಭ',
      instTitle: "ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ಗೆ ಸೇರಿಸಿ",
      instIntro: "ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಿಂದ ತೆರೆದಾಗ ಮಾತ್ರ ಅಧಿಸೂಚನೆಗಳು ಕೆಲಸ ಮಾಡುತ್ತವೆ. Safari ನಲ್ಲಿ ಕೆಲವು ಟ್ಯಾಪ್‌ಗಳು ಸಾಕು.",
      instStep: "ಹಂತ {n} / {total}",
      instS1Ios27: "ವಿಳಾಸ ಪಟ್ಟಿಯಲ್ಲಿ <b>≡</b>, ನಂತರ <b>Share</b> ಟ್ಯಾಪ್ ಮಾಡಿ",
      instS1New: "<b>•••</b>, ನಂತರ <b>Share</b> ಟ್ಯಾಪ್ ಮಾಡಿ",
      instS1Old: "ಟೂಲ್‌ಬಾರ್‌ನಲ್ಲಿ <b>Share</b> ಟ್ಯಾಪ್ ಮಾಡಿ",
      instS2: "<b>Add to Home Screen</b> ಟ್ಯಾಪ್ ಮಾಡಿ (ಇಲ್ಲದಿದ್ದರೆ <b>View More</b>)",
      instS3New: "<b>Open as Web App</b> ಆನ್ ಇರಲಿ, ನಂತರ <b>Add</b> ಟ್ಯಾಪ್ ಮಾಡಿ",
      instS3Old: "<b>Add</b> ಟ್ಯಾಪ್ ಮಾಡಿ",
      instS4: "ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಿಂದ <b>Sandhyā</b> ತೆರೆಯಿರಿ",
      instNext: "ಮುಂದೆ",
      instBack: "ಹಿಂದೆ",
      instDone: "ಮುಗಿದಿದೆ",
      instSkip: "ಸದ್ಯಕ್ಕೆ Safari ನಲ್ಲೇ ಮುಂದುವರಿಸಿ",
      instAllSet: "ಎಲ್ಲವೂ ಸಿದ್ಧ. ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಿಂದ Sandhyā ತೆರೆಯಿರಿ — ಈ Safari ಟ್ಯಾಬ್ ಮುಚ್ಚಬಹುದು.",
      // Android (Chrome) only; iOS keeps the keys above.
      aInstBtn: "ಇನ್‌ಸ್ಟಾಲ್",
      aInstTitle: "Sandhyā ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ",
      aInstIntro: "ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿದರೆ ಸ್ವಂತ ಐಕಾನ್‌ನೊಂದಿಗೆ ಪೂರ್ಣ ಪರದೆಯಲ್ಲಿ ತೆರೆಯುತ್ತದೆ. ಜ್ಞಾಪನೆಗಳು ಎರಡೂ ರೀತಿಯಲ್ಲಿ ಕೆಲಸ ಮಾಡುತ್ತವೆ.",
      aInstNow: "ಈಗಲೇ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ",
      aInstS1: "Chrome ನ ಮೇಲಿನ ಬಲ ಮೂಲೆಯಲ್ಲಿ <b>⋮</b> ಟ್ಯಾಪ್ ಮಾಡಿ",
      aInstS1Other: "ಬ್ರೌಸರ್ ಮೆನು (<b>⋮</b> ಅಥವಾ <b>≡</b>) ತೆರೆಯಿರಿ",
      aInstS2: "<b>Add to home screen</b> (ಅಥವಾ <b>Install app</b>) ಟ್ಯಾಪ್ ಮಾಡಿ",
      aInstS2Other: "<b>Add to home screen</b>, <b>Install</b> ಅಥವಾ <b>Add page to → Home screen</b> ಟ್ಯಾಪ್ ಮಾಡಿ",
      aInstS3: "<b>Install</b> ಟ್ಯಾಪ್ ಮಾಡಿ",
      aInstS4: "ಹೋಮ್ ಸ್ಕ್ರೀನ್ ಅಥವಾ ಆ್ಯಪ್ ಪಟ್ಟಿಯಿಂದ <b>Sandhyā</b> ತೆರೆಯಿರಿ",
      aInstSkip: "ಈಗ ಬೇಡ",
      aInstAllSet: "ಎಲ್ಲವೂ ಸಿದ್ಧ. ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಿಂದ Sandhyā ತೆರೆಯಿರಿ — ಈ ಟ್ಯಾಬ್ ಮುಚ್ಚಬಹುದು.",
      aBanner: "Sandhyā ಅನ್ನು ಆ್ಯಪ್ ಆಗಿ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ: ಸ್ವಂತ ಐಕಾನ್, ಪೂರ್ಣ ಪರದೆ.",
      aPushUnsupported: "ಈ ಬ್ರೌಸರ್ ವೆಬ್ ಅಧಿಸೂಚನೆಗಳನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ. ಈ ಪುಟವನ್ನು Chrome ನಲ್ಲಿ ತೆರೆಯಿರಿ.",
      aPushDenied: "ಈ ಸೈಟ್‌ನ ಅಧಿಸೂಚನೆಗಳನ್ನು ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. Chrome ನಲ್ಲಿ ಅನುಮತಿಸಿ: ⋮ → Settings → Site settings → Notifications.",
      aAutoNote: "“ಸ್ವಯಂ” ನಿಮ್ಮ ಭಾಷೆಯ ಸಾಮಾನ್ಯ ಸಮಯ ಪದ್ಧತಿಯನ್ನು ಅನುಸರಿಸುತ್ತದೆ — Android ನ 24-ಗಂಟೆ ಸೆಟ್ಟಿಂಗ್ ಅನ್ನು ಬ್ರೌಸರ್‌ಗಳು ಓದಲಾರವು. ತಪ್ಪಾಗಿ ಕಂಡರೆ 12-ಗಂಟೆ ಅಥವಾ 24-ಗಂಟೆ ಆಯ್ಕೆಮಾಡಿ.",
      aLocDenied: "ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. Chrome ನಲ್ಲಿ ಅನುಮತಿಸಿ: ⋮ → Settings → Site settings → Location; Android ನಲ್ಲಿ Location ಆನ್ ಇದೆಯೇ ಎಂದೂ ನೋಡಿ.",
      aCalNote: "ಆಫ್‌ಲೈನ್ ಪರ್ಯಾಯ: ಅದೇ ಎಚ್ಚರಿಕೆಗಳೊಂದಿಗೆ 60 ದಿನಗಳ ಘಟನೆಗಳ ಫೈಲ್. Android ನಲ್ಲಿ Google Calendar ಇದನ್ನು ತೆರೆಯುವುದಿಲ್ಲ — calendar.google.com ನಲ್ಲಿ (Settings → Import & export) ಆಮದು ಮಾಡಿ, ಅಥವಾ ಬೇರೆ ಕ್ಯಾಲೆಂಡರ್ ಆ್ಯಪ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ.",
      // Galaxy Watch / Wear OS app only (wear/).
      wExact: "ನಿಖರ ಅಲಾರಂಗಳನ್ನು ಅನುಮತಿಸಿ",
      wExactNote: "ಇದಿಲ್ಲದಿದ್ದರೆ ಜ್ಞಾಪನೆಗಳು ಕೆಲವು ನಿಮಿಷ ತಡವಾಗಿ ಬರಬಹುದು.",
      wNotifDenied: "Sandhyā ಅಧಿಸೂಚನೆಗಳು ಆಫ್ ಆಗಿವೆ. ವಾಚ್‌ನ Settings → Notifications ನಲ್ಲಿ ಆನ್ ಮಾಡಿ.",
      wDoubleNote: "ಫೋನ್‌ನ ಜ್ಞಾಪನೆಗಳೂ ಈ ವಾಚ್‌ಗೆ ಬಂದರೆ, Galaxy Wearable → Notifications ನಲ್ಲಿ Sandhyā (ಅಥವಾ Chrome) ಆಫ್ ಮಾಡಿ; ಆಗ ಪ್ರತಿ ಜ್ಞಾಪನೆ ಒಮ್ಮೆ ಮಾತ್ರ ಕಂಪಿಸುತ್ತದೆ.",
      wAutoNote: "“ಸ್ವಯಂ” ವಾಚ್‌ನ 24-ಗಂಟೆ ಸೆಟ್ಟಿಂಗ್ ಅನ್ನು ಅನುಸರಿಸುತ್ತದೆ.",
    },
    ml: {
      now: 'ഇപ്പോൾ', settings: 'ക്രമീകരണങ്ങൾ', next: 'അടുത്തത്', nextTomorrow: 'അടുത്തത് · നാളെ', uttamaNow: 'ഉത്തമകാലം · ഇപ്പോൾ', left: 'ബാക്കി',
      offerBefore: '<b>{t}</b>-നു മുമ്പ് അർഘ്യം നൽകുക', uttamaRange: 'ഉത്തമകാലം <b>{range}</b>',
      late: '<b>{name}</b> കാലാതീതമായി. <b>{t}</b>-നു മുമ്പ് പ്രായശ്ചിത്താർഘ്യം നൽകുക ({left} ബാക്കി).',
      today: 'ഇന്ന്', prayBy: 'പ്രായശ്ചിത്താർഘ്യം {t} വരെ',
      sunrise: 'സൂര്യോദയം', noon: 'നട്ടുച്ച', sunset: 'സൂര്യാസ്തമയം',
      notifications: 'അറിയിപ്പുകൾ', turnOn: 'അറിയിപ്പുകൾ ഓണാക്കുക', turnOff: 'അറിയിപ്പുകൾ ഓഫാക്കുക',
      test: 'പരീക്ഷണ അറിയിപ്പ് അയയ്ക്കുക', sending: 'അയയ്ക്കുന്നു…', sent: 'അയച്ചു — അറിയിപ്പുകൾ നോക്കുക', failed: 'പരാജയപ്പെട്ടു',
      pushOn: 'ഓണാണ്. ഓരോ ഉത്തമകാലത്തിനും 30, 15, 0 മിനിറ്റ് മുമ്പ് അറിയിപ്പ് വരും — ആപ്പ് അടച്ചിരുന്നാലും.',
      pushOff: 'ഓരോ ഉത്തമകാലത്തിനും 30, 15, 0 മിനിറ്റ് മുമ്പ് ഓർമ്മപ്പെടുത്തൽ — ആപ്പ് അടച്ചിരുന്നാലും.',
      pushInstall: 'iPhone-ൽ ആദ്യം ഈ പേജ് ഹോം സ്ക്രീനിൽ ചേർക്കുക: <b>Share → Add to Home Screen</b>, തുടർന്ന് അവിടെനിന്ന് തുറക്കുക.',
      pushUnsupported: 'ഈ ഉപകരണം വെബ് അറിയിപ്പുകൾ പിന്തുണയ്ക്കുന്നില്ല (iOS 16.4 അല്ലെങ്കിൽ പുതിയത് വേണം).',
      pushDenied: 'ഈ ആപ്പിന്റെ അറിയിപ്പുകൾ ഓഫാണ്. Settings → Notifications → Sandhyā-ൽ ഓണാക്കുക.',
      serverDown: 'അറിയിപ്പ് സെർവർ ലഭ്യമല്ല. അല്പസമയം കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.',
      pushError: 'അറിയിപ്പുകൾ ഓണാക്കാൻ കഴിഞ്ഞില്ല.',
      timeFormat: 'സമയ ഫോർമാറ്റ്', auto: 'സ്വയമേവ', h12: '12-മണിക്കൂർ', h24: '24-മണിക്കൂർ',
      autoNote: '“സ്വയമേവ” നിങ്ങളുടെ ഉപകരണത്തിന്റെ പ്രദേശ ക്രമീകരണം പിന്തുടരുന്നു.', language: 'ഭാഷ',
      calendar: 'കലണ്ടർ', calAdd: 'കലണ്ടറിൽ ഓർമ്മപ്പെടുത്തലുകൾ ചേർക്കുക',
      calNote: 'ഓഫ്‌ലൈൻ ബദൽ: അതേ അലേർട്ടുകളോടെ 60 ദിവസത്തെ കലണ്ടർ ഇവന്റുകൾ.',
      calMoved: 'ഇവന്റുകൾ ചേർത്ത ശേഷം നിങ്ങളുടെ സ്ഥലം മാറി — ഈ സ്ഥലത്തിനായി വീണ്ടും ചേർക്കുക.',
      calRunsOut: 'കലണ്ടർ ഇവന്റുകൾ {d}-ന് അവസാനിക്കും — അടുത്ത ബാച്ച് ചേർക്കുക.',
      calRunsOutNow: 'കലണ്ടർ ഇവന്റുകൾ അവസാനിച്ചു — അടുത്ത ബാച്ച് ചേർക്കുക.',
      calAdded: '{d} വരെ കലണ്ടർ ഇവന്റുകൾ ചേർത്തു.',
      footer: '1 ഘടിക = 24 മിനിറ്റ് · ശ്രീവൈഷ്ണവ ആഹ്നികപ്രകാരം ഉത്തമകാലം<br>സമയങ്ങൾ നിങ്ങളുടെ സ്ഥലത്തെ പ്രാദേശിക സൗരസമയങ്ങളാണ്.',
      whereTitle: 'നിങ്ങൾ എവിടെയാണ്?',
      whereBody: 'സൂര്യോദയം, നട്ടുച്ച, സൂര്യാസ്തമയം എന്നിവ നിങ്ങളുടെ സ്ഥലം അനുസരിച്ചാണ് കണക്കാക്കുന്നത്; അതിനാൽ എവിടെയായിരുന്നാലും സമയങ്ങൾ ശരിയായിരിക്കും.',
      useLoc: 'എന്റെ സ്ഥലം ഉപയോഗിക്കുക', locating: 'സ്ഥലം കണ്ടെത്തുന്നു…',
      locDenied: 'സ്ഥല അനുമതി നിരസിച്ചു. Settings → Privacy & Security → Location Services → Safari Websites-ൽ അനുവദിക്കുക.',
      locFail: 'സ്ഥലം കണ്ടെത്താനായില്ല. വീണ്ടും ശ്രമിക്കുക.', locNone: 'ഈ ബ്രൗസറിൽ സ്ഥലം ലഭ്യമല്ല.',
      noSunTitle: 'ഇന്ന് സൂര്യോദയമില്ല', noSunBody: 'ഈ അക്ഷാംശത്തിൽ ഇന്ന് സൂര്യൻ ഉദിക്കുകയോ അസ്തമിക്കുകയോ ഇല്ല.',
      nInMin: 'ഉത്തമകാലം {m} മിനിറ്റിനുള്ളിൽ ആരംഭിക്കും · {range}', nNow: 'ഉത്തമകാലം ഇപ്പോൾ ആരംഭിക്കുന്നു · {t}-നു മുമ്പ് അർഘ്യം',
      nTestBody: 'അറിയിപ്പുകൾ പ്രവർത്തിക്കുന്നു. ഓരോ ഉത്തമകാലത്തിനും 30, 15, 0 മിനിറ്റ് മുമ്പ് ഓർമ്മിപ്പിക്കും.',
      icsDesc: 'ഉത്തമകാലം {range}.\nപ്രായശ്ചിത്താർഘ്യം {t} വരെ.\n{rule}',
      icsIn: '{name} — {m} മിനിറ്റിനുള്ളിൽ', icsNow: '{name} — ഉത്തമകാലം ആരംഭിക്കുന്നു',
      instTitle: "ഹോം സ്ക്രീനിൽ ചേർക്കുക",
      instIntro: "ഹോം സ്ക്രീനിൽ നിന്ന് തുറക്കുമ്പോൾ മാത്രമേ അറിയിപ്പുകൾ പ്രവർത്തിക്കൂ. Safari-ൽ ഏതാനും ടാപ്പുകൾ മതി.",
      instStep: "ഘട്ടം {n} / {total}",
      instS1Ios27: "വിലാസ ബാറിലെ <b>≡</b>, തുടർന്ന് <b>Share</b> ടാപ്പ് ചെയ്യുക",
      instS1New: "<b>•••</b>, തുടർന്ന് <b>Share</b> ടാപ്പ് ചെയ്യുക",
      instS1Old: "ടൂൾബാറിലെ <b>Share</b> ടാപ്പ് ചെയ്യുക",
      instS2: "<b>Add to Home Screen</b> ടാപ്പ് ചെയ്യുക (ഇല്ലെങ്കിൽ <b>View More</b>)",
      instS3New: "<b>Open as Web App</b> ഓണാക്കി വെച്ച്, <b>Add</b> ടാപ്പ് ചെയ്യുക",
      instS3Old: "<b>Add</b> ടാപ്പ് ചെയ്യുക",
      instS4: "ഹോം സ്ക്രീനിൽ നിന്ന് <b>Sandhyā</b> തുറക്കുക",
      instNext: "അടുത്തത്",
      instBack: "പിന്നിലേക്ക്",
      instDone: "പൂർത്തിയായി",
      instSkip: "ഇപ്പോൾ Safari-ൽ തന്നെ തുടരുക",
      instAllSet: "എല്ലാം തയ്യാർ. ഹോം സ്ക്രീനിൽ നിന്ന് Sandhyā തുറക്കുക — ഈ Safari ടാബ് അടയ്ക്കാം.",
      // Android (Chrome) only; iOS keeps the keys above.
      aInstBtn: "ഇൻസ്റ്റാൾ",
      aInstTitle: "Sandhyā ഇൻസ്റ്റാൾ ചെയ്യുക",
      aInstIntro: "ഇൻസ്റ്റാൾ ചെയ്താൽ സ്വന്തം ഐക്കണോടെ പൂർണ്ണ സ്ക്രീനിൽ തുറക്കും. ഓർമ്മപ്പെടുത്തലുകൾ രണ്ടു രീതിയിലും പ്രവർത്തിക്കും.",
      aInstNow: "ഇപ്പോൾ ഇൻസ്റ്റാൾ ചെയ്യുക",
      aInstS1: "Chrome-ന്റെ മുകളിൽ വലത് കോണിലെ <b>⋮</b> ടാപ്പ് ചെയ്യുക",
      aInstS1Other: "ബ്രൗസർ മെനു (<b>⋮</b> അല്ലെങ്കിൽ <b>≡</b>) തുറക്കുക",
      aInstS2: "<b>Add to home screen</b> (അല്ലെങ്കിൽ <b>Install app</b>) ടാപ്പ് ചെയ്യുക",
      aInstS2Other: "<b>Add to home screen</b>, <b>Install</b> അല്ലെങ്കിൽ <b>Add page to → Home screen</b> ടാപ്പ് ചെയ്യുക",
      aInstS3: "<b>Install</b> ടാപ്പ് ചെയ്യുക",
      aInstS4: "ഹോം സ്ക്രീനിൽ നിന്നോ ആപ്പ് പട്ടികയിൽ നിന്നോ <b>Sandhyā</b> തുറക്കുക",
      aInstSkip: "ഇപ്പോൾ വേണ്ട",
      aInstAllSet: "എല്ലാം തയ്യാർ. ഹോം സ്ക്രീനിൽ നിന്ന് Sandhyā തുറക്കുക — ഈ ടാബ് അടയ്ക്കാം.",
      aBanner: "Sandhyā ആപ്പായി ഇൻസ്റ്റാൾ ചെയ്യുക: സ്വന്തം ഐക്കൺ, പൂർണ്ണ സ്ക്രീൻ.",
      aPushUnsupported: "ഈ ബ്രൗസർ വെബ് അറിയിപ്പുകൾ പിന്തുണയ്ക്കുന്നില്ല. ഈ പേജ് Chrome-ൽ തുറക്കുക.",
      aPushDenied: "ഈ സൈറ്റിന്റെ അറിയിപ്പുകൾ തടഞ്ഞിരിക്കുന്നു. Chrome-ൽ അനുവദിക്കുക: ⋮ → Settings → Site settings → Notifications.",
      aAutoNote: "“സ്വയമേവ” നിങ്ങളുടെ ഭാഷയിലെ സാധാരണ സമയരീതി പിന്തുടരുന്നു — Android-ന്റെ 24-മണിക്കൂർ ക്രമീകരണം ബ്രൗസറുകൾക്ക് വായിക്കാനാവില്ല. തെറ്റായി തോന്നിയാൽ 12-മണിക്കൂർ അല്ലെങ്കിൽ 24-മണിക്കൂർ തിരഞ്ഞെടുക്കുക.",
      aLocDenied: "സ്ഥല അനുമതി നിരസിച്ചു. Chrome-ൽ അനുവദിക്കുക: ⋮ → Settings → Site settings → Location; Android-ൽ Location ഓണാണോ എന്നും നോക്കുക.",
      aCalNote: "ഓഫ്‌ലൈൻ ബദൽ: അതേ അലേർട്ടുകളോടെ 60 ദിവസത്തെ ഇവന്റുകളുടെ ഫയൽ. Android-ലെ Google Calendar ഇത് തുറക്കില്ല — calendar.google.com-ൽ (Settings → Import & export) ഇംപോർട്ട് ചെയ്യുക, അല്ലെങ്കിൽ മറ്റൊരു കലണ്ടർ ആപ്പിൽ തുറക്കുക.",
      // Galaxy Watch / Wear OS app only (wear/).
      wExact: "കൃത്യമായ അലാറങ്ങൾ അനുവദിക്കുക",
      wExactNote: "ഇതില്ലെങ്കിൽ ഓർമ്മപ്പെടുത്തലുകൾ ഏതാനും മിനിറ്റ് വൈകി വന്നേക്കാം.",
      wNotifDenied: "Sandhyā-യുടെ അറിയിപ്പുകൾ ഓഫാണ്. വാച്ചിന്റെ Settings → Notifications-ൽ ഓണാക്കുക.",
      wDoubleNote: "ഫോണിലെ ഓർമ്മപ്പെടുത്തലുകളും ഈ വാച്ചിൽ എത്തുന്നുണ്ടെങ്കിൽ, Galaxy Wearable → Notifications-ൽ Sandhyā (അല്ലെങ്കിൽ Chrome) ഓഫാക്കുക; അപ്പോൾ ഓരോ ഓർമ്മപ്പെടുത്തലും ഒരിക്കൽ മാത്രം വൈബ്രേറ്റ് ചെയ്യും.",
      wAutoNote: "“സ്വയമേവ” വാച്ചിന്റെ 24-മണിക്കൂർ ക്രമീകരണം പിന്തുടരുന്നു.",
    },
  };

  const SA_WEEKDAYS = ['भानुवासरः', 'इन्दुवासरः', 'भौमवासरः', 'सौम्यवासरः', 'गुरुवासरः', 'भृगुवासरः', 'स्थिरवासरः'];

  function fill(code, s, vars) {
    const l = lang(code);
    s = s.replace(/\[\[(.+?)\]\]/g, (_, iast) => (l.script ? translit(iast, l.script, l.opts) : iast));
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s;
  }

  const I18N = {
    LANGS,
    lang,
    translit,
    /** Best default for a device: its own language if we have it, else English. */
    detect(navLangs) {
      for (const n of navLangs || []) {
        const c = String(n).slice(0, 2).toLowerCase();
        if (byCode[c]) return c;
      }
      return 'en';
    },
    t(code, key, vars) {
      const s = (STR[code] && STR[code][key]) || STR.en[key] || key;
      return fill(code, s, vars);
    },
    /** IAST source text (names, verses) in the language's script. */
    script(code, iast) {
      const l = lang(code);
      return l.script ? translit(iast, l.script, l.opts) : iast;
    },
    brand(code) { return I18N.script(code, BRAND); },
    sandhyaName(code, key) { return I18N.script(code, NAMES[key]); },
    rule(code, key) { return fill(code, (RULES[code] || RULES.en)[key]); },
    time(d, code, h12, timeZone) {
      const o = h12 ? { hour: 'numeric', minute: '2-digit', hour12: true } : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
      if (timeZone) o.timeZone = timeZone;
      const l = lang(code);
      const loc = l.locale || (typeof document === 'undefined' ? 'en-US' : []);
      return new Date(d).toLocaleTimeString(loc, o);
    },
    date(d, code, opts) {
      const l = lang(code);
      if (code === 'sa' && opts && opts.weekday) {
        return `${SA_WEEKDAYS[d.getDay()]}, ${d.toLocaleDateString(l.locale, { day: 'numeric', month: 'short' })}`;
      }
      return d.toLocaleDateString(l.locale || [], opts);
    },
  };

  global.I18N = I18N;
})(typeof self !== 'undefined' ? self : globalThis);
