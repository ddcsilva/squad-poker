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

  it('começa a rodada seguinte limpa e guarda a anterior', async () => {
    await votarERevelar();
    await ana.definirPontuacao('13');
    await estavel();
    await ana.iniciarRodada('Recuperar senha');
    await estavel();

    expect(bruno.sala()).toMatchObject({ rodada: 2, descricao: 'Recuperar senha', status: 'votando' });
    expect(bruno.meuVoto()).toBeUndefined();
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
    expect(ana.ocupado()).toBe(false);
    await Promise.all([pontuacao, ana.iniciarRodada('Recuperar senha')]);
    await estavel();

    expect(bruno.rodadas()).toMatchObject([{ numero: 1, pontuacaoFinal: '13' }]);
    expect(bruno.pontuacao()).toBe('');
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

  it('não trata a própria saída como remoção', async () => {
    const saindo = bruno.sair();
    expect(await saindo).toBe(true);
    await estavel();

    expect(bruno.situacao()).toBe('dentro');
    expect(ana.participantes().map(({ nome }) => nome)).toEqual(['Ana']);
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
