export interface Service {
    id: string;
    title: string;
    subtitle?: string;
    description: string;
    image: string;
    slug: string;
  }
  
  export const SERVICES: Service[] = [
    {
      id: 'blanchisserie',
      title: 'LA BLANCHISSERIE',
      description:
        'C\'est un nettoyage humide avec l\'utilisation des détergents, de détachants et de désinfectants',
      image: 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?w=800&h=600&fit=crop',
      slug: 'blanchisserie',
    },
    {
      id: 'nettoyage-sec',
      title: 'LE NETTOYAGE A SEC',
      description:
        'c\'est un nettoyage humide à base  de divers solvants avec l\'utilisation des détachants.',
      image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&h=600&fit=crop',
      slug: 'nettoyage-sec',
    },
    {
      id: 'nettoyage-industriel',
      title: 'LE NETTOYAGE INDUSTRIEL',
      description:
        'c\'est le département le plus imposant de notre structure: il nécessite de lourds investissements sur le plan infranstructuel et humain pour assurer, en plus des particuliers, l\'entretien à grande échelle du linge des établissements hôteliers, hospitaliers et de restauration selon les normes internationales les plus strictes.',
      image: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?w=800&h=600&fit=crop',
      slug: 'nettoyage-industriel',
    },
    
    {
      id: 'raccommodage',
      title: 'LE SERVICE PLUS',
      subtitle: '',
      description:
        'Services à valeur ajouté dédies à notre aimable pour des besoins de stoppage ou de Raccommodage avec possibilité de remplacé des boutons ou fermetures toutefois ce services peut être à la demande du client ou non suivant les cas.',
      image: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&h=600&fit=crop',
      slug: 'raccommodage',
    },
  ];