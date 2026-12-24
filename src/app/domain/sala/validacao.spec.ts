import { lerPontuacao, limparTexto, validarCodigo, validarDescricao, validarNome } from './validacao';

describe('validação', () => {
  it.each(['Ana', 'João D’Ávila', 'Dr. Silva', 'Łukasz', '山田 太郎'])('aceita o nome %s', nome => {
    expect(validarNome(nome)).toBeUndefined();
  });

  it.each(['', '   ', 'A', 'x'.repeat(51)])('recusa o nome "%s"', nome => {
    expect(validarNome(nome)).toEqual(expect.any(String));
  });

  it.each(['API responde em <200ms e >50ms', 'config = prod', '<script> no editor'])(
    'aceita e preserva a descrição "%s"',
    descricao => {
      expect(validarDescricao(descricao)).toBeUndefined();
      expect(limparTexto(descricao)).toBe(descricao);
    }
  );

  it('une a letra ao acento quando o texto colado os traz separados', () => {
    expect(limparTexto('Joa\u0303o')).toBe('Jo\u00e3o');
  });

  it('conta o tamanho da descrição sem os espaços das pontas', () => {
    expect(validarDescricao('  a  ')).toEqual(expect.any(String));
    expect(validarDescricao('x'.repeat(201))).toEqual(expect.any(String));
  });

  it('aceita o link de convite no lugar do código', () => {
    expect(validarCodigo('https://squad-poker.web.app/sala/K7QM2XPD')).toBeUndefined();
    expect(validarCodigo('K7QM')).toEqual(expect.any(String));
  });
});

describe('lerPontuacao', () => {
  it.each([
    ['5', '5'],
    [' 13 ', '13'],
    ['1,5', '1,5'],
    ['1.5', '1,5'],
    ['0.50', '0,5'],
    ['100', '100'],
    ['?', '?'],
    ['☕', '☕'],
    ['', ''],
  ])('lê "%s" como "%s"', (texto, esperado) => {
    expect(lerPontuacao(texto)).toBe(esperado);
  });

  it.each(['5abc', '101', '-1', '1,2,3', 'cinco'])('recusa "%s"', texto => {
    expect(lerPontuacao(texto)).toBeUndefined();
  });
});
