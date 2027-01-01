import { isPlatformBrowser } from '@angular/common';
import { inject, InjectionToken, PLATFORM_ID } from '@angular/core';

/** Un enregistrement en cours : l'arrêter rend la note ; l'annuler la jette. Les deux coupent le micro. */
export interface PriseDeSon {
  arreter(): Promise<Blob>;
  annuler(): void;
}

/** Le micro du navigateur ; `ouvrir` demande l'autorisation, et une erreur de getUserMedia remonte telle quelle. */
export interface Micro {
  ouvrir(): Promise<PriseDeSon>;
}

/** Les formats essayés, dans l'ordre : Chrome et Firefox enregistrent en WebM, Safari en MP4. */
const FORMATS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];

/** 64 kbit/s : deux minutes de voix tiennent dans 1 Mo, sous la limite de 2 Mo du serveur. */
const DEBIT = 64_000;

interface Navigateur {
  navigator?: { mediaDevices?: { getUserMedia?: (c: MediaStreamConstraints) => Promise<MediaStream> } };
  MediaRecorder?: typeof MediaRecorder;
}

export function microDuNavigateur(g: Navigateur): Micro | null {
  const devices = g.navigator?.mediaDevices;
  const Enregistreur = g.MediaRecorder;
  if (typeof devices?.getUserMedia !== 'function' || typeof Enregistreur !== 'function') {
    return null;
  }
  return {
    async ouvrir(): Promise<PriseDeSon> {
      const flux = await devices.getUserMedia!({ audio: true });
      const couper = () => flux.getTracks().forEach((piste) => piste.stop());
      const mimeType = FORMATS.find((f) => Enregistreur.isTypeSupported?.(f));
      let enregistreur: MediaRecorder;
      try {
        enregistreur = new Enregistreur(flux, mimeType ? { mimeType, audioBitsPerSecond: DEBIT } : { audioBitsPerSecond: DEBIT });
      } catch (e) {
        couper();
        throw e;
      }
      const morceaux: Blob[] = [];
      enregistreur.ondataavailable = (e) => {
        if (e.data.size > 0) {
          morceaux.push(e.data);
        }
      };
      enregistreur.start();
      return {
        arreter: () =>
          new Promise<Blob>((resolve) => {
            const fin = () => {
              couper();
              resolve(new Blob(morceaux, { type: enregistreur.mimeType || mimeType || 'audio/webm' }));
            };
            if (enregistreur.state === 'inactive') {
              fin();
            } else {
              enregistreur.onstop = fin;
              enregistreur.stop();
            }
          }),
        annuler: () => {
          enregistreur.onstop = null;
          if (enregistreur.state !== 'inactive') {
            enregistreur.stop();
          }
          couper();
        },
      };
    },
  };
}

/** Le micro, ou null : sur le serveur, ou dans un navigateur sans getUserMedia ni MediaRecorder. */
export const MICRO = new InjectionToken<Micro | null>('MICRO', {
  providedIn: 'root',
  factory: () => (isPlatformBrowser(inject(PLATFORM_ID)) ? microDuNavigateur(globalThis as Navigateur) : null),
});
