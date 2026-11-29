import { createContext, useContext } from 'react'

export type Lang = 'fr' | 'ar'

const fr = {
  conversation: 'Conversation',
  teach: 'Apprendre les signes',
  loadingCamera: 'Démarrage de la caméra…',
  cameraError: "Caméra indisponible. Autorisez l'accès à la caméra.",
  noHand: 'Montrez une main',
  unknown: 'Signe inconnu',
  noSamples: "Aucun signe appris. Ouvrez « Apprendre les signes » pour en enregistrer.",
  flip: 'Changer de caméra',
  pick: 'Choisir un signe',
  clear: 'Effacer',
  undo: 'Retirer',
  say: 'Dire',
  saying: 'Traduction…',
  emptyGlosses: 'Les signes reconnus apparaissent ici',
  history: 'Historique',
  emptyHistory: 'Les messages apparaissent ici.',
  signer: 'Signeur',
  speaker: 'Interlocuteur',
  replay: 'Réécouter',
  settings: 'Réglages',
  server: 'Adresse du serveur',
  serverHint: 'Exemple : http://192.168.1.20:8787. Vide = même adresse que la page.',
  save: 'Enregistrer',
  close: 'Fermer',
  online: 'Serveur connecté',
  offline: 'Serveur injoignable',
  samples: 'exemples',
  record: 'Enregistrer 3 s',
  recording: 'Enregistrement…',
  getReady: 'Préparez le signe…',
  deleteSamples: 'Effacer les exemples',
  deleteSign: 'Supprimer le signe',
  addSign: 'Ajouter un signe',
  gloss: 'Identifiant (ex. KHOUYA)',
  darija: 'Darija (arabe)',
  french: 'Français',
  add: 'Ajouter',
  exportModel: 'Exporter',
  importModel: 'Importer',
  teachHelp:
    'Choisissez un signe, appuyez sur Enregistrer et faites le signe pendant 3 secondes en bougeant un peu la main. Faites 2–3 enregistrements par signe.',
  translateError: 'Traduction impossible',
}

const ar: typeof fr = {
  conversation: 'المحادثة',
  teach: 'تعليم الإشارات',
  loadingCamera: 'كنشعلو الكاميرا…',
  cameraError: 'الكاميرا ما خدماش. عطي الإذن للكاميرا.',
  noHand: 'وري يد وحدة',
  unknown: 'إشارة ما معروفاش',
  noSamples: 'ما كاين حتى إشارة متعلمة. حل « تعليم الإشارات » باش تسجل.',
  flip: 'بدل الكاميرا',
  pick: 'ختار إشارة',
  clear: 'مسح',
  undo: 'حيد',
  say: 'قول',
  saying: 'كنترجمو…',
  emptyGlosses: 'الإشارات اللي تعرفو كيبانو هنا',
  history: 'السجل',
  emptyHistory: 'الرسائل كيبانو هنا.',
  signer: 'اللي كيشير',
  speaker: 'اللي كيهضر',
  replay: 'عاود سمع',
  settings: 'الإعدادات',
  server: 'عنوان السيرفر',
  serverHint: 'مثال: http://192.168.1.20:8787. خاوي = نفس عنوان الصفحة.',
  save: 'سجل',
  close: 'سد',
  online: 'السيرفر متصل',
  offline: 'السيرفر ما متصلش',
  samples: 'أمثلة',
  record: 'سجل 3 ثواني',
  recording: 'كنسجلو…',
  getReady: 'وجد الإشارة…',
  deleteSamples: 'مسح الأمثلة',
  deleteSign: 'حيد الإشارة',
  addSign: 'زيد إشارة',
  gloss: 'المعرف (مثلا KHOUYA)',
  darija: 'الدارجة',
  french: 'الفرنسية',
  add: 'زيد',
  exportModel: 'تصدير',
  importModel: 'استيراد',
  teachHelp: 'ختار إشارة، ورك على سجل، ودير الإشارة 3 ثواني وحرك يدك شوية. دير 2 ولا 3 تسجيلات لكل إشارة.',
  translateError: 'الترجمة ما خدماتش',
}

export type Key = keyof typeof fr
export const STRINGS: Record<Lang, typeof fr> = { fr, ar }

export const LangContext = createContext<Lang>('fr')

export function useT() {
  const lang = useContext(LangContext)
  return (k: Key) => STRINGS[lang][k]
}
