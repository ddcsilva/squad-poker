import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Botao } from './botao';

@Component({
  imports: [Botao],
  template: `
    <form (submit)="envios = envios + 1; $event.preventDefault()">
      <button appBotao type="submit" [ocupado]="ocupado()" (click)="cliques = cliques + 1">Salvar</button>
    </form>
  `,
})
class Pagina {
  readonly ocupado = signal(false);
  cliques = 0;
  envios = 0;
}

describe('Botao', () => {
  it('ocupado, recusa cliques e envios sem perder o foco', () => {
    const fixture = TestBed.createComponent(Pagina);
    fixture.detectChanges();
    const pagina = fixture.componentInstance;
    const botao: HTMLButtonElement = fixture.nativeElement.querySelector('button');

    botao.focus();
    pagina.ocupado.set(true);
    fixture.detectChanges();
    botao.click();

    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(botao);
    expect(pagina).toMatchObject({ cliques: 0, envios: 0 });

    pagina.ocupado.set(false);
    fixture.detectChanges();
    botao.click();

    expect(pagina).toMatchObject({ cliques: 1, envios: 1 });
  });
});
