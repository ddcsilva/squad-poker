import { createEnvironmentInjector, EnvironmentInjector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Sessao } from '@core/sessao/sessao';
import { OperacaoInvalidaError } from '@domain/sala/sala-errors';
import { SalaRepository } from '@domain/sala/sala-repository';
import { SalaRepositoryFake } from '@domain/sala/sala-repository.fake';
import { Avisos } from '@shared/ui/avisos/avisos';
import { SalaStore } from './sala-store';

const CODIGO = 'K7QM2XPD';

describe('SalaStore', () => {
  let repositorio: SalaRepositoryFake;
  let ana: SalaStore, bruno: SalaStore;

  beforeEach(async () => {
    repositorio = new SalaRepositoryFake();
    TestBed.configureTestingModule({ providers: [{ provide: SalaRepository, useValue: repositorio }] });
    await repositorio.criar(CODIGO, 'Login com Google', { id: 'ana', nome: 'Ana', tipo: 'participante' });
    await repositorio.entrar(CODIGO, { id: 'bruno', nome: 'Bruno', tipo: 'participante' });
    [ana, bruno] = await Promise.all([abrirComo('ana'), abrirComo('bruno')]);
  });

  it('abre a sala e reconhece quem está usando', () => {
    expect(ana.situacao()).toBe('dentro');
    expect(ana.souDono()).toBe(true);
    expect(bruno.souDono()).toBe(false);
    expect(bruno.participantes().map(({ nome, dono }) => [nome, dono])).toEqual([
      ['Ana', true],
      ['Bruno', false],
    ]);
  });

  it('não dá poder de moderador a quem usa o mesmo nome do criador', async () => {
    await repositorio.entrar(CODIGO, { id: 'impostora', nome: 'Ana', tipo: 'participante' });
    const impostora = await abrirComo('impostora');

    expect(impostora.souDono()).toBe(false);
    expect(impostora.participantes().filter(({ dono }) => dono)).toHaveLength(1);
  });

  it('mostra quem votou sem mostrar o voto até a revelação', async () => {
    await bruno.votar('8');
    await estavel();

    expect(ana.participantes()[1]).toMatchObject({ votou: true, voto: undefined });
    expect(ana.faltamVotar().map(({ nome }) => nome)).toEqual(['Ana']);
    expect(bruno.meuVoto()).toBe('8');

    await ana.revelar();
    await estavel();

    expect(ana.participantes()[1].voto).toBe('8');
    expect(ana.pontuacao()).toBe('8');
  });

  it('preserva a escolha durante o pedido e só libera a votação ao final da pausa', async () => {
    await Promise.all([bruno.votar('8'), bruno.votar('☕')]);
    await estavel();
    expect(ana.pausa()).toMatchObject({ tentativa: 1, estado: 'pendente', total: 1 });
    expect(ana.aguardandoPausa()).toBe(false);
    expect(bruno.aguardandoPausa()).toBe(true);
    await bruno.votar('5');
    await ana.votar('13');
    await estavel();
    expect(bruno.meuVoto()).toBe('8');
    expect(ana.meuVoto()).toBe('13');
    expect(await ana.revelar()).toBe(false);
    await expect(bruno.responderPausa(1, 10)).rejects.toThrow();
    await ana.responderPausa(1, 10);
    await estavel();
    expect(bruno.pausa()).toMatchObject({ estado: 'ativa', minutos: 10 });
    expect(ana.baralhoBloqueado()).toBe(true);
    await ana.votar('8');
    await expect(bruno.responderPausa(1, 'encerrar')).rejects.toThrow();
    await ana.responderPausa(1, 'encerrar');
    await estavel();
    expect(bruno.pausa()).toBeUndefined();
    expect(bruno.sala()?.ciclo).toBe(1);
    await ana.revelar();
    await estavel();
    expect(ana.votosDaRodada().map(v => v.valor)).toEqual(['13', '8']);
  });

  it('não perde o pedido entre abas nem aceita uma decisão de outra tentativa', async () => {
    const aba = await abrirComo('bruno');
    await Promise.all([bruno.votar('☕'), aba.votar('☕')]);
    await estavel();
    expect(ana.pausa()?.total).toBe(1);
    expect(bruno.aguardandoPausa()).toBe(true);
    expect(aba.aguardandoPausa()).toBe(true);
    await ana.responderPausa(1, 'recusar');
    await estavel();
    expect(aba.baralhoBloqueado()).toBe(false);
    await bruno.votar('☕');
    await estavel();
    await expect(ana.responderPausa(1, 5)).rejects.toThrow();
    expect(ana.pausa()).toMatchObject({ tentativa: 2, estado: 'pendente', total: 1 });
    await ana.responderPausa(2, 'recusar');
    await estavel();
  });

  it('não envia o pedido de café se o voto ainda em trânsito falhar', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    const pedir = vi.spyOn(repositorio, 'pedirPausa');
    repositorio.proximaFalha = new OperacaoInvalidaError('Falha no envio.');
    await Promise.all([bruno.votar('5'), bruno.votar('☕')]);
    await estavel();
    expect(pedir).not.toHaveBeenCalled();
    expect(bruno.baralhoBloqueado()).toBe(false);
  });

  it('retira o voto ao escolher a mesma carta', async () => {
    await bruno.votar('8');
    await estavel();
    await bruno.votar('8');
    await estavel();

    expect(bruno.meuVoto()).toBeUndefined();
    expect(ana.participantes()[1].votou).toBe(false);
  });

  it('recupera o próprio voto ao reabrir a sala', async () => {
    await bruno.votar('8');
    await estavel();
    const reaberta = await abrirComo('bruno');
    expect(reaberta.meuVoto()).toBe('8');

    await reaberta.votar('13');
    expect(reaberta.meuVoto()).toBe('13');
  });

  it('sincroniza a troca e a retirada do voto só entre abas da mesma pessoa', async () => {
    const canais = new Set<Canal>();
    class Canal {
      onmessage?: () => void;
      constructor(readonly name: string) {
        canais.add(this);
      }
      postMessage() {
        for (const outro of canais) {
          if (outro !== this && outro.name === this.name) outro.onmessage?.();
        }
      }
      close() {
        canais.delete(this);
      }
    }

    vi.stubGlobal('BroadcastChannel', Canal);
    try {
      const [aba1, aba2, colega] = await Promise.all([abrirComo('ana'), abrirComo('ana'), abrirComo('bruno')]);
      await colega.votar('3');
      await aba1.votar('5');
      await estavel();
      expect(aba2.meuVoto()).toBe('5');

      const ler = vi.spyOn(repositorio, 'lerMeuVoto');
      await aba2.votar('8');
      await estavel();
      expect(aba1.meuVoto()).toBe('8');
      expect(colega.meuVoto()).toBe('3');
      expect(ler.mock.calls).toEqual([[CODIGO, 1, 'ana']]);

      await aba1.votar('8');
      await estavel();
      expect(aba2.meuVoto()).toBeUndefined();
      await aba1.revelar();
      await estavel();
      expect(canais.size).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('permite tentar de novo se a leitura da carta falha ao reabrir a sala', async () => {
    await bruno.votar('8');
    await estavel();
    vi.spyOn(repositorio, 'lerMeuVoto').mockRejectedValueOnce(new OperacaoInvalidaError('Sem conexão.'));
    const reaberta = await abrirComo('bruno');

    expect(reaberta.situacao()).toBe('erro');
    expect(reaberta.erro()).toMatchObject({ mensagem: 'Sem conexão.', definitivo: false });
    reaberta.tentarDeNovo();
    await estavel();
    expect(reaberta.situacao()).toBe('dentro');
    expect(reaberta.meuVoto()).toBe('8');
  });

  it('não leva a carta para outra sala no mesmo ciclo ao trocar de convite', async () => {
    await ana.votar('5');
    await estavel();
    const outra = 'ABCD2345';
    await repositorio.criar(outra, 'Recuperar senha', { id: 'ana', nome: 'Ana', tipo: 'participante' });
    await repositorio.votar(outra, 1, 'ana', '13');

    ana.abrir(signal(outra));
    await estavel();

    expect(ana.meuVoto()).toBe('13');
    await ana.votar('5');
    expect(ana.meuVoto()).toBe('5');
  });

  it('não reaproveita a escolha se o participante sai e volta à mesma votação', async () => {
    await bruno.votar('8');
    await estavel();
    await ana.removerParticipante('bruno');
    await estavel();
    await repositorio.entrar(CODIGO, { id: 'bruno', nome: 'Bruno', tipo: 'participante' });
    await estavel();

    expect(bruno.meuVoto()).toBeUndefined();
    await bruno.votar('8');
    await estavel();
    expect(ana.faltamVotar().map(({ nome }) => nome)).toEqual(['Ana']);
  });

  it('revela apenas depois de gravar a última carta de uma troca rápida', async () => {
    const votar = repositorio.votar.bind(repositorio);
    const chamadas: string[] = [];
    vi.spyOn(repositorio, 'votar').mockImplementation(async (codigo, ciclo, id, valor) => {
      await new Promise(resolve => setTimeout(resolve, 10));
      chamadas.push(`votar ${valor}`);
      return votar(codigo, ciclo, id, valor);
    });
    const revelar = repositorio.revelar.bind(repositorio);
    vi.spyOn(repositorio, 'revelar').mockImplementation(codigo => {
      chamadas.push('revelar');
      return revelar(codigo);
    });

    await Promise.all([ana.votar('5'), ana.votar('8'), ana.revelar()]);
    await estavel();

    expect(chamadas).toEqual(['votar 5', 'votar 8', 'revelar']);
    expect(bruno.votosDaRodada()).toMatchObject([{ valor: '8' }]);
  });

  it('mantém a votação aberta se a troca de carta falha enquanto o moderador revela', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    await ana.votar('5');
    await estavel();
    repositorio.proximaFalha = new OperacaoInvalidaError('Falha no envio.');

    const [, revelou] = await Promise.all([ana.votar('8'), ana.revelar()]);
    await estavel();

    expect(revelou).toBe(false);
    expect(ana.sala()?.status).toBe('votando');
    expect(ana.meuVoto()).toBe('5');
  });

  it('libera os controles sem revelar se não receber confirmação do voto', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    let confirmar!: () => void;
    const pendente = new Promise<void>(resolver => (confirmar = resolver));
    vi.spyOn(repositorio, 'votar').mockReturnValueOnce(pendente);
    vi.useFakeTimers();
    try {
      const voto = ana.votar('5');
      const revelar = ana.revelar();
      await vi.advanceTimersByTimeAsync(5000);
      expect(await revelar).toBe(false);
      expect(ana.ocupado()).toBe(false);
      expect(ana.sala()?.status).toBe('votando');
      confirmar();
      await voto;
    } finally {
      vi.useRealTimers();
    }
  });

  it('não envia votos depois da revelação nem relê o próprio voto ao abrir o resultado', async () => {
    await votarERevelar();
    const gravar = vi.spyOn(repositorio, 'votar');
    const ler = vi.spyOn(repositorio, 'lerMeuVoto');
    const reaberta = await abrirComo('bruno');
    await reaberta.votar('8');
    await estavel();

    expect(gravar).not.toHaveBeenCalled();
    expect(ler).not.toHaveBeenCalled();
    expect(reaberta.meuVoto()).toBe('5');
  });

  it('volta a mostrar o voto gravado quando a troca de carta falha', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    await bruno.votar('8');
    await estavel();
    repositorio.proximaFalha = new OperacaoInvalidaError('A sala mudou.');
    await bruno.votar('13');
    await estavel();

    expect(bruno.meuVoto()).toBe('8');
    expect(TestBed.inject(Avisos).visiveis()).toMatchObject([{ texto: 'A sala mudou.' }]);
  });

  it('mostra a todos a pontuação escolhida pelo moderador', async () => {
    await votarERevelar();
    await ana.definirPontuacao('13');
    await estavel();

    expect(bruno.pontuacao()).toBe('13');
  });

  it('preserva a decisão mais recente em edições simultâneas e rejeita ciclos antigos', async () => {
    await votarERevelar();
    const anterior = ana.sala()!;
    await ana.definirPontuacao('13', '  Escopo   maior ');
    await estavel();
    await expect(ana.definirPontuacao('8', '', anterior)).rejects.toThrow('outra aba');
    await expect(bruno.definirPontuacao('13', 'Alteração')).rejects.toThrow();
    expect(bruno.sala()?.ajustePontuacao).toEqual({ sugestaoOriginal: '5', justificativa: 'Escopo maior' });
    await ana.votarDeNovo();
    await estavel();
    expect(ana.sala()?.ajustePontuacao).toBeUndefined();
    await votarERevelar();
    await expect(ana.definirPontuacao('8', '', anterior)).rejects.toThrow('votação mudou');
  });

  it('normaliza o valor e a volta à sugestão limpa a justificativa', async () => {
    await votarERevelar();
    await ana.definirPontuacao('6.50', 'Estimativa revisada');
    await estavel();
    expect(bruno.pontuacao()).toBe('6,5');
    await ana.definirPontuacao('5,00', 'Ignorada');
    await estavel();
    expect(bruno.sala()?.ajustePontuacao).toBeUndefined();
    expect(bruno.sala()?.pontuacaoFinal).toBe('');
    expect(bruno.pontuacao()).toBe('5');
  });

  it('separa a história a refinar e troca de ciclo sem reaproveitar votos ou ajustes', async () => {
    await ana.votar('8');
    await bruno.votar('?');
    await estavel();
    expect(ana.podeRefinar()).toBe(false);
    await ana.revelar();
    await estavel();
    expect(ana.podeRefinar()).toBe(true);
    expect(bruno.podeRefinar()).toBe(false);
    await expect(bruno.iniciarRodada('Outra história', true)).rejects.toThrow();
    await ana.definirPontuacao('5', 'Discussão');
    await estavel();
    await ana.iniciarRodada('Recuperar senha', true);
    await estavel();
    expect(bruno.aRefinar()).toEqual(['Login com Google']);
    expect(bruno.rodadas()).toEqual([]);
    expect(bruno.meuVoto()).toBeUndefined();
    expect(bruno.sala()).toMatchObject({ ciclo: 2, rodada: 2, status: 'votando', pontuacaoFinal: '' });
    expect(bruno.sala()?.ajustePontuacao).toBeUndefined();
    await votarERevelar();
    await expect(ana.iniciarRodada('Outra história', true, 1)).rejects.toThrow();
    await expect(ana.iniciarRodada('Outra história', true)).rejects.toThrow();
    await ana.encerrar();
    await estavel();
    expect(bruno.aRefinar()).toEqual(['Login com Google']);
    expect(bruno.rodadas()).toMatchObject([{ descricao: 'Recuperar senha', pontuacaoFinal: '5' }]);
  });

  it('começa a rodada seguinte limpa e guarda a anterior', async () => {
    await votarERevelar();
    await ana.definirPontuacao('13', 'Dependência externa');
    await estavel();
    await ana.iniciarRodada('Recuperar senha');
    await estavel();

    expect(bruno.sala()).toMatchObject({ rodada: 2, descricao: 'Recuperar senha', status: 'votando' });
    expect(bruno.meuVoto()).toBeUndefined();
    expect(bruno.sala()?.ajustePontuacao).toBeUndefined();
    expect(bruno.rodadas()[0].ajustePontuacao).toEqual({ sugestaoOriginal: '5', justificativa: 'Dependência externa' });
    expect(bruno.pontuacao()).toBe('');
    expect(bruno.rodadas()).toMatchObject([
      { numero: 1, descricao: 'Login com Google', pontuacaoFinal: '13', votos: [{ valor: '5' }, { valor: '5' }] },
    ]);
  });

  it('guarda a pontuação que o moderador acabou de digitar, mesmo com a conexão lenta', async () => {
    await votarERevelar();
    const gravar = repositorio.definirPontuacao.bind(repositorio);
    vi.spyOn(repositorio, 'definirPontuacao').mockImplementation(async (codigo, pontuacao) => {
      await new Promise(resolve => setTimeout(resolve, 20));
      return gravar(codigo, pontuacao);
    });

    const pontuacao = ana.definirPontuacao('13');
    expect(ana.ocupado()).toBe(true);
    await Promise.all([pontuacao, ana.iniciarRodada('Recuperar senha')]);
    await estavel();

    expect(bruno.rodadas()).toMatchObject([{ numero: 1, pontuacaoFinal: '13' }]);
    expect(bruno.pontuacao()).toBe('');
  });

  it('não aplica uma ação em fila a outra sala quando o convite muda', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    await votarERevelar();
    const outra = 'ABCD2345';
    await repositorio.criar(outra, 'Recuperar senha', { id: 'ana', nome: 'Ana', tipo: 'participante' });
    let liberar!: () => void;
    const gravacao = new Promise<void>(resolver => (liberar = resolver));
    vi.spyOn(repositorio, 'definirPontuacao').mockReturnValueOnce(gravacao);
    const encerrar = vi.spyOn(repositorio, 'encerrar');

    const primeira = ana.definirPontuacao('8');
    await Promise.resolve();
    const segunda = ana.encerrar();
    ana.abrir(signal(outra));
    await estavel();
    liberar();
    await primeira;

    expect(await segunda).toBe(false);
    expect(encerrar).not.toHaveBeenCalled();
    expect(ana.sala()?.status).toBe('votando');
  });

  it('votar de novo descarta os votos sem gerar histórico', async () => {
    await votarERevelar();
    await ana.votarDeNovo();
    await estavel();

    expect(ana.sala()).toMatchObject({ rodada: 1, status: 'votando' });
    expect(ana.faltamVotar()).toHaveLength(2);
    expect(ana.rodadas()).toEqual([]);
  });

  it('distingue quem foi removido de quem nunca entrou', async () => {
    const visitante = await abrirComo('carla');
    expect(visitante.situacao()).toBe('fora');

    await ana.removerParticipante('bruno');
    await estavel();
    expect(bruno.situacao()).toBe('removido');
  });

  it('não baixa histórico e votos de uma sala aberta antes de o convidado entrar', async () => {
    await votarERevelar();
    const votos = vi.spyOn(repositorio, 'observarVotos');
    const rodadas = vi.spyOn(repositorio, 'observarRodadas');
    const visitante = await abrirComo('carla');
    expect(visitante.situacao()).toBe('fora');
    expect(votos).not.toHaveBeenCalled();
    expect(rodadas).not.toHaveBeenCalled();

    await repositorio.entrar(CODIGO, { id: 'carla', nome: 'Carla', tipo: 'espectador' });
    await estavel();
    expect(visitante.votosDaRodada()).toHaveLength(2);
    expect(visitante.rodadasCarregadas()).toBe(true);
  });

  it('permite consultar o histórico da sala encerrada por convite mesmo sem ter entrado', async () => {
    await votarERevelar();
    await ana.encerrar();
    const visitante = await abrirComo('carla');
    expect(visitante.situacao()).toBe('dentro');
    expect(visitante.rodadas()).toMatchObject([{ numero: 1, pontuacaoFinal: '5' }]);
  });

  it('não trata a própria saída como remoção', async () => {
    const saindo = bruno.sair();
    expect(await saindo).toBe(true);
    await estavel();

    expect(bruno.situacao()).toBe('dentro');
    expect(ana.participantes().map(({ nome }) => nome)).toEqual(['Ana']);
  });

  it('não confunde a saída de uma sala com a entrada por outro convite', async () => {
    await bruno.sair();
    const outra = 'ABCD2345';
    await repositorio.criar(outra, 'Recuperar senha', { id: 'ana', nome: 'Ana', tipo: 'participante' });
    bruno.abrir(signal(outra));
    await estavel();

    expect(bruno.situacao()).toBe('fora');
  });

  it('encerra a sala quando o criador sai, guardando a rodada revelada', async () => {
    await votarERevelar();
    await ana.sair();
    await estavel();

    expect(bruno.sala()?.status).toBe('encerrada');
    expect(bruno.rodadas()).toMatchObject([{ numero: 1, pontuacaoFinal: '5' }]);
  });

  it('sair de uma sala encerrada não altera a sala', async () => {
    await ana.encerrar();
    await estavel();

    expect(await bruno.sair()).toBe(true);
    await estavel();
    expect(ana.participantes()).toHaveLength(2);
  });

  it('informa que a sala não existe', async () => {
    const store = await abrirComo('ana', 'ABCD2345');

    expect(store.situacao()).toBe('erro');
    expect(store.erro()).toMatchObject({ definitivo: true });
  });

  it('avisa a pessoa quando uma ação falha', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    repositorio.proximaFalha = new OperacaoInvalidaError('Sem resposta do servidor.');

    expect(await ana.revelar()).toBe(false);
    expect(TestBed.inject(Avisos).visiveis()).toMatchObject([{ tipo: 'erro', texto: 'Sem resposta do servidor.' }]);
    expect(ana.ocupado()).toBe(false);
  });

  it('mantém o voto mais recente quando um clique anterior falha', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    const votarOriginal = repositorio.votar.bind(repositorio);
    let chamadas = 0;

    vi.spyOn(repositorio, 'votar').mockImplementation((codigo, ciclo, uid, valor) => {
      chamadas++;
      if (chamadas === 1) {
        return new Promise((_resolver, rejeitar) => {
          setTimeout(() => rejeitar(new OperacaoInvalidaError('Falha antiga.')), 10);
        });
      }
      return votarOriginal(codigo, ciclo, uid, valor);
    });

    const primeiro = bruno.votar('5');
    const segundo = bruno.votar('8');
    await Promise.all([primeiro, segundo]);
    await estavel();

    expect(bruno.meuVoto()).toBe('8');
  });

  it('remove o voto do ciclo atual quando o participante volta como espectador', async () => {
    await bruno.votar('8');
    await estavel();
    await repositorio.entrar(CODIGO, { id: 'bruno', nome: 'Bruno', tipo: 'espectador' });
    await estavel();
    await ana.revelar();
    await estavel();

    expect(ana.votosDaRodada()).toEqual([]);
  });

  it('recusa encerrar uma sala revelada enquanto os votos ainda não carregaram', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    await votarERevelar();
    vi.spyOn(ana, 'votosCarregados').mockReturnValue(false);

    expect(await ana.encerrar()).toBe(false);
    expect(ana.sala()?.status).toBe('revelada');
  });

  it('expõe erro de rodadas e permite recarregar', async () => {
    let falhar = true;
    const observarRodadas = repositorio.observarRodadas.bind(repositorio);
    vi.spyOn(repositorio, 'observarRodadas').mockImplementation(codigo => {
      if (!falhar) return observarRodadas(codigo);
      falhar = false;
      throw new OperacaoInvalidaError('Erro ao carregar histórico.');
    });

    const store = await abrirComo('ana');
    expect(store.erroRodadas()).toBe('Erro ao carregar histórico.');

    store.recarregarRodadas();
    await estavel();
    expect(store.erroRodadas()).toBeUndefined();
    expect(store.rodadasCarregadas()).toBe(true);
  });

  async function abrirComo(uid: string, codigo = CODIGO): Promise<SalaStore> {
    const injector = createEnvironmentInjector(
      [SalaStore, { provide: Sessao, useValue: { identificar: async () => uid } }],
      TestBed.inject(EnvironmentInjector)
    );
    const store = injector.get(SalaStore);
    store.abrir(signal(codigo));
    await estavel();
    return store;
  }

  async function votarERevelar(): Promise<void> {
    await ana.votar('5');
    await bruno.votar('5');
    await estavel();
    await ana.revelar();
    await estavel();
  }

  /** Espera os recursos encadeados (uid, sala, participantes, votos) terminarem de reagir. */
  async function estavel(): Promise<void> {
    for (let i = 0; i < 5; i++) {
      TestBed.tick();
      await new Promise(resolve => setTimeout(resolve));
    }
  }
});
