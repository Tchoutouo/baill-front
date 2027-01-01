import { of } from 'rxjs';
import { AideIa, Lecture } from '../app/api/modeles';

/** Un faux PublicationApi : chaque méthode est un vi.fn(), l'aide est disponible par défaut. */
export function publicationFactice(aide: Partial<AideIa> = {}) {
  return {
    aide: vi.fn(() => of<AideIa>({ lecture: true, voix: true, whatsapp: null, ...aide })),
    transcrire: vi.fn(),
    lire: vi.fn(),
  };
}

/** Une lecture qui n'a rien trouvé, à compléter. */
export function lectureFactice(changements: Partial<Lecture> = {}): Lecture {
  return { champs: {}, couverture: null, alertes: [], ia: true, ...changements };
}
