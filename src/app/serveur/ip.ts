/** L'adresse du visiteur vue par Express, sans le préfixe « ::ffff: » des adresses IPv4 ; null si elle manque. */
export function ipVisiteur(ip: string | undefined): string | null {
  if (!ip) {
    return null;
  }
  return ip.startsWith('::ffff:') && ip.includes('.') ? ip.slice('::ffff:'.length) : ip;
}
