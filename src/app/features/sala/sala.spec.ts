import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SalaRepositoryFake } from '@domain/sala/sala-repository.fake';
import { Avisos } from '@shared/ui/avisos/avisos';
import { Confirmacoes } from '@shared/ui/dialogo/confirmacoes';
import { abrirApp, estabilizar } from '../../../testes/sala-em-memoria';

const CODIGO = 'K7QM2XPD';

describe('Sala', () => {
  let repositorio: SalaRepositoryFake;

  beforeEach(async () => {
    repositorio = new SalaRepositoryFake();
    await repositorio.criar(CODIGO, 'Login com Google', { id: 'ana', nome: 'Ana', tipo: 'participante' });
    await repositorio.entrar(CODIGO, { id: 'bruno', nome: 'Bruno', tipo: 'participante' });
  });

  it('leva quem ainda não entrou para a entrada, com o código do convite', async () => {
    await abrirApp('carla', `/sala/k7qm-2xpd`, repositorio);

    expect(TestBed.inject(Router).url).toBe('/?sala=k7qm-2xpd');
  });

  it('explica a quem foi removido por que saiu da sala', async () => {
    await abrirApp('bruno', `/sala/${CODIGO}`, repositorio);

    await repositorio.removerParticipante(CODIGO, 'bruno');
    await estabilizar();

    expect(TestBed.inject(Router).url).toBe(`/?sala=${CODIGO}`);
    expect(TestBed.inject(Avisos).visiveis()).toMatchObject([{ texto: 'O moderador removeu você da sala.' }]);
  });

  it('mostra os controles de moderação só ao criador', async () => {
    const { tela } = await abrirApp('bruno', `/sala/${CODIGO}`, repositorio);

    expect(tela.botoes('Revelar votos')).toHaveLength(0);
    expect(tela.botoes('Remover Ana')).toHaveLength(0);
  });

  it('marca a carta escolhida', async () => {
    const { tela } = await abrirApp('bruno', `/sala/${CODIGO}`, repositorio);

    await tela.clicar('8');

    expect(tela.botao('8').getAttribute('aria-pressed')).toBe('true');
    expect(tela.botao('5').getAttribute('aria-pressed')).toBe('false');
    expect(tela.texto).toContain('Seu voto: 8');
    expect(tela.texto).toContain('1 de 2 votaram');
  });

  it('diz que o voto dado sem internet será enviado depois', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { tela } = await abrirApp('bruno', `/sala/${CODIGO}`, repositorio);
    await tela.clicar('8');
    expect(tela.texto).toContain('Seu voto: 8. Será enviado quando a internet voltar. Não feche a página.');

    online.mockRestore();
    window.dispatchEvent(new Event('online'));
    await estabilizar();
    expect(tela.texto).not.toContain('Será enviado');
  });

  it('leva o foco ao resultado quando a carta em foco sai da tela', async () => {
    const { tela } = await abrirApp('bruno', `/sala/${CODIGO}`, repositorio);
    tela.botao('8').focus();

    await repositorio.revelar(CODIGO);
    await estabilizar();

    expect(document.activeElement?.textContent.trim()).toBe('Resultado da rodada 1');
  });

  it('confirma antes de revelar com votos faltando, dizendo de quem', async () => {
    const { tela } = await abrirApp('ana', `/sala/${CODIGO}`, repositorio);
    await tela.clicar('5');
    await tela.clicar('Revelar votos');

    const confirmacoes = TestBed.inject(Confirmacoes);
    expect(confirmacoes.pergunta()?.mensagem).toContain('Bruno ainda não votou.');
    confirmacoes.responder(false);
    await estabilizar();
    expect(tela.texto).toContain('Rodada 1');

    await tela.clicar('Revelar votos');
    confirmacoes.responder(true);
    await estabilizar();
    expect(tela.texto).toContain('Resultado da rodada 1');
    expect(tela.texto).toContain('Só uma pessoa votou, e escolheu 5.');
  });

  it('recusa uma pontuação inválida e aceita decimal com ponto', async () => {
    const { tela } = await abrirVotacaoRevelada();

    await tela.preencher('Pontuação final', 'abc');
    expect(tela.texto).toContain('Use um número de 0 a 100 ou uma carta.');

    const campo = tela.campo('Pontuação final');
    campo.value = '1.5';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    await estabilizar();
    expect(tela.texto).not.toContain('Use um número de 0 a 100');

    campo.dispatchEvent(new Event('change', { bubbles: true }));
    await estabilizar();
    expect(tela.campo('Pontuação final').value).toBe('1,5');
  });

  it('exibe selo de consenso quando duas ou mais pessoas votam igual', async () => {
    const { tela } = await abrirVotacaoRevelada();
    expect(tela.texto).toContain('Consenso do time');
  });

  it('avisa quando não há participantes para votar', async () => {
    await repositorio.entrar(CODIGO, { id: 'ana', nome: 'Ana', tipo: 'espectador' });
    await repositorio.entrar(CODIGO, { id: 'bruno', nome: 'Bruno', tipo: 'espectador' });
    const { tela } = await abrirApp('ana', `/sala/${CODIGO}`, repositorio);

    expect(tela.texto).toContain('Aguardando participantes para votar');
  });

  it('ajusta o rótulo de compartilhamento quando a sala está encerrada', async () => {
    await repositorio.encerrar(CODIGO, undefined);
    const { tela } = await abrirApp('ana', `/sala/${CODIGO}`, repositorio);

    expect(tela.botoes('Copiar link')).toHaveLength(1);
  });

  it('preserva a nova pontuação que o moderador digita enquanto a anterior é salva', async () => {
    const { tela } = await abrirVotacaoRevelada();
    const salvar = repositorio.definirPontuacao.bind(repositorio);
    let confirmar!: () => void;
    const pendente = new Promise<void>(resolver => (confirmar = resolver));
    vi.spyOn(repositorio, 'definirPontuacao').mockImplementationOnce(async (codigo, valor) => {
      await pendente;
      await salvar(codigo, valor);
    });

    await tela.preencher('Pontuação final', '5');
    const campo = tela.campo('Pontuação final');
    campo.value = '6,5';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    confirmar();
    await estabilizar();

    expect(campo.value).toBe('6,5');
  });

  it('volta à pontuação sugerida quando o moderador apaga a dele', async () => {
    const { tela } = await abrirVotacaoRevelada();
    await tela.preencher('Pontuação final', '13');
    await tela.preencher('Pontuação final', '');

    expect(tela.campo('Pontuação final').value).toBe('8');
  });

  it('inicia outra rodada e guarda a anterior no histórico', async () => {
    const { tela } = await abrirVotacaoRevelada();

    await tela.clicar('Nova rodada');
    await tela.clicar('Iniciar rodada');
    expect(tela.texto).toContain('Descreva o que o time vai estimar.');

    await tela.preencher('O que o time vai estimar agora?', 'Recuperar senha');
    await tela.clicar('Iniciar rodada');
    expect(tela.texto).toContain('Rodada 2');
    expect(tela.botoes('Iniciar rodada')).toHaveLength(0);

    await TestBed.inject(Router).navigateByUrl(`/sala/${CODIGO}/historico/1`);
    await estabilizar();
    expect(tela.texto).toContain('Consenso: as 2 pessoas escolheram 8.');
  });

  it('mantém o motivo da falha dentro da janela de nova rodada', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    const { tela } = await abrirVotacaoRevelada();
    await tela.clicar('Nova rodada');
    await tela.preencher('O que o time vai estimar agora?', 'Recuperar senha');

    repositorio.proximaFalha = new Error('rede');
    await tela.clicar('Iniciar rodada');

    expect(tela.texto).toContain('Algo deu errado. Tente de novo.');
    expect(tela.campo('O que o time vai estimar agora?').value).toBe('Recuperar senha');
  });

  it('deixa ver o histórico de uma sala encerrada, mesmo sem ter participado', async () => {
    await repositorio.revelar(CODIGO);
    await repositorio.encerrar(CODIGO, { votos: [], sugestao: '3' });
    const { tela } = await abrirApp('carla', `/sala/${CODIGO}/historico`, repositorio);

    expect(tela.texto).toContain('Rodadas concluídas');
    expect(tela.texto).toContain('Login com Google');
  });

  async function abrirVotacaoRevelada() {
    await repositorio.votar(CODIGO, 1, 'ana', '8');
    await repositorio.votar(CODIGO, 1, 'bruno', '8');
    await repositorio.revelar(CODIGO);
    return abrirApp('ana', `/sala/${CODIGO}`, repositorio);
  }
});
