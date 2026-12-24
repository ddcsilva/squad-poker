import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Confirmacoes } from './confirmacoes';
import { Dialogo } from './dialogo';

@Component({
  imports: [Dialogo],
  template: `
    @if (aberto()) {
      <app-dialogo titulo="Confirmar ação" (fechou)="respostas.push($event)">
        <p>Conteúdo</p>
      </app-dialogo>
    }
  `,
})
class PaginaDialogo {
  readonly aberto = signal(true);
  readonly respostas: string[] = [];
}

describe('Confirmacoes', () => {
  it('resolve com true ao confirmar e com false ao cancelar ou substituir', async () => {
    const confirmacoes = TestBed.inject(Confirmacoes);

    const primeira = confirmacoes.pedir({ titulo: 'A?', mensagem: 'Msg', confirmar: 'Sim' });
    const segunda = confirmacoes.pedir({ titulo: 'B?', mensagem: 'Msg', confirmar: 'Ok' });

    expect(await primeira).toBe(false);
    expect(confirmacoes.pergunta()?.titulo).toBe('B?');

    confirmacoes.responder(true);
    expect(await segunda).toBe(true);
    expect(confirmacoes.pergunta()).toBeUndefined();
  });
});

describe('Dialogo', () => {
  it('associa o título por aria-labelledby e fecha ao clicar fora quando closedBy não existe', () => {
    const fixture = TestBed.createComponent(PaginaDialogo);
    fixture.detectChanges();

    const dialogo: HTMLDialogElement = fixture.nativeElement.querySelector('dialog');
    const titulo: HTMLHeadingElement = fixture.nativeElement.querySelector('h2');

    expect(dialogo.getAttribute('aria-labelledby')).toBe(titulo.id);
    expect(dialogo.open).toBe(true);

    vi.spyOn(dialogo, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      right: 400,
      top: 100,
      bottom: 300,
      width: 300,
      height: 200,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    });

    const arrastar = (inicio: number, fim: number) => {
      dialogo.dispatchEvent(new MouseEvent('pointerdown', { clientX: inicio, clientY: inicio, bubbles: true }));
      dialogo.dispatchEvent(new MouseEvent('click', { clientX: fim, clientY: fim, bubbles: true }));
    };
    arrastar(200, 200);
    expect(dialogo.open).toBe(true);
    // Selecionar um texto e soltar o mouse fora da janela não pode descartar o que foi digitado.
    arrastar(200, 10);
    expect(dialogo.open).toBe(true);

    arrastar(10, 10);
    expect(dialogo.open).toBe(false);
    expect(fixture.componentInstance.respostas).toEqual(['']);
  });
});
