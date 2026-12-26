import { computed, signal } from '@angular/core';
import { Photo } from '../app/api/modeles';
import { PhotoGardee } from '../app/pages/publier/brouillon';
import { ElementPhoto, EtatPhoto } from '../app/pages/publier/file-photos';

export function photoServeur(token: string): Photo {
  return { token, status: 'prete', color: '#7a8b6c', width: 800, height: 600, sizes: [{ w: 400, url: `https://exemple.cm/${token}-400.jpg` }] };
}

export function element(token: string, etat: EtatPhoto = 'prete'): ElementPhoto {
  const envoyee = etat === 'prete' || etat === 'traitement' || etat === 'disparue';
  return {
    id: `id-${token}`,
    apercu: '',
    etat,
    pourcentage: etat === 'envoi' ? 40 : 100,
    photo: envoyee ? photoServeur(token) : null,
    recue: envoyee ? 1766700000000 : null,
    erreur: etat === 'echec' ? 'Envoi interrompu. Touchez pour réessayer.' : null,
    reessayable: etat === 'echec',
  };
}

/** Une file de photos simulée : l'état se règle par `elements`, le reste en découle comme dans la vraie. */
export function filePhotos() {
  const elements = signal<ElementPhoto[]>([]);
  const envoyees = computed(() => elements().filter((e) => (e.etat === 'prete' || e.etat === 'traitement') && e.photo));
  return {
    elements,
    erreurFile: signal<string | null>(null),
    tokens: computed(() => envoyees().map((e) => e.photo!.token)),
    pretesAEnvoyer: computed(() => elements().length > 0 && envoyees().length === elements().length),
    enCours: computed(() => elements().filter((e) => e.etat === 'reduction' || e.etat === 'envoi').length),
    enErreur: computed(() => elements().some((e) => e.etat === 'echec' || e.etat === 'disparue')),
    photos: () => envoyees().map((e) => e.photo!),
    ajouter: vi.fn(),
    reessayer: vi.fn(),
    retirer: vi.fn(),
    mettreEnPremier: vi.fn(),
    deplacer: vi.fn(),
    restaurer: vi.fn<(photos: PhotoGardee[], depuis: number) => void>(),
    marquerDisparues: vi.fn<(tokens: string[]) => void>(),
    ngOnDestroy: vi.fn(),
  };
}
