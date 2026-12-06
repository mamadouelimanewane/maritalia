import { useStore } from '../../store'
import { APP_CONFIG } from '../../lib/config'
import { EntreePortail } from '../../components/EntreePortail'
import type { Role } from '../../data/seed'

const STATS = [
  { valeur: '1984', libelle: 'Création à Dakar' },
  { valeur: '4 ports', libelle: 'Dakar, Sendou, Ziguinchor, St-Louis' },
  { valeur: 'Triple ISO', libelle: '9001 • 14001 • 45001' },
  { valeur: 'ECU Worldwide', libelle: 'Agent exclusif Sénégal' }
]

export function Connexion() {
  const users = useStore((s) => s.users)
  return (
    <EntreePortail
      badge="MARITALIA DIGITAL • ACCÈS UNIFIÉ"
      titre={<>Plateforme maritime, portuaire <span>&amp; logistique</span></>}
      description={
        APP_CONFIG.isDemo
          ? 'Choisissez un profil de démonstration pour explorer tous les modules.'
          : 'Connectez-vous avec vos identifiants nominatifs Maritalia Group SA ou votre accès Client / Armateur.'
      }
      stats={STATS}
      comptes={users}
      defautEmail="dg@maritaliagroup.com"
      defautMotDePasse={APP_CONFIG.isDemo ? 'demo' : ''}
      destination={(r: Role) => (r === 'client' ? '/client' : '/hub')}
    />
  )
}

export function EntreeInterne() {
  const users = useStore((s) => s.users)
  const internes = users.filter((u) => u.role !== 'client')
  return (
    <EntreePortail
      badge="ESPACE INTERNE MARITALIA"
      titre={<>Piloter les escales, <span>le Môle 10 &amp; ORBUS</span></>}
      description="Espace réservé à la Direction Générale et aux équipes opérationnelles de Maritalia Group SA."
      stats={STATS}
      comptes={internes}
      rolesAutorises={['dg', 'consignation', 'shipchandling', 'transit', 'qhse', 'admin']}
      messageRefus="Ce compte client doit passer par l'Espace Clients & Armateurs."
      defautEmail="dg@maritaliagroup.com"
      defautMotDePasse={APP_CONFIG.isDemo ? 'demo' : ''}
      destination={() => '/hub'}
    />
  )
}

export function EntreeClients() {
  const users = useStore((s) => s.users)
  const clients = users.filter((u) => u.role === 'client')
  return (
    <EntreePortail
      badge="ESPACE CLIENTS & ARMATEURS"
      titre={<>Suivez vos navires, <span>BL &amp; devis en direct</span></>}
      description="Accès dédié aux armateurs, affréteurs et importateurs ECU Worldwide : tracking ORBUS/BAD, devis shipchandling IMPA et simulateur PDA."
      stats={STATS}
      comptes={clients}
      rolesAutorises={['client']}
      messageRefus="Les équipes internes doivent utiliser l'Espace Maritalia."
      defautEmail="client@pescamed.it"
      defautMotDePasse={APP_CONFIG.isDemo ? 'demo' : ''}
      destination={() => '/client'}
    />
  )
}
