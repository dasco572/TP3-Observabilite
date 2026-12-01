import { Injectable } from '@angular/core';

import { CategorieEchec } from '../../parc/parc-errors';

export type Action = 'rafraichir' | 'louer' | 'rendre' | 'voir_rapport';
export type Etape = 'operation' | 'rechargement';

/** Journal A2 du geste utilisateur, sans corps, message distant ni contexte de trace. */
@Injectable({ providedIn: 'root' })
export class BrowserLogger {
  echec(action: Action, etape: Etape, categorie: CategorieEchec): void {
    console.error(
      JSON.stringify({
        niveau: 'ERROR',
        message: 'interface.action_echouee',
        'interface.action': action,
        'interface.etape': etape,
        'echec.categorie': categorie,
      }),
    );
  }
}
