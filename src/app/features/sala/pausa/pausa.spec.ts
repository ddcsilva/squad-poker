import { SalaRepositoryFake } from '@domain/sala/sala-repository.fake';
import { abrirApp, estabilizar } from '../../../../testes/sala-em-memoria';

const CODIGO = 'K7QM2XPD';

describe('Pausa para o café', () => {
  let repositorio: SalaRepositoryFake;

  beforeEach(async () => {
    repositorio = new SalaRepositoryFake();
    await repositorio.criar(CODIGO, 'Login', { id: 'ana', nome: 'Ana', tipo: 'participante' });
    await repositorio.entrar(CODIGO, { id: 'bruno', nome: 'Bruno', tipo: 'participante' });
    await repositorio.pedirPausa(CODIGO, 1, 'bruno', 1);
  });

  it('mantém a duração quando outra pessoa adere e limpa a escolha em outro pedido', async () => {
    const { tela } = await abrirApp('ana', `/sala/${CODIGO}`, repositorio);
    expect(tela.botao('Iniciar pausa').getAttribute('aria-disabled')).toBe('true');
    await tela.clicar('10 min');
    await repositorio.pedirPausa(CODIGO, 1, 'ana', 1);
    await estabilizar();
    expect(tela.texto).toContain('2 pessoas solicitaram uma pausa.');
    expect(tela.botao('10 min').getAttribute('aria-pressed')).toBe('true');

    await tela.clicar('Recusar');
    await repositorio.pedirPausa(CODIGO, 1, 'bruno', 2);
    await estabilizar();
    expect(tela.botao('10 min').getAttribute('aria-pressed')).toBe('false');
    expect(tela.botao('Iniciar pausa').getAttribute('aria-disabled')).toBe('true');
  });

  it('permite repetir a confirmação se a aprovação ou o encerramento falhar', async () => {
    const { tela } = await abrirApp('ana', `/sala/${CODIGO}`, repositorio);
    await tela.clicar('15 min');
    repositorio.proximaFalha = new Error('rede');
    await tela.clicar('Iniciar pausa');
    expect(tela.texto).toContain('Algo deu errado');
    expect(tela.botao('15 min').getAttribute('aria-pressed')).toBe('true');
    await tela.clicar('Iniciar pausa');
    expect(tela.texto).not.toContain('Algo deu errado');
    expect(tela.texto).toContain('Pausa para o café');

    await tela.clicar('Encerrar pausa');
    repositorio.proximaFalha = new Error('rede');
    await tela.clicar('Encerrar');
    expect(tela.texto).toContain('Algo deu errado');
    await tela.clicar('Encerrar');
    expect(tela.texto).not.toContain('Pausa para o café');
    expect(tela.texto).not.toContain('Algo deu errado');
  });
});
