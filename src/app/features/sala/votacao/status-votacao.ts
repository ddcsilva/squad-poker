import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';

import { TipoParticipacao } from '@domain/sala/sala.model';
import { SafeHtml } from '@angular/platform-browser';
import { Icones } from '@shared/ui/icone/icones';

@Component({
    selector: 'app-status-votacao',
    imports: [],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './status-votacao.html'
})
export class StatusVotacao {
  private iconesService = inject(Icones);

  readonly numeroRodada = input<number>(1);
  readonly tipoUsuario = input<TipoParticipacao>();
  readonly voto = input<string>();
  readonly votosRevelados = input<boolean>(false);

  get iconeVotou(): SafeHtml {
    return this.iconesService.iconeVotou;
  }

  get iconeAguardando(): SafeHtml {
    return this.iconesService.iconeAguardando;
  }

  get iconeEspectador(): SafeHtml {
    return this.iconesService.iconeEspectador;
  }

  get iconeResultados(): SafeHtml {
    return this.iconesService.iconeResultados;
  }
}
