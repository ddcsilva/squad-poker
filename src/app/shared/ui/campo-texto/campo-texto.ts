import { Component, computed, ElementRef, input, model, viewChild } from '@angular/core';
import { FormValueControl, ValidationError } from '@angular/forms/signals';

let quantidade = 0;

/** Campo de texto com rótulo e mensagem de erro, para usar com [formField]. */
@Component({
  selector: 'app-campo-texto',
  templateUrl: './campo-texto.html',
  host: { class: 'block' },
})
export class CampoTexto implements FormValueControl<string> {
  readonly value = model('');
  readonly touched = input(false);
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);

  readonly rotulo = input.required<string>();
  readonly exemplo = input('');
  /** O que o navegador pode preencher sozinho, como em autocomplete. */
  readonly preenchimento = input('off');
  readonly autocapitalize = input<string | null>(null);
  readonly spellcheck = input<boolean | null>(null);
  readonly maxlength = input<number | null>(null);

  protected readonly id = `campo-${quantidade++}`;
  /** O campo só é tocado no envio, então ninguém vê erro antes de terminar de preencher. */
  protected readonly erro = computed(() => (this.touched() ? this.errors()[0]?.message : undefined));

  private readonly entrada = viewChild.required<ElementRef<HTMLInputElement>>('entrada');

  focus(opcoes?: FocusOptions): void {
    this.entrada().nativeElement.focus(opcoes);
  }
}
