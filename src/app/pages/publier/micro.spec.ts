import { microDuNavigateur } from './micro';

class FauxEnregistreur {
  static derniers: FauxEnregistreur[] = [];
  static isTypeSupported = vi.fn((f: string) => f === 'audio/mp4');
  state: 'inactive' | 'recording' = 'inactive';
  mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(
    readonly flux: unknown,
    readonly options: { mimeType?: string; audioBitsPerSecond?: number },
  ) {
    this.mimeType = options.mimeType ?? '';
    FauxEnregistreur.derniers.push(this);
  }
  start(): void {
    this.state = 'recording';
  }
  stop(): void {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['son'], { type: this.mimeType }) });
    this.onstop?.();
  }
}

describe('microDuNavigateur', () => {
  const piste = { stop: vi.fn() };
  const flux = { getTracks: () => [piste] };
  const getUserMedia = vi.fn(async (_c: MediaStreamConstraints) => flux as unknown as MediaStream);
  const navigator = { mediaDevices: { getUserMedia } };

  beforeEach(() => {
    FauxEnregistreur.derniers = [];
    piste.stop.mockClear();
  });

  it('sans MediaRecorder ou sans getUserMedia : pas de micro', () => {
    expect(microDuNavigateur({ navigator })).toBeNull();
    expect(microDuNavigateur({ navigator: {}, MediaRecorder: FauxEnregistreur as unknown as typeof MediaRecorder })).toBeNull();
  });

  it('enregistre au premier format pris en charge, à 64 kbit/s, et rend la note en coupant le micro', async () => {
    const micro = microDuNavigateur({ navigator, MediaRecorder: FauxEnregistreur as unknown as typeof MediaRecorder });
    const prise = await micro!.ouvrir();
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(FauxEnregistreur.derniers[0].options).toEqual({ mimeType: 'audio/mp4', audioBitsPerSecond: 64000 });
    const note = await prise.arreter();
    expect(note.type).toBe('audio/mp4');
    expect(note.size).toBe(3);
    expect(piste.stop).toHaveBeenCalled();
  });

  it('annuler coupe le micro', async () => {
    const micro = microDuNavigateur({ navigator, MediaRecorder: FauxEnregistreur as unknown as typeof MediaRecorder });
    const prise = await micro!.ouvrir();
    prise.annuler();
    expect(FauxEnregistreur.derniers[0].state).toBe('inactive');
    expect(piste.stop).toHaveBeenCalled();
  });
});
