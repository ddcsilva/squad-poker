import { TestBed } from '@angular/core/testing';
import { ParticipanteNaSala } from '../sala-store';
import { ListaParticipantes } from './lista-participantes';

describe('Revelação na lista de participantes', () => {
  it.each([1, 6, 20])('distribui %i votos na ordem da lista, sem contar espectadores nem ausências', async total => {
    const fixture = TestBed.createComponent(ListaParticipantes);
    const lista: HTMLElement = fixture.nativeElement;
    const pessoas = Array.from({ length: total + 2 }, (_, i): ParticipanteNaSala => ({
      id: String(i),
      nome: 'Pessoa ' + i,
      tipo: i === 1 ? 'espectador' : 'participante',
      entrouEm: new Date(i),
      cor: '#254ecb',
      dono: i === 0,
      cicloVotado: i === 1 || i === 2 ? 0 : 1,
      votou: i !== 1 && i !== 2,
    }));
    fixture.componentRef.setInput('status', 'votando');
    fixture.componentRef.setInput('participantes', pessoas);
    await fixture.whenStable();
    expect(lista.querySelector('app-carta-poker')).toBeNull();

    // O estado da sala e as cartas chegam por assinaturas separadas.
    fixture.componentRef.setInput('status', 'revelada');
    await fixture.whenStable();
    fixture.componentRef.setInput(
      'participantes',
      pessoas.map(p => (p.votou ? { ...p, voto: '5' } : p))
    );
    await fixture.whenStable();

    const cartas = [...lista.querySelectorAll<HTMLElement>('app-carta-poker')];
    const atrasos = cartas.map(carta => parseInt(carta.style.getPropertyValue('--atraso'), 10));
    expect(lista.hasAttribute('data-revelando')).toBe(true);
    expect(atrasos).toHaveLength(total);
    expect(atrasos[0]).toBe(0);
    if (total === 6) expect(atrasos).toEqual([0, 35, 70, 105, 140, 175]);
    if (total === 20) {
      expect(atrasos.at(-1)).toBe(175);
      expect(atrasos.slice(1).every((atraso, i) => [9, 10].includes(atraso - atrasos[i]))).toBe(true);
    }
  });
});
