import { estMobile, normaliserTelephone } from './telephone';

/** Ce qu'on tape dans « Email ou numéro », tel que le back le lira (App\Support\Identifiant). */
export type Identifiant = { type: 'email'; valeur: string } | { type: 'telephone'; valeur: string };

// Ce que retire trim() en PHP, comme dans telephone.ts.
const BORDS = /^[ \t\n\r\0\v]+|[ \t\n\r\0\v]+$/g;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Un email s'il contient « @ » (en minuscules), sinon un mobile camerounais au format +237, sinon null. */
export function lireIdentifiant(saisie: string): Identifiant | null {
  const texte = saisie.replace(BORDS, '');
  if (texte.includes('@')) {
    const email = texte.toLowerCase();
    return email.length <= 255 && EMAIL.test(email) ? { type: 'email', valeur: email } : null;
  }
  const telephone = normaliserTelephone(texte);
  return telephone !== null && estMobile(telephone) ? { type: 'telephone', valeur: telephone } : null;
}

/** Le message à afficher sous le champ, ou null si la saisie se lit. */
export function messageIdentifiant(saisie: string): string | null {
  if (saisie.trim() === '') {
    return $localize`:@@identifiant.requis:Indiquez votre email ou votre numéro.`;
  }
  return lireIdentifiant(saisie) === null ? $localize`:@@identifiant.illisible:Indiquez un email ou un numéro camerounais.` : null;
}
