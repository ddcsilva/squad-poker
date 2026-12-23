import { TestBed } from '@angular/core/testing';
import { CartaPoker } from './carta-poker';

describe('CartaPoker', () => {
  function exibir(valor: string, compacta = false) {
    const fixture = TestBed.createComponent(CartaPoker);
    fixture.componentRef.setInput('valor', valor);
    fixture.componentRef.setInput('compacta', compacta);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    return { fixture, host, face: host.querySelector('svg')! };
  }

  it.each(['1', '2', '3', '5', '8', '13', '21', '?', '☕'])('desenha %s com um único valor acessível', valor => {
    const { face } = exibir(valor);
    expect(face.getAttribute('viewBox')).toBe('0 0 100 140');
    expect(face.getAttribute('role')).toBe('img');
    expect(face.getAttribute('aria-label')).toBe(valor === '☕' ? 'Café' : valor);
    expect(face.querySelectorAll('rect')).toHaveLength(4);
    if (valor === '☕') {
      expect(face.querySelector('path')?.getAttribute('stroke')).toBe('currentColor');
      expect(face.textContent?.trim()).toBe('');
    } else {
      expect(face.textContent?.trim()).toBe(valor);
    }
  });

  it('mantém a pontuação legível em miniaturas, inclusive quando personalizada', () => {
    const tamanho = (valor: string) => {
      const { face } = exibir(valor, true);
      expect(face.querySelector('rect')).toBeNull();
      expect(face.textContent?.trim()).toBe(valor);
      return Number(face.querySelector('text')?.getAttribute('font-size'));
    };
    expect(tamanho('13')).toBeGreaterThan(tamanho('12,5'));
    expect(tamanho('12,5')).toBeGreaterThan(tamanho('99,99'));
  });

  it('distingue a escolha pessoal do destaque de quem teve mais votos', () => {
    const { fixture, host, face } = exibir('8');
    expect(face.querySelector('path')).toBeNull();
    fixture.componentRef.setInput('selecionada', true);
    fixture.detectChanges();
    expect(face.querySelector('path')).not.toBeNull();
    expect(host.classList.contains('text-white')).toBe(true);

    fixture.componentRef.setInput('selecionada', false);
    fixture.componentRef.setInput('destaque', true);
    fixture.detectChanges();
    expect(face.querySelector('path')).toBeNull();
    expect(host.classList.contains('text-marca-texto')).toBe(true);
  });
});
