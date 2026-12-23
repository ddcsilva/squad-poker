import { TestBed } from '@angular/core/testing';
import { CartaPoker } from './carta-poker';

describe('CartaPoker', () => {
  it('exibe índices de canto via data-valor sem duplicar o texto acessível', () => {
    const fixture = TestBed.createComponent(CartaPoker);
    fixture.componentRef.setInput('valor', '5');
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    const moldura = host.querySelector('span[aria-hidden="true"]');

    expect(host.textContent?.trim()).toBe('5');
    expect(moldura?.getAttribute('data-valor')).toBe('5');
  });

  it('omite índices de canto no modo compacto', () => {
    const fixture = TestBed.createComponent(CartaPoker);
    fixture.componentRef.setInput('valor', '13');
    fixture.componentRef.setInput('compacta', true);
    fixture.detectChanges();

    const moldura = fixture.nativeElement.querySelector('span[aria-hidden="true"]');
    expect(moldura?.getAttribute('data-valor')).toBeNull();
  });

  it('não duplica o texto acessível "Café" na carta especial ☕', () => {
    const fixture = TestBed.createComponent(CartaPoker);
    fixture.componentRef.setInput('valor', '☕');
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.textContent?.trim()).toBe('Café');
    expect(host.querySelectorAll('app-icone')).toHaveLength(3);
  });

  it('reduz o tamanho do texto para valores com 3 ou mais caracteres', () => {
    const fixture = TestBed.createComponent(CartaPoker);
    fixture.componentRef.setInput('valor', '12,5');
    fixture.detectChanges();

    const valor: HTMLElement = fixture.nativeElement.querySelector('app-valor-carta');
    expect(valor.className).toContain('text-[30cqi]');
  });

  it('aplica estilos de seleção e destaque', () => {
    const fixture = TestBed.createComponent(CartaPoker);
    fixture.componentRef.setInput('valor', '8');
    fixture.componentRef.setInput('selecionada', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.className).toContain('from-marca');

    fixture.componentRef.setInput('selecionada', false);
    fixture.componentRef.setInput('destaque', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.className).toContain('border-marca-texto');
  });
});
