// Extra words people use for a template beyond its JSON name and keywords: Hinglish spellings,
// brand names, and pairs of words that only mean something together ("car" + "insurance").
// Keep entries generic; a phrase that needs its own entry to pass the corpus is a parser bug.

export type Synonym = { template: string; phrase: string; weight?: number };
export type CoOccurrence = { template: string; all: string[]; weight?: number };

const s = (template: string, list: string, weight = 3): Synonym[] =>
  list.split('|').map((phrase) => ({ template, phrase: phrase.trim(), weight }));

export const SYNONYMS: Synonym[] = [
  ...s(
    'dates.alarm',
    'alarm|wake me|wake up|jagana|jaga dena|jaga do|jagaana|utha dena|utha do|uthana|uthaana|alarm laga|alarm lagao|alarm set|अलार्म|जगाना|जगा देना|जगा दो|उठा देना|उठा दो|उठाना',
  ),
  ...s(
    'dates.birthday',
    'birthday|bday|janamdin|janmdin|janmadin|janam din|janm din|जन्मदिन|जनमदिन|बर्थडे|जन्म दिन',
  ),
  ...s(
    'dates.anniversary',
    'anniversary|saalgirah|salgirah|saalgira|shaadi ki saalgirah|शादी की सालगिरह|सालगिरह|एनिवर्सरी',
    4,
  ),
  ...s('dates.countdown', 'countdown|days left|kitne din|उलटी गिनती', 4),
  ...s('dates.countdown', 'wedding|shaadi|shadi|function|शादी', 2),
  ...s(
    'dates.exam',
    'exam|exams|test|paper|entrance|board exam|pariksha|imtihaan|imtihan|neet|jee|upsc|ssc|gate exam|परीक्षा|इम्तिहान|एग्जाम|पेपर',
  ),
  ...s(
    'dates.travel',
    'flight|train|bus|trip|journey|ticket|travel|yatra|safar|safer|vande bharat|rajdhani|यात्रा|सफर|फ्लाइट|ट्रेन|टिकट|बस',
  ),
  ...s('bills.credit_card', 'credit card|cc bill|card bill|card payment|क्रेडिट कार्ड|कार्ड का बिल', 4),
  ...s(
    'bills.rent',
    'rent|kiraya|kiraaya|kiraye|kiraye|ghar ka kiraya|house rent|flat rent|किराया|किराये|किराए',
  ),
  ...s(
    'bills.emi',
    'emi|loan emi|home loan|car loan|personal loan|kist|kisht|kishti|installment|instalment|ईएमआई|किस्त|लोन की किस्त',
    4,
  ),
  ...s('bills.sip', 'sip|mutual fund|mf|एसआईपी|म्यूचुअल फंड', 4),
  ...s(
    'bills.insurance_premium',
    'lic|premium|life insurance|term insurance|term plan|lic premium|एलआईसी|प्रीमियम|जीवन बीमा',
  ),
  ...s(
    'bills.electricity',
    'electricity|bijli|bijlee|light bill|current bill|power bill|bescom|msedcl|tata power|बिजली|लाइट का बिल|लाइट बिल',
    4,
  ),
  ...s(
    'bills.broadband',
    'broadband|wifi|wi-fi|internet|fibre|fiber|jiofiber|airtel xstream|act fibernet|वाईफाई|इंटरनेट|ब्रॉडबैंड',
    4,
  ),
  ...s(
    'bills.mobile_postpaid',
    'postpaid|phone bill|mobile bill|jio bill|airtel bill|vi bill|mobile recharge|phone recharge|फोन बिल|फोन का बिल|मोबाइल बिल|मोबाइल का बिल',
    4,
  ),
  ...s(
    'bills.ott_subscription',
    'netflix|hotstar|prime|प्राइम|amazon prime|prime video|spotify|youtube premium|zee5|sonyliv|jiocinema|ott|नेटफ्लिक्स|हॉटस्टार',
  ),
  ...s('bills.free_trial', 'free trial|trial|trial ends|trial khatam|ट्रायल|फ्री ट्रायल', 4),
  ...s(
    'bills.property_tax',
    'property tax|house tax|ghar ka tax|municipal tax|nagar nigam|municipality|mcd|प्रॉपर्टी टैक्स|हाउस टैक्स|गृह कर',
    5,
  ),
  ...s('bills.society_maintenance', 'maintenance|society maintenance|society|rwa|मेंटेनेंस|सोसाइटी'),
  ...s('documents.passport', 'passport|पासपोर्ट', 4),
  ...s('documents.driving_licence', 'driving licence|driving license|dl|driving|ड्राइविंग लाइसेंस|ड्राइविंग', 4),
  ...s('documents.vehicle_rc', 'rc|registration certificate|आरसी', 4),
  ...s('documents.visa', 'visa|वीजा|वीसा', 4),
  ...s(
    'documents.health_insurance',
    'health insurance|mediclaim|medical insurance|health policy|star health|family floater|स्वास्थ्य बीमा|हेल्थ इंश्योरेंस|मेडिक्लेम|हेल्थ पॉलिसी',
    5,
  ),
  ...s(
    'documents.licence_renewal',
    'domain|ssl|software licence|software license|antivirus|office 365|microsoft 365|website|hosting|डोमेन|एंटीवायरस',
    4,
  ),
  ...s(
    'documents.pan_aadhaar',
    'pan|aadhaar|aadhar|adhar|kyc|pan card|aadhaar card|pan aadhaar link|आधार|पैन|केवाईसी',
    4,
  ),
  ...s('home.ac_service', 'ac service|ac|air conditioner|ac servicing|एसी|एसी सर्विस', 4),
  ...s('home.chimney_cleaning', 'chimney|चिमनी', 5),
  ...s('home.gas_cylinder', 'gas|cylinder|lpg|gas booking|gas cylinder|सिलेंडर|गैस|सिलिंडर', 4),
  ...s('home.pest_control', 'pest control|pest|cockroach|termite|deemak|दीमक|पेस्ट कंट्रोल|कॉकरोच', 5),
  ...s(
    'home.water_purifier',
    'ro|purifier|ro filter|filter change|water filter|paani ka filter|pani ka filter|aquaguard|kent ro|livpure|पानी का फिल्टर|आरओ|प्यूरीफायर',
    4,
  ),
  ...s('home_help.cook', 'cook|maharaj|khana banane wali|khana banane wala|cook didi|कुक|खाना बनाने वाली', 4),
  ...s('home_help.driver', 'driver|ड्राइवर', 4),
  ...s(
    'home_help.maid',
    'maid|bai|kaamwali|kamwali|kaamwaali|house help|jhadu pocha|safai wali|कामवाली|बाई|झाड़ू पोछा',
    4,
  ),
  ...s('home_help.milk', 'milk|doodh|dudh|doodhwala|doodh wala|milkman|दूध|दूधवाला', 4),
  ...s('home_help.nanny', 'nanny|babysitter|ayah|आया दीदी', 4),
  ...s('home_help.newspaper', 'newspaper|paper wala|paperwala|akhbar|akhbaar|अखबार|पेपरवाला', 5),
  ...s('home_help.water_can', 'water can|bisleri|pani ki can|paani ki can|पानी की कैन|बिसलेरी', 5),
  ...s(
    'lent.money_lent',
    'lent|lend|gave|given|owes me|udhaar diya|udhar diya|udhaar diye|udhar diye|lene hai|lene hain|wapas lene|उधार दिए|उधार दिया|लेने हैं|लेने है',
    4,
  ),
  ...s('lent.money_lent', 'diya|diye|दिए|दिया|दिये', 2),
  ...s(
    'lent.money_borrowed',
    'borrowed|borrow|i owe|owe|took|udhaar liya|udhar liya|udhaar liye|udhar liye|lautana|lautane|lotana|wapas karna|wapas dena|dene hai|dene hain|repay|उधार लिए|उधार लिया|लौटाने|लौटाना|देने हैं|देने है',
    4,
  ),
  ...s('lent.money_borrowed', 'liya|liye|लिए|लिया|लिये', 2),
  ...s('tax.advance_tax', 'advance tax|अग्रिम कर|एडवांस टैक्स', 6),
  ...s('tax.fd_maturity', 'fd|fixed deposit|fd maturity|matures|maturity|एफडी', 4),
  ...s('tax.investment_proof', '80c|investment proof|tax proof|proof submission|tax saving proof', 6),
  ...s('tax.itr_due', 'itr|income tax return|tax return|itr filing|आईटीआर|रिटर्न', 5),
  ...s('vehicle.fastag', 'fastag|fast tag|toll|फास्टैग', 5),
  ...s(
    'vehicle.insurance',
    'car insurance|bike insurance|motor insurance|vehicle insurance|gaadi ka bima|gadi ka bima|गाड़ी का बीमा|कार का बीमा|बाइक का बीमा',
    5,
  ),
  ...s('vehicle.puc', 'puc|pollution|pollution certificate|प्रदूषण|पीयूसी', 5),
  ...s(
    'vehicle.service',
    'car service|bike service|servicing|gaadi ki service|oil change|ऑयल चेंज|गाड़ी की सर्विस|कार की सर्विस|बाइक की सर्विस',
    4,
  ),
];

