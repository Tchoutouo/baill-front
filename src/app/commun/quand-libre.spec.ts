import { quandLibre } from './quand-libre';

describe('quandLibre', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('quand le navigateur est libre, au plus tard dans 2 secondes', () => {
    const demandes: [() => void, IdleRequestOptions | undefined][] = [];
    vi.stubGlobal('requestIdleCallback', (f: () => void, options?: IdleRequestOptions) => demandes.push([f, options]));
    const f = vi.fn();
    quandLibre(f);
    expect(f).not.toHaveBeenCalled();
    expect(demandes.map(([, options]) => options)).toEqual([{ timeout: 2000 }]);
    demandes[0][0]();
    expect(f).toHaveBeenCalledOnce();
  });

  it('sans requestIdleCallback (Safari) : dans la tâche suivante', () => {
    vi.stubGlobal('requestIdleCallback', undefined);
    vi.useFakeTimers();
    const f = vi.fn();
    quandLibre(f);
    expect(f).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(f).toHaveBeenCalledOnce();
  });
});
