// Lighthouse 13 en mode mobile (bridage simulé, par défaut) sur chaque adresse donnée :
//   CHROME_PATH=… node scripts/lighthouse.mjs <adresse>…
// Pour chaque adresse : la médiane de trois passages valides. Sort en code 1 si une note médiane est sous 90,
// si un LCP médian atteint 2 500 ms, ou si la machine reste trop chargée pour mesurer.
// Chrome : CHROME_PATH (le Chromium de Playwright dans les parcours de bout en bout).
//
// Le bridage par défaut multiplie le temps de calcul par 4 : la documentation de Lighthouse (docs/throttling.md)
// le règle pour un ordinateur haut de gamme, d'indice de processeur 1500 à 2000. Un passage mesuré sous 1500
// (machine occupée par d'autres programmes) imiterait un téléphone plus lent que prévu : il est écarté et refait.
// Lighthouse conseille aussi la médiane de plusieurs passages (docs/variability.md).

export const NOTE_MIN = 90;
export const LCP_MAX = 2500;
export const INDICE_MIN = 1500;
export const PASSAGES = 3;
export const ESSAIS_MAX = 10;

/** La valeur du milieu ; pour un nombre pair de valeurs, la moyenne des deux du milieu. */
export function mediane(valeurs) {
  const triees = [...valeurs].sort((a, b) => a - b);
  const milieu = Math.floor(triees.length / 2);
  return triees.length % 2 === 1 ? triees[milieu] : (triees[milieu - 1] + triees[milieu]) / 2;
}

/** Note, temps (ms), CLS et indice de processeur d'un rapport ; un rapport absent ou incomplet échoue. */
export function lireMesures(lhr) {
  const ms = (audit) => {
    const v = lhr?.audits?.[audit]?.numericValue;
    return typeof v === 'number' ? Math.round(v) : Number.POSITIVE_INFINITY;
  };
  const cls = lhr?.audits?.['cumulative-layout-shift']?.numericValue;
  return {
    note: Math.round((lhr?.categories?.performance?.score ?? 0) * 100),
    lcp: ms('largest-contentful-paint'),
    fcp: ms('first-contentful-paint'),
    tbt: ms('total-blocking-time'),
    cls: typeof cls === 'number' ? Math.round(cls * 1000) / 1000 : Number.POSITIVE_INFINITY,
    si: ms('speed-index'),
    indice: Math.round(lhr?.environment?.benchmarkIndex ?? 0),
  };
}

export function estValide(passage) {
  return passage.indice >= INDICE_MIN;
}

/** Le verdict sur les PASSAGES premiers passages valides ; sans assez de passages valides, pas de verdict. */
export function verdict(passages) {
  const valides = passages.filter(estValide).slice(0, PASSAGES);
  if (valides.length < PASSAGES) {
    return { complet: false, valides: valides.length, note: null, lcp: null, bon: false };
  }
  const note = mediane(valides.map((p) => p.note));
  const lcp = mediane(valides.map((p) => p.lcp));
  return { complet: true, valides: valides.length, note, lcp, bon: note >= NOTE_MIN && lcp < LCP_MAX };
}

function decrire(p) {
  return `performance ${p.note}, LCP ${p.lcp} ms, FCP ${p.fcp} ms, TBT ${p.tbt} ms, CLS ${p.cls}, SI ${p.si} ms, indice ${p.indice}`;
}

async function mesurer(adresses) {
  const { default: lighthouse } = await import('lighthouse');
  const chromeLauncher = await import('chrome-launcher');
  // --no-sandbox, comme Playwright lance son Chromium : le bac à sable de Chromium demande des droits que la machine
  // d'essai n'accorde pas toujours. Chrome ne charge ici que les pages locales données.
  const chrome = await chromeLauncher.launch({
    chromePath: process.env.CHROME_PATH || undefined,
    chromeFlags: ['--headless=new', '--no-sandbox'],
  });
  let echec = false;
  try {
    for (const adresse of adresses) {
      const passages = [];
      for (let essai = 1; essai <= ESSAIS_MAX && passages.filter(estValide).length < PASSAGES; essai++) {
        const resultat = await lighthouse(adresse, { port: chrome.port, onlyCategories: ['performance'], logLevel: 'error' });
        const p = lireMesures(resultat?.lhr);
        passages.push(p);
        console.log(`  ${estValide(p) ? 'passage' : 'écarté, machine trop chargée'} : ${decrire(p)}`);
      }
      const v = verdict(passages);
      echec ||= !v.bon;
      if (!v.complet) {
        console.log(`MACHINE TROP CHARGÉE : ${v.valides} passage(s) d'indice ${INDICE_MIN} ou plus sur ${ESSAIS_MAX}, ${adresse}`);
      } else {
        console.log(`${v.bon ? 'ok' : 'TROP LENT'} : performance ${v.note}, LCP ${v.lcp} ms (médianes de ${PASSAGES} passages), ${adresse}`);
      }
    }
  } finally {
    await chrome.kill();
  }
  return echec;
}

if (import.meta.main) {
  const adresses = process.argv.slice(2);
  if (adresses.length === 0) {
    console.error('Usage : node scripts/lighthouse.mjs <adresse>…');
    process.exit(2);
  }
  process.exit((await mesurer(adresses)) ? 1 : 0);
}
