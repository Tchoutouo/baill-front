import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { ErreurApi } from '../../api/erreurs';
import { Photo } from '../../api/modeles';
import { EnvoiPhoto, PhotosApi } from '../../api/photos.api';
import { FilePhotos } from './file-photos';
import { ErreurPhoto, REDUIRE_PHOTO } from './reduire';

const HEURE = 60 * 60 * 1000;
const INTERROMPU = 'Envoi interrompu. Touchez pour réessayer.';
const DISPARUE = "Cette photo n'est plus sur nos serveurs. Ajoutez-la de nouveau.";

function photo(token: string, status: Photo['status'] = 'prete'): Photo {
  const sizes =
    status === 'prete'
      ? [
          { w: 800, url: `/storage/${token}-800.webp` },
          { w: 400, url: `/storage/${token}-400.webp` },
        ]
      : [];
  return { token, status, color: null, width: 1600, height: 1200, sizes };
}

function fichier(nom = 'a.jpg'): File {
  return new File(['x'], nom, { type: 'image/jpeg' });
}

/** Laisse passer les promesses en attente (réductions) et les rappels qui en dépendent. */
const attendre = () => new Promise<void>((r) => setTimeout(r));

describe('FilePhotos', () => {
  let envois: { blob: Blob; sujet: Subject<EnvoiPhoto> }[];
  let lectures: { token: string; sujet: Subject<Photo> }[];
  let reduire: ReturnType<typeof vi.fn<(f: File) => Promise<Blob>>>;
  let creerUrl: ReturnType<typeof vi.fn<(b: Blob) => string>>;
  let revoquerUrl: ReturnType<typeof vi.fn<(u: string) => void>>;
  let file: FilePhotos;
  const urlOriginale = { creer: URL.createObjectURL, revoquer: URL.revokeObjectURL };

  /** La réduction suspendue : chaque appel attend que le test le résolve. */
  function reductionsManuelles(): ((b: Blob) => void)[] {
    const resolutions: ((b: Blob) => void)[] = [];
    reduire.mockImplementation(() => new Promise<Blob>((r) => resolutions.push(r)));
    return resolutions;
  }

  function finir(i: number, p: Photo): void {
    envois[i].sujet.next({ etat: 'fin', photo: p });
    envois[i].sujet.complete();
  }

  beforeEach(() => {
    envois = [];
    lectures = [];
    let n = 0;
    reduire = vi.fn(async (f: File) => new Blob([`réduite ${f.name}`], { type: 'image/jpeg' }));
    creerUrl = vi.fn(() => `blob:apercu-${++n}`);
    revoquerUrl = vi.fn();
    URL.createObjectURL = creerUrl;
    URL.revokeObjectURL = revoquerUrl;
    TestBed.configureTestingModule({
      providers: [
        FilePhotos,
        { provide: REDUIRE_PHOTO, useValue: reduire },
        {
          provide: PhotosApi,
          useValue: {
            envoyer: vi.fn((blob: Blob) => {
              const sujet = new Subject<EnvoiPhoto>();
              envois.push({ blob, sujet });
              return sujet.asObservable();
            }),
            lire: vi.fn((token: string) => {
              const sujet = new Subject<Photo>();
              lectures.push({ token, sujet });
              return sujet.asObservable();
            }),
          },
        },
      ],
    });
    file = TestBed.inject(FilePhotos);
  });

  afterEach(() => {
    URL.createObjectURL = urlOriginale.creer;
    URL.revokeObjectURL = urlOriginale.revoquer;
    vi.restoreAllMocks();
  });

  /** L'horloge arrêtée à cette heure, le temps du test. */
  function arreterHorloge(t = 1766700000000): number {
    vi.spyOn(Date, 'now').mockReturnValue(t);
    return t;
  }

  it('deux envois à la fois', async () => {
    file.ajouter([fichier('a.jpg'), fichier('b.jpg'), fichier('c.jpg')]);
    await attendre();
    expect(envois.length).toBe(2);
    expect(file.elements().map((e) => e.etat)).toEqual(['envoi', 'envoi', 'envoi']);
    expect(file.enCours()).toBe(3);

    finir(0, photo('t1'));
    expect(envois.length).toBe(3);
    expect(file.enCours()).toBe(2);
  });

  it("une réduction à la fois, et l'aperçu vient du JPEG réduit", async () => {
    const resolutions = reductionsManuelles();
    file.ajouter([fichier('a.jpg'), fichier('b.jpg')]);
    expect(reduire).toHaveBeenCalledTimes(1);
    expect(file.elements().map((e) => [e.etat, e.apercu])).toEqual([
      ['reduction', ''],
      ['reduction', ''],
    ]);

    const reduite = new Blob(['réduite'], { type: 'image/jpeg' });
    resolutions[0](reduite);
    await attendre();
    // toBe : deux Blob sont toujours « égaux » pour toEqual.
    expect(creerUrl.mock.calls.map(([b]) => b)).toHaveLength(1);
    expect(creerUrl.mock.calls[0][0]).toBe(reduite);
    expect(file.elements()[0]).toMatchObject({ etat: 'envoi', apercu: 'blob:apercu-1' });
    expect(envois[0].blob).toBe(reduite);
    expect(reduire).toHaveBeenCalledTimes(2);
  });

  it('progression, puis prête', async () => {
    file.ajouter([fichier()]);
    await attendre();
    envois[0].sujet.next({ etat: 'progression', pourcentage: 40 });
    expect(file.elements()[0].pourcentage).toBe(40);

    finir(0, photo('t1'));
    expect(file.elements()[0]).toMatchObject({ etat: 'prete', pourcentage: 100, photo: photo('t1'), erreur: null });
    expect(file.tokens()).toEqual(['t1']);
    expect(file.enCours()).toBe(0);
  });

  it('traitée sur le serveur ensuite, ou en échec de traitement', async () => {
    file.ajouter([fichier('a.jpg'), fichier('b.jpg')]);
    await attendre();
    finir(0, photo('t1', 'en_cours'));
    finir(1, photo('t2', 'echec'));

    expect(file.elements()[0]).toMatchObject({ etat: 'traitement', erreur: null });
    expect(file.elements()[1]).toMatchObject({
      etat: 'echec',
      erreur: "Cette photo n'a pas pu être traitée. Retirez-la ou choisissez-en une autre.",
      reessayable: false,
    });
    expect(file.tokens()).toEqual(['t1']);
    expect(file.enErreur()).toBe(true);
  });

  describe('une photo encore en traitement sur le serveur (file du worker, en production)', () => {
    afterEach(() => vi.useRealTimers());

    it('après son envoi, elle est relue toutes les 2 s, jusqu’à ce qu’elle soit prête', async () => {
      file.ajouter([fichier('a.jpg')]);
      await attendre();
      vi.useFakeTimers();
      finir(0, photo('t1', 'en_cours'));
      expect(file.elements()[0]).toMatchObject({ etat: 'traitement' });
      expect(lectures).toHaveLength(0);

      vi.advanceTimersByTime(2000);
      expect(lectures.map((l) => l.token)).toEqual(['t1']);
      lectures[0].sujet.next(photo('t1', 'en_cours'));
      lectures[0].sujet.complete();
      expect(file.elements()[0]).toMatchObject({ etat: 'traitement' });

      vi.advanceTimersByTime(2000);
      expect(lectures).toHaveLength(2);
      lectures[1].sujet.next(photo('t1'));
      lectures[1].sujet.complete();
      expect(file.elements()[0]).toMatchObject({ etat: 'prete', photo: photo('t1') });

      vi.advanceTimersByTime(10_000);
      expect(lectures).toHaveLength(2);
    });

    it('30 relectures au plus : ensuite elle garde son état, et l’envoi de l’annonce attendra le serveur', async () => {
      file.ajouter([fichier('a.jpg')]);
      await attendre();
      vi.useFakeTimers();
      finir(0, photo('t1', 'en_cours'));
      for (let i = 0; i < 40; i++) {
        vi.advanceTimersByTime(2000);
        const derniere = lectures.at(-1);
        if (derniere && !derniere.sujet.closed) {
          derniere.sujet.next(photo('t1', 'en_cours'));
          derniere.sujet.complete();
        }
      }
      expect(lectures).toHaveLength(30);
      expect(file.elements()[0]).toMatchObject({ etat: 'traitement' });
    });

    it('un brouillon rouvert : une photo relue encore en traitement continue d’être suivie', () => {
      file.restaurer([photo('p1', 'en_cours')], Date.now() - HEURE);
      vi.useFakeTimers();
      lectures[0].sujet.next(photo('p1', 'en_cours'));
      lectures[0].sujet.complete();

      vi.advanceTimersByTime(2000);
      expect(lectures).toHaveLength(2);
      lectures[1].sujet.next(photo('p1'));
      expect(file.elements()[0]).toMatchObject({ etat: 'prete' });
    });

    it('retirée pendant son traitement : plus de relecture', async () => {
      file.ajouter([fichier('a.jpg')]);
      await attendre();
      vi.useFakeTimers();
      finir(0, photo('t1', 'en_cours'));
      file.retirer(file.elements()[0].id);

      vi.advanceTimersByTime(10_000);
      expect(lectures).toHaveLength(0);
    });
  });

  it('coupure réseau : réessayer', async () => {
    file.ajouter([fichier()]);
    await attendre();
    envois[0].sujet.error(new ErreurApi(0, 'reseau', "L'API est injoignable."));

    const [el] = file.elements();
    expect(el).toMatchObject({ etat: 'echec', erreur: INTERROMPU, reessayable: true });
    expect(file.enErreur()).toBe(true);

    file.reessayer(el.id);
    expect(envois.length).toBe(2);
    expect(envois[1].blob).toBe(envois[0].blob);
    expect(file.elements()[0]).toMatchObject({ etat: 'envoi', erreur: null, pourcentage: 0 });
    expect(reduire).toHaveBeenCalledTimes(1);
  });

  it("refus de l'API : le premier message d'un 422, et 429", async () => {
    file.ajouter([fichier('a.jpg'), fichier('b.jpg')]);
    await attendre();
    envois[0].sujet.error(
      new ErreurApi(422, null, 'The given data was invalid.', { photo: ['La photo doit faire au moins 400 px de large.'] }),
    );
    envois[1].sujet.error(new ErreurApi(429, 'trop_de_demandes', 'Too Many Attempts.', {}, 60));

    expect(file.elements()[0]).toMatchObject({
      etat: 'echec',
      erreur: 'La photo doit faire au moins 400 px de large.',
      reessayable: false,
    });
    expect(file.elements()[1]).toMatchObject({
      etat: 'echec',
      erreur: 'Trop de photos envoyées. Réessayez dans un moment.',
      reessayable: true,
    });
  });

  it("retirer pendant l'envoi annule l'envoi", async () => {
    file.ajouter([fichier('a.jpg'), fichier('b.jpg'), fichier('c.jpg')]);
    await attendre();
    const { sujet } = envois[0];
    const [el] = file.elements();
    expect(sujet.observed).toBe(true);

    file.retirer(el.id);
    expect(sujet.observed).toBe(false);
    expect(revoquerUrl).toHaveBeenCalledWith(el.apercu);
    expect(file.elements().map((e) => e.id)).not.toContain(el.id);
    // La place libérée sert à la photo suivante.
    expect(envois.length).toBe(3);
  });

  it('retirer pendant la réduction : rien ne part', async () => {
    const resolutions = reductionsManuelles();
    file.ajouter([fichier()]);
    file.retirer(file.elements()[0].id);
    resolutions[0](new Blob(['réduite']));
    await attendre();

    expect(envois.length).toBe(0);
    expect(creerUrl).not.toHaveBeenCalled();
    expect(file.elements()).toEqual([]);
  });

  it('12 au plus', () => {
    reductionsManuelles();
    file.ajouter(Array.from({ length: 10 }, (_, i) => fichier(`${i}.jpg`)));
    expect(file.erreurFile()).toBeNull();
    file.ajouter(Array.from({ length: 4 }, (_, i) => fichier(`n${i}.jpg`)));

    expect(file.elements().length).toBe(12);
    expect(file.erreurFile()).toBe('12 photos au maximum.');

    file.retirer(file.elements()[11].id);
    expect(file.erreurFile()).toBeNull();
  });

  it('photo refusée par le navigateur', async () => {
    reduire.mockRejectedValueOnce(new ErreurPhoto('petite')).mockRejectedValueOnce(new ErreurPhoto('format'));
    file.ajouter([fichier('petite.jpg'), fichier('photo.heic'), fichier('bonne.jpg')]);
    await attendre();

    expect(file.elements()[0]).toMatchObject({
      etat: 'echec',
      erreur: 'Cette photo est trop petite\u00a0: il faut au moins 400 pixels de large.',
      reessayable: false,
      apercu: '',
    });
    expect(file.elements()[1]).toMatchObject({
      etat: 'echec',
      erreur: "Ce format de photo n'est pas pris en charge. Choisissez une photo JPEG ou PNG.",
      reessayable: false,
    });
    // La suivante est réduite et part quand même.
    expect(envois.length).toBe(1);
  });

  it('brouillon de plus de 24 heures : chaque photo est relue', () => {
    file.restaurer([photo('p1'), photo('p2')], Date.now() - 25 * HEURE);
    expect(file.elements().map((e) => [e.etat, e.apercu, e.reessayable])).toEqual([
      ['prete', '/storage/p1-400.webp', false],
      ['prete', '/storage/p2-400.webp', false],
    ]);
    expect(lectures.map((l) => l.token)).toEqual(['p1', 'p2']);

    lectures[0].sujet.next(photo('p1'));
    lectures[0].sujet.complete();
    lectures[1].sujet.error(new ErreurApi(404, null, 'Not Found'));

    expect(file.elements()[0].etat).toBe('prete');
    expect(file.elements()[1]).toMatchObject({ etat: 'disparue', erreur: DISPARUE });
    expect(file.pretesAEnvoyer()).toBe(false);
    expect(file.tokens()).toEqual(['p1']);
  });

  it('brouillon récent : seules les photos pas prêtes sont relues', () => {
    file.restaurer([photo('p1'), photo('p2', 'en_cours')], Date.now() - HEURE);
    expect(lectures.map((l) => l.token)).toEqual(['p2']);
    expect(file.elements()[1]).toMatchObject({ etat: 'traitement', apercu: '' });

    lectures[0].sujet.next(photo('p2'));
    expect(file.elements()[1]).toMatchObject({ etat: 'prete', apercu: '/storage/p2-400.webp' });
  });

  it('brouillon récent, photo reçue il y a plus de 24 heures : elle est relue, pas les autres', () => {
    const t = arreterHorloge();
    file.restaurer([{ ...photo('p1'), recue: t - 25 * HEURE }, { ...photo('p2'), recue: t - 2 * HEURE }], t - HEURE);
    expect(lectures.map((l) => l.token)).toEqual(['p1']);
  });

  it('chaque photo garde son heure de réception ; sans elle, celle du brouillon', () => {
    const t = arreterHorloge();
    file.restaurer([{ ...photo('p1'), recue: t - 2 * HEURE }, photo('p2')], t - HEURE);
    expect(lectures).toEqual([]);
    const [p1, p2] = file.photos();
    expect(p1.recue).toBe(t - 2 * HEURE);
    expect(p2.recue).toBe(t - HEURE);
    expect(file.elements()[0].photo).toEqual(photo('p1'));
  });

  it('brouillon : une relecture sans réseau garde la photo', () => {
    file.restaurer([photo('p1')], Date.now() - 25 * HEURE);
    lectures[0].sujet.error(new ErreurApi(0, 'reseau', "L'API est injoignable."));
    expect(file.elements()[0]).toMatchObject({ etat: 'prete', erreur: null });
  });

  it('pretesAEnvoyer', async () => {
    expect(file.pretesAEnvoyer()).toBe(false);
    file.ajouter([fichier('a.jpg'), fichier('b.jpg')]);
    await attendre();
    expect(file.pretesAEnvoyer()).toBe(false);

    finir(0, photo('t1', 'en_cours'));
    envois[1].sujet.error(new ErreurApi(0, 'reseau', "L'API est injoignable."));
    expect(file.pretesAEnvoyer()).toBe(false);

    file.reessayer(file.elements()[1].id);
    expect(file.pretesAEnvoyer()).toBe(false);
    finir(2, photo('t2'));
    expect(file.pretesAEnvoyer()).toBe(true);
    expect(file.enErreur()).toBe(false);
  });

  it('la première est la couverture', async () => {
    file.ajouter([fichier('a.jpg'), fichier('b.jpg'), fichier('c.jpg')]);
    await attendre();
    finir(0, photo('t1'));
    finir(1, photo('t2'));
    finir(2, photo('t3'));
    expect(file.tokens()).toEqual(['t1', 't2', 't3']);

    file.mettreEnPremier(file.elements()[2].id);
    expect(file.tokens()).toEqual(['t3', 't1', 't2']);

    file.deplacer(file.elements()[0].id, 2);
    expect(file.tokens()).toEqual(['t1', 't2', 't3']);
    file.deplacer(file.elements()[2].id, 99);
    expect(file.tokens()).toEqual(['t1', 't2', 't3']);
  });

  it("photos refusées à l'envoi de l'annonce : signalées disparues", async () => {
    file.restaurer([photo('p1'), photo('p2')], Date.now());
    file.marquerDisparues(['p2']);
    expect(file.elements()[1]).toMatchObject({ etat: 'disparue', erreur: DISPARUE });
    expect(file.elements()[0].etat).toBe('prete');
    expect(file.enErreur()).toBe(true);
  });

  it("photos() pour le brouillon : celles qui sont envoyées, dans l'ordre", async () => {
    file.ajouter([fichier('a.jpg'), fichier('b.jpg'), fichier('c.jpg')]);
    await attendre();
    finir(0, photo('t1', 'en_cours'));
    envois[1].sujet.error(new ErreurApi(0, 'reseau', "L'API est injoignable."));
    const t = arreterHorloge();
    finir(2, photo('t3'));
    expect(file.photos()).toEqual([
      { ...photo('t1', 'en_cours'), recue: expect.any(Number) },
      { ...photo('t3'), recue: t },
    ]);
  });

  it('restaurer remplace la file en cours', async () => {
    file.ajouter([fichier()]);
    await attendre();
    const { sujet } = envois[0];
    file.restaurer([photo('p1')], Date.now());
    expect(sujet.observed).toBe(false);
    expect(revoquerUrl).toHaveBeenCalledWith('blob:apercu-1');
    expect(file.elements().map((e) => e.photo?.token)).toEqual(['p1']);
  });

  it('à la destruction : envois et relectures annulés, aperçus libérés', async () => {
    file.ajouter([fichier('a.jpg'), fichier('b.jpg')]);
    await attendre();
    const apercus = file.elements().map((e) => e.apercu);

    TestBed.resetTestingModule();
    expect(envois.map((e) => e.sujet.observed)).toEqual([false, false]);
    expect(revoquerUrl.mock.calls.map(([u]) => u)).toEqual(apercus);
  });
});
