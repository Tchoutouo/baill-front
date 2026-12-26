// Remet baill_e2e à neuf (référentiel et annonces de démonstration), juste avant que l'API des parcours démarre :
// playwright.config.ts lance ce script, puis « php artisan serve », dans baill-back. Playwright démarre les serveurs
// avant globalSetup, et l'API, qui garde son cache dans la base, ne répond qu'une fois les tables créées.
// La base est écrite ici et jamais lue de l'environnement : aucune autre base ne peut être vidée.
import { execFileSync } from 'node:child_process';

const BASE = 'baill_e2e';
const env = { ...process.env, DB_DATABASE: BASE };
const artisan = (...args) => execFileSync('php', ['artisan', ...args], { env, encoding: 'utf8' });

// Garde-fous, avant de vider quoi que ce soit : la base que Laravel ouvre vraiment avec cet environnement,
// et la clé de l'IA vide (la recherche lit alors les phrases sans aucun appel payant).
const sortie = artisan(
  'tinker',
  '--execute=echo "BASE=".DB::connection()->getDatabaseName()." IA=".(blank(config("agent.anthropic_key")) ? "non" : "oui");',
);
const base = /BASE=(\S+)/.exec(sortie)?.[1];
const ia = /IA=(\S+)/.exec(sortie)?.[1];
if (base !== BASE) {
  console.error(`Laravel ouvre la base « ${base ?? '?'} » et non ${BASE} : rien n'a été vidé.`);
  process.exit(1);
}
if (ia !== 'non') {
  console.error("La clé de l'IA n'est pas vide pour l'API des parcours : rien n'a été lancé.");
  process.exit(1);
}
artisan('migrate:fresh', '--seed', '--force');
