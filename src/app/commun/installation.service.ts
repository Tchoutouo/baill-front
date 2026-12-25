import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Stockage } from '../api/stockage';

const CLE = 'bn.installer';
const DUREE_MASQUEE = 30 * 24 * 60 * 60 * 1000;

/** L'événement beforeinstallprompt de Chrome, absent des types du DOM. */
interface InviteInstallation extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/**
 * Installer BailleurNet sur l'écran d'accueil.
 * Sur Android, Chrome propose l'installation par l'événement beforeinstallprompt : il est gardé pour la carte « Installer ».
 * Sur iPhone et iPad, rien de tel : la carte explique le geste. Le service est créé au démarrage (app.config.ts),
 * pour ne pas manquer l'événement quand la première page n'est pas l'accueil.
 */
@Injectable({ providedIn: 'root' })
export class InstallationService {
  private readonly stockage = inject(Stockage);
  private readonly navigateur = isPlatformBrowser(inject(PLATFORM_ID));
  private evenement: InviteInstallation | null = null;
  private readonly etatInvite = signal(false);
  private readonly etatMasquee = signal(this.masqueeAuDepart());

  /** Vrai quand Chrome a proposé l'installation et que l'invite n'a pas encore servi. */
  readonly invite = this.etatInvite.asReadonly();
  /** Vrai pendant 30 jours après masquer(), d'une visite à l'autre. */
  readonly masquee = this.etatMasquee.asReadonly();
  /** iPhone ou iPad ; un iPad récent se présente comme un Mac, mais tactile. */
  readonly estIos = this.navigateur && detecterIos();
  /** Ouverte depuis l'écran d'accueil. */
  readonly estInstallee = this.navigateur && detecterInstallee();

  constructor() {
    if (!this.navigateur) {
      return;
    }
    const garder = (e: Event) => {
      e.preventDefault();
      this.evenement = e as InviteInstallation;
      this.etatInvite.set(true);
    };
    const oublier = () => this.oublier();
    window.addEventListener('beforeinstallprompt', garder);
    window.addEventListener('appinstalled', oublier);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('beforeinstallprompt', garder);
      window.removeEventListener('appinstalled', oublier);
    });
  }

  /** Ouvre l'invite de Chrome et rend le choix ; null sans invite ou si Chrome la refuse. Une invite ne sert qu'une fois. */
  async installer(): Promise<'accepted' | 'dismissed' | null> {
    const evenement = this.evenement;
    if (!evenement) {
      return null;
    }
    this.oublier();
    try {
      await evenement.prompt();
      return (await evenement.userChoice).outcome;
    } catch {
      return null;
    }
  }

  masquer(): void {
    this.etatMasquee.set(true);
    this.stockage.ecrire(CLE, { masqueeLe: new Date().toISOString() });
  }

  private oublier(): void {
    this.evenement = null;
    this.etatInvite.set(false);
  }

  /** Une date illisible, ou dans le futur (horloge reculée), ne cache pas la carte. */
  private masqueeAuDepart(): boolean {
    const brut = this.stockage.lire<unknown>(CLE, null);
    const quand = typeof brut === 'object' && brut !== null ? Date.parse(String((brut as { masqueeLe?: unknown }).masqueeLe)) : NaN;
    const ecoule = Date.now() - quand;
    return Number.isFinite(ecoule) && ecoule >= 0 && ecoule < DUREE_MASQUEE;
  }
}

function detecterIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function detecterInstallee(): boolean {
  const modeApplication = typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches;
  return modeApplication || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
