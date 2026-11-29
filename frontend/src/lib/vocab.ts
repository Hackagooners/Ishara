export type SignDef = { gloss: string; ar: string; fr: string }

// Starter vocabulary for a short conversation (greeting, needs, health, directions).
// Each sign is taught in the app by recording samples; any sign can be added there too.
export const DEFAULT_SIGNS: SignDef[] = [
  { gloss: 'SALAM', ar: 'السلام', fr: 'bonjour' },
  { gloss: 'SHUKRAN', ar: 'شكرا', fr: 'merci' },
  { gloss: 'AFAK', ar: 'عافاك', fr: "s'il te plaît" },
  { gloss: 'IYYEH', ar: 'إيه', fr: 'oui' },
  { gloss: 'LA', ar: 'لا', fr: 'non' },
  { gloss: 'ANA', ar: 'أنا', fr: 'moi' },
  { gloss: 'NTA', ar: 'نتا', fr: 'toi' },
  { gloss: 'BGHIT', ar: 'بغيت', fr: 'je veux' },
  { gloss: 'MA', ar: 'الما', fr: "de l'eau" },
  { gloss: 'MAKLA', ar: 'الماكلة', fr: 'à manger' },
  { gloss: 'TBIB', ar: 'الطبيب', fr: 'médecin' },
  { gloss: 'FARMASIYA', ar: 'الفارماسيان', fr: 'pharmacie' },
  { gloss: 'MRID', ar: 'مريض', fr: 'malade' },
  { gloss: 'FIN', ar: 'فين', fr: 'où' },
  { gloss: 'CHHAL', ar: 'شحال', fr: 'combien' },
  { gloss: 'DABA', ar: 'دابا', fr: 'maintenant' },
  { gloss: 'AWNI', ar: 'عاوني', fr: 'aide-moi' },
  { gloss: 'MZYAN', ar: 'مزيان', fr: 'bien' },
]
