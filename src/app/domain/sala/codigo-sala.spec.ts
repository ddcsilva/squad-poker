import { codigoSalaValido, formatarCodigoSala, gerarCodigoSala, normalizarCodigoSala } from './codigo-sala';

describe('código da sala', () => {
  it('gera códigos válidos e diferentes', () => {
    const codigos = Array.from({ length: 200 }, gerarCodigoSala);

    expect(codigos.every(codigoSalaValido)).toBe(true);
    expect(new Set(codigos).size).toBe(200);
  });

  it('agrupa o código para leitura', () => {
    expect(formatarCodigoSala('K7QM2XPD')).toBe('K7QM-2XPD');
  });

  it.each([
    ['K7QM-2XPD'],
    ['k7qm 2xpd '],
    ['https://squad-poker.web.app/sala/K7QM2XPD'],
    ['https://squad-poker.web.app/sala/K7QM2XPD/historico?x=1'],
    ['https://squad-poker.web.app/?sala=K7QM2XPD'],
  ])('entende %s', texto => {
    expect(normalizarCodigoSala(texto)).toBe('K7QM2XPD');
  });

  it.each(['', 'K7QM', 'K7QM2XPD9', 'K7QM2XP0', '29217fbd-a225-4938-bbd4-299e89e2c4c5'])('recusa "%s"', texto => {
    expect(codigoSalaValido(normalizarCodigoSala(texto))).toBe(false);
  });
});
