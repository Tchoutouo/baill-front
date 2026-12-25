import { Periode } from '../api/modeles';
import { datesLongues } from './dates';

const LONGUEUR_TITRE = 40;

export interface MessageContact {
  prenom: string;
  titre: string;
  quartier: string;
  reference: string;
  periode: Periode;
  arrivee: string | null;
  depart: string | null;
  questions: string[];
}

/** Le titre jusqu'à la première virgule ; au-delà de 40 caractères, coupé à la dernière espace et suivi de « … ». */
export function titreCourt(titre: string): string {
  const court = titre.split(',')[0].trim();
  const caracteres = Array.from(court);
  if (caracteres.length <= LONGUEUR_TITRE) {
    return court;
  }
  // Les 41 premiers caractères : une espace en 41e position garde le 40e mot entier.
  const debut = caracteres.slice(0, LONGUEUR_TITRE + 1).join('');
  const espace = debut.lastIndexOf(' ');
  const coupe = espace > 0 ? debut.slice(0, espace) : caracteres.slice(0, LONGUEUR_TITRE).join('');
  return `${coupe.trimEnd()}…`;
}

/** Les questions proposées sous le message, dans la langue de l'app. */
export function questionsContact(periode: Periode): string[] {
  return [
    $localize`:@@whatsapp.question.charges:L'eau et l'électricité sont-elles comprises\u00a0?`,
    $localize`:@@whatsapp.question.prix:Le prix se discute-t-il\u00a0?`,
    periode === 'mois'
      ? $localize`:@@whatsapp.question.visite:Puis-je visiter cette semaine\u00a0?`
      : $localize`:@@whatsapp.question.soir:Peut-on arriver le soir\u00a0?`,
  ];
}

/** Le message WhatsApp prérempli : le texte suit la langue de l'app, `locale` sert aux dates. */
export function messageWhatsapp(m: MessageContact, locale: string): string {
  const titre = titreCourt(m.titre);
  let texte: string;
  if (m.periode === 'mois') {
    texte = $localize`:@@whatsapp.mois:Bonjour ${m.prenom}:prenom:, je vous contacte depuis BailleurNet pour «\u00a0${titre}:titre:\u00a0» à ${m.quartier}:quartier: (réf. ${m.reference}:reference:). Le logement est-il toujours libre\u00a0? Quand puis-je le visiter\u00a0?`;
  } else if (m.arrivee && m.depart) {
    const dates = datesLongues(m.arrivee, m.depart, locale);
    texte = $localize`:@@whatsapp.nuit.dates:Bonjour ${m.prenom}:prenom:, votre logement «\u00a0${titre}:titre:\u00a0» à ${m.quartier}:quartier: (réf. ${m.reference}:reference:) est-il libre ${dates}:dates:\u00a0? Je l'ai vu sur BailleurNet.`;
  } else {
    texte = $localize`:@@whatsapp.nuit:Bonjour ${m.prenom}:prenom:, je vous contacte depuis BailleurNet pour «\u00a0${titre}:titre:\u00a0» à ${m.quartier}:quartier: (réf. ${m.reference}:reference:). Quelles sont vos disponibilités\u00a0?`;
  }
  return [texte, ...m.questions].join(' ');
}

/** Le lien qui ouvre la conversation WhatsApp avec le message. */
export function lienWhatsapp(e164: string, message: string): string {
  return `https://wa.me/${e164.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

/** Le lien vers l'aide sur WhatsApp, ou null tant qu'aucun numéro n'est réglé. */
export function lienAide(numero: string): string | null {
  const chiffres = numero.replace(/\D/g, '');
  return chiffres ? `https://wa.me/${chiffres}` : null;
}
