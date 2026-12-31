import { AnnonceBailleur } from '../app/api/modeles';
import { photoServeur } from './file-photos';

/** Une chambre non meublée de propriétaire à Melen, en ligne, telle que l'API la rend au bailleur. */
export function annonceBailleur(changements: Partial<AnnonceBailleur> = {}): AnnonceBailleur {
  return {
    publisher: 'proprietaire',
    furnished: false,
    type: 'chambre',
    quartier: 'melen',
    quartier_propose: null,
    ville: 'yaounde',
    quartier_status: 'valide',
    landmark: 'Derrière la pharmacie',
    price_month: 25000,
    advance_months: 2,
    deposit_months: 1,
    agent_commission: null,
    price_night: null,
    price_week: null,
    stay_deposit: null,
    equipments: ['forage'],
    title: 'Chambre moderne',
    description: 'Une chambre propre et calme, près de la route principale.',
    whatsapp_phone: '+237699123456',
    call_phone: '+237699123456',
    photos: [photoServeur('t1'), photoServeur('t2')],
    reference: 'BN-4821',
    slug: 'chambre-moderne',
    status: 'en_ligne',
    hidden_reason: null,
    refusal: null,
    pending: null,
    counters: { views: 12, whatsapp: 3, calls: 1 },
    entry: null,
    submitted_at: '2026-12-19T18:00:00+01:00',
    published_at: '2026-12-20T09:00:00+01:00',
    confirmed_at: null,
    confirm_before: '2027-01-03T09:00:00+01:00',
    source: 'formulaire',
    ...changements,
  };
}
