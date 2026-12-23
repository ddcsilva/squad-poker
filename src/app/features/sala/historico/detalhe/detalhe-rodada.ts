import { Component, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Rodada } from '@domain/sala/sala.model';
import { SafeHtml } from '@angular/platform-browser';
import { Icones } from '@shared/ui/icone/icones';

@Component({
    selector: 'app-detalhe-rodada',
    imports: [DatePipe],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './detalhe-rodada.html'
})
export class DetalheRodada {
  private iconesService = inject(Icones);

  readonly rodada = input.required<Rodada>();
  readonly donoId = input<string>('');
  readonly exportandoPNG = input<boolean>(false);

  readonly voltar = output<void>();
  readonly exportar = output<void>();

  get iconeVoltar(): SafeHtml {
    return this.iconesService.iconeVoltar;
  }

  get iconeDownload(): SafeHtml {
    return this.iconesService.iconeDownload;
  }

  get iconeCarregando(): SafeHtml {
    return this.iconesService.iconeCarregando;
  }

  get iconeCoroa(): SafeHtml {
    return this.iconesService.iconeCoroa;
  }

  obterInicialNome(nome: string): string {
    return nome.charAt(0).toUpperCase();
  }
}
