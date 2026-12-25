const EQUIPEMENTS: Record<string, string> = {
  compteur_individuel: 'i-gauge',
  douche_interne: 'i-shower',
  forage: 'i-drop',
  gardien: 'i-shield',
  placard: 'i-closet',
  route_bitumee: 'i-road',
  wifi: 'i-wifi',
  climatisation: 'i-snow',
  groupe_electrogene: 'i-bolt',
  parking: 'i-car',
  television: 'i-tv',
  cuisine_equipee: 'i-pot',
};

/** L'icône d'un équipement ; une coche pour un code que le front ne connaît pas encore. */
export function iconeEquipement(code: string): string {
  return Object.hasOwn(EQUIPEMENTS, code) ? EQUIPEMENTS[code] : 'i-check';
}
