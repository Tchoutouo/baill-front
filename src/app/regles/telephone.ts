// Les mêmes règles que Telephone::normaliser dans le back, caractère pour caractère : « + » seulement en tête,
// chiffres, espaces ASCII (le \s de PCRE sans /u), points, tirets, parenthèses et barres obliques.
const SAISIE = /^\+?[\d \t\n\v\f\r.\-()\/]+$/;
// Ce que retire trim() en PHP : espace, tabulations, retours à la ligne et NUL (pas les espaces insécables).
const BORDS = /^[ \t\n\r\0\v]+|[ \t\n\r\0\v]+$/g;

/** Le numéro au format +237XXXXXXXXX, ou null s'il n'est pas camerounais. */
export function normaliserTelephone(saisie: string): string | null {
  const texte = saisie.replace(BORDS, '');
  if (texte === '' || !SAISIE.test(texte)) {
    return null;
  }
  const chiffres = texte.replace(/\D+/g, '');
  if (texte.startsWith('+')) {
    return avecIndicatif(/^237(\d{9})$/.exec(chiffres));
  }
  if (chiffres.startsWith('00')) {
    return avecIndicatif(/^00237(\d{9})$/.exec(chiffres));
  }
  return avecIndicatif(/^237(\d{9})$/.exec(chiffres) ?? /^(\d{9})$/.exec(chiffres));
}

function avecIndicatif(trouve: RegExpExecArray | null): string | null {
  return trouve ? `+237${trouve[1]}` : null;
}

/** Un mobile camerounais : 9 chiffres commençant par 6. */
export function estMobile(e164: string): boolean {
  return /^\+2376\d{8}$/.test(e164);
}

/** Le message à afficher sous le champ, ou null pour une saisie vide ou valable. Avec `mobile`, un fixe est refusé. */
export function validerTelephone(saisie: string, mobile: boolean): string | null {
  if (saisie.trim() === '') {
    return null;
  }
  const e164 = normaliserTelephone(saisie);
  if (e164 === null) {
    return $localize`:@@telephone.invalide:Numéro camerounais à 9 chiffres, par exemple 6 99 12 34 56.`;
  }
  if (mobile && !estMobile(e164)) {
    return $localize`:@@telephone.mobile:Il faut un numéro de mobile (il commence par 6).`;
  }
  return null;
}

/** « 6•• •• •• 56 » : rappelle à qui le code est parti sans montrer tout le numéro. */
export function masquerTelephone(e164: string): string {
  const trouve = /^\+237(\d)\d{6}(\d{2})$/.exec(e164);
  if (!trouve) {
    const chiffres = e164.replace(/\D/g, '');
    return '•'.repeat(Math.max(0, chiffres.length - 2)) + chiffres.slice(-2);
  }
  return `${trouve[1]}•• •• •• ${trouve[2]}`;
}

/** « +237 6 99 12 34 56 ». */
export function telephoneLisible(e164: string): string {
  const trouve = /^\+237(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  return trouve ? `+237 ${trouve.slice(1).join(' ')}` : e164;
}

/** « 6 99 12 34 56 » pour un numéro camerounais, à mettre dans un champ qui affiche déjà +237. */
export function pourSaisie(telephone: string | null): string {
  if (!telephone) {
    return '';
  }
  const e164 = normaliserTelephone(telephone);
  return e164 ? telephoneLisible(e164).replace(/^\+237 /, '') : telephone;
}
