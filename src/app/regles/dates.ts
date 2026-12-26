import { formatDate } from '@angular/common';
import { estAnglais } from './langue';

// Yaoundé : UTC+1 toute l'année, sans heure d'été. Toutes les dates se lisent à ce calendrier,
// quel que soit le fuseau du téléphone ou du serveur.
const FUSEAU = '+0100';
const DECALAGE_MS = 3_600_000;
const JOUR_MS = 86_400_000;
const JOUR_SEUL = /^\d{4}-\d{2}-\d{2}$/;

/** Le jour du calendrier de Yaoundé (AAAA-MM-JJ) pour un instant. */
export function jourYaounde(instant: Date): string {
  return new Date(instant.getTime() + DECALAGE_MS).toISOString().slice(0, 10);
}

/** Les jours de calendrier de `de` à `a` (jours AAAA-MM-JJ), négatif si `a` vient avant ; NaN si l'un ne se lit pas. */
export function joursEntre(de: string, a: string): number {
  return Math.round((minuit(a) - minuit(de)) / JOUR_MS);
}

function minuit(jour: string): number {
  if (!JOUR_SEUL.test(jour)) {
    return NaN;
  }
  const t = Date.UTC(Number(jour.slice(0, 4)), Number(jour.slice(5, 7)) - 1, Number(jour.slice(8, 10)));
  // Le 30 février n'existe pas : Date.UTC le changerait en 2 mars.
  return new Date(t).toISOString().slice(0, 10) === jour ? t : NaN;
}

/** Un jour seul devient midi à Yaoundé : formaté en +0100, il reste ce jour-là quel que soit le fuseau du poste. */
function instant(jourOuIso: string): string {
  return JOUR_SEUL.test(jourOuIso) ? `${jourOuIso}T12:00:00+01:00` : jourOuIso;
}

// Les mots d'Intl.RelativeTimeFormat (numeric: 'auto'), écrits ici : sa première construction coûte 15 ms
// pendant l'hydratation de la fiche, quatre fois plus sur un téléphone d'entrée de gamme.
// Pour chaque unité : la forme pour 1, puis celle pour plusieurs, où # devient le nombre.
const IL_Y_A = {
  fr: {
    aujourdhui: 'aujourd\u2019hui',
    jour: ['hier', 'il y a # jours'],
    semaine: ['la semaine dernière', 'il y a # semaines'],
    mois: ['le mois dernier', 'il y a # mois'],
    an: ['l\u2019année dernière', 'il y a # ans'],
  },
  en: {
    aujourdhui: 'today',
    jour: ['yesterday', '# days ago'],
    semaine: ['last week', '# weeks ago'],
    mois: ['last month', '# months ago'],
    an: ['last year', '# years ago'],
  },
} as const;

/** « il y a 3 jours », « hier », « la semaine dernière »… compté en jours du calendrier de Yaoundé. */
export function ilYA(iso: string, maintenant: Date, locale: string): string {
  // Une date un peu en avance (horloge du téléphone) compte pour aujourd'hui.
  const jours = Math.max(0, joursEntre(jourYaounde(new Date(iso)), jourYaounde(maintenant)));
  const mots = IL_Y_A[estAnglais(locale) ? 'en' : 'fr'];
  if (jours === 0) {
    return mots.aujourdhui;
  }
  const [n, unite] =
    jours < 7
      ? [jours, mots.jour]
      : jours < 30
        ? [Math.floor(jours / 7), mots.semaine]
        : jours < 365
          ? [Math.floor(jours / 30), mots.mois]
          : [Math.floor(jours / 365), mots.an];
  return n === 1 ? unite[0] : unite[1].replace('#', String(n));
}

/** « Ven. 8 janv. » ou « Fri 8 Jan », pour un jour (AAAA-MM-JJ) ou un instant. */
export function dateCourte(jour: string, locale: string): string {
  const texte = formatDate(instant(jour), 'EEE d MMM', locale, FUSEAU);
  return texte.charAt(0).toLocaleUpperCase(locale) + texte.slice(1);
}

/** « 20 décembre 2026 » ou « 20 December 2026 », pour un jour (AAAA-MM-JJ) ou un instant. */
export function dateLongue(jour: string, locale: string): string {
  return formatDate(instant(jour), 'd MMMM y', locale, FUSEAU);
}

/** « Du 8 au 11 janv. », « Du 30 janv. au 2 févr. » ; en anglais « 8–11 Jan », « 30 Jan – 2 Feb ». */
export function plageDates(arrivee: string, depart: string, locale: string): string {
  const { j1, m1, j2, m2, memeMois } = bornes(arrivee, depart, 'MMM', locale);
  if (estAnglais(locale)) {
    return memeMois ? `${j1}\u2013${j2} ${m2}` : `${j1} ${m1} \u2013 ${j2} ${m2}`;
  }
  return memeMois ? `Du ${j1} au ${j2} ${m2}` : `Du ${j1} ${m1} au ${j2} ${m2}`;
}

/** « du 8 au 11 janvier », « du 30 janvier au 2 février » ; en anglais « from 8 to 11 January ». */
export function datesLongues(arrivee: string, depart: string, locale: string): string {
  const { j1, m1, j2, m2, memeMois } = bornes(arrivee, depart, 'MMMM', locale);
  if (estAnglais(locale)) {
    return memeMois ? `from ${j1} to ${j2} ${m2}` : `from ${j1} ${m1} to ${j2} ${m2}`;
  }
  return memeMois ? `du ${j1} au ${j2} ${m2}` : `du ${j1} ${m1} au ${j2} ${m2}`;
}

function bornes(arrivee: string, depart: string, formatMois: string, locale: string) {
  const jour = (j: string) => formatDate(instant(j), 'd', locale, FUSEAU);
  const mois = (j: string) => formatDate(instant(j), formatMois, locale, FUSEAU);
  const cle = (j: string) => formatDate(instant(j), 'yyyy-MM', 'en', FUSEAU);
  return { j1: jour(arrivee), m1: mois(arrivee), j2: jour(depart), m2: mois(depart), memeMois: cle(arrivee) === cle(depart) };
}

/** Depuis quand (jour ou instant) : en mois entiers, puis en années entières à partir de 12 mois. */
export function anciennete(depuis: string, maintenant: Date): { unite: 'mois' | 'ans'; n: number } {
  const debut = JOUR_SEUL.test(depuis) ? depuis : jourYaounde(new Date(depuis));
  const fin = jourYaounde(maintenant);
  const [a1, m1, j1] = debut.split('-').map(Number);
  const [a2, m2, j2] = fin.split('-').map(Number);
  const mois = Math.max(0, (a2 - a1) * 12 + (m2 - m1) - (j2 < j1 ? 1 : 0));
  return mois >= 12 ? { unite: 'ans', n: Math.floor(mois / 12) } : { unite: 'mois', n: mois };
}