const INSURANCE = 'insurance insurence bima beema बीमा इंश्योरेंस policy पॉलिसी';
const VEHICLE = [
  'car bike scooty scooter gaadi gadi gaddi vehicle motorcycle कार बाइक गाड़ी स्कूटी स्कूटर',
  // Common models people name instead of saying "car" or "bike".
  'activa jupiter splendor pulsar bullet enfield swift dzire baleno alto wagonr creta venue i10 i20',
  'nexon punch city amaze innova fortuner xuv700 thar scorpio ertiga brezza seltos',
].join(' ');
const BILL = 'bill bil बिल';

/** Each `all` entry is a space-separated list of alternatives; one of each must appear. */
export const CO_OCCURRENCES: CoOccurrence[] = [
  { template: 'vehicle.insurance', all: [INSURANCE, VEHICLE], weight: 6 },
  {
    template: 'documents.health_insurance',
    all: [INSURANCE, 'health medical mediclaim हेल्थ स्वास्थ्य मेडिकल parents family'],
    weight: 6,
  },
  {
    template: 'bills.insurance_premium',
    all: [INSURANCE, 'life term lic jeevan premium जीवन टर्म प्रीमियम एलआईसी'],
    weight: 5,
  },
  { template: 'vehicle.service', all: ['service servicing सर्विस', VEHICLE], weight: 6 },
  { template: 'home.ac_service', all: ['service servicing सर्विस', 'ac एसी'], weight: 6 },
  {
    template: 'documents.driving_licence',
    all: ['licence license लाइसेंस', 'driving dl gaadi ड्राइविंग'],
    weight: 6,
  },
  {
    template: 'bills.electricity',
    all: [BILL, 'bijli light electricity current power बिजली लाइट'],
    weight: 6,
  },
  {
    template: 'bills.mobile_postpaid',
    all: [BILL, 'phone mobile jio airtel vi postpaid फोन मोबाइल'],
    weight: 6,
  },
  { template: 'bills.credit_card', all: [BILL, 'card credit hdfc icici sbi axis amex कार्ड'], weight: 6 },
  { template: 'bills.broadband', all: [BILL, 'wifi internet broadband fiber fibre वाईफाई इंटरनेट'], weight: 6 },
  { template: 'lent.money_lent', all: ['ko को to', 'diye diya दिए दिया दिये gave'], weight: 3 },
  { template: 'lent.money_borrowed', all: ['se से from', 'liye liya लिए लिया लिये took borrowed'], weight: 3 },
  { template: 'lent.money_lent', all: ['udhaar udhar उधार', 'ko को'], weight: 2 },
  { template: 'lent.money_borrowed', all: ['udhaar udhar उधार', 'se से'], weight: 2 },
  { template: 'vehicle.puc', all: ['certificate सर्टिफिकेट', 'pollution प्रदूषण'], weight: 3 },
];
