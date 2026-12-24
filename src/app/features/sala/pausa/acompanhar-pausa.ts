import { computed, DOCUMENT, effect, inject, Signal, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { contarPausa, prazoPausa, RegistroPausa } from '@domain/sala/pausa';
import { SalaRepository } from '@domain/sala/sala-repository';
import { Avisos } from '@shared/ui/avisos/avisos';
import { map } from 'rxjs';
import { SomPausa } from './som-pausa';

const TOLERANCIA_AVISO_MS = 5000;

interface Contexto {
  codigo: string;
  ciclo: number;
  uid: string;
}

type PausaEmCurso = ReturnType<typeof contarPausa>;

interface Acompanhamento {
  contexto: Signal<Contexto | undefined>;
  /** O último registro do servidor, mesmo depois de respondido ou vencido. */
  registro: Signal<RegistroPausa | undefined>;
  /** Só existe enquanto o pedido espera resposta ou o intervalo está correndo. */
  pausa: Signal<PausaEmCurso>;
}

/**
 * Acompanha a pausa da votação, até no histórico. Os votos e a pausa têm ciclos de vida independentes.
 * Chamar em um contexto de injeção.
 */
export function acompanharPausa(contexto: Signal<Contexto | undefined>) {
  const repositorio = inject(SalaRepository);
  const remota = rxResource({
    params: contexto,
    stream: ({ params: { codigo, ciclo } }) => repositorio.observarPausa(codigo, ciclo),
  });
  const registro = computed(() => (remota.hasValue() ? remota.value() : undefined));
  const prazo = computed(() => {
    const dados = registro();
    return dados && prazoPausa(dados);
  });

  const { instante, agora } = sincronizarRelogio(contexto, prazo);
  const pausa = computed(() => contarPausa(registro(), instante()));
  const acompanhamento = { contexto, registro, pausa };

  avisarFimDaPausa(acompanhamento, agora);
  const pedido = acompanharMeuPedido(acompanhamento);
  avisarRespostaAoPedido(acompanhamento, pedido.aguardando);

  return {
    pausa,
    aguardando: pedido.aguardando,
    bloqueado: computed(() => pausa()?.estado === 'ativa' || pedido.aguardando() || pedido.verificando()),
    tentativa: computed(() => pausa()?.tentativa ?? (registro()?.tentativa ?? 0) + 1),
    carregando: remota.isLoading,
    erro: computed(() => remota.error() ?? pedido.erro()),
    recarregar: () => {
      if (remota.error()) remota.reload();
      pedido.recarregar();
    },
  };
}

/**
 * Hora do servidor, atualizada a cada segundo até o prazo. `instante` atualiza a tela;
 * `agora` lê a hora exata, sem esperar a próxima atualização.
 */
function sincronizarRelogio(contexto: Signal<Contexto | undefined>, prazo: Signal<number | undefined>) {
  const repositorio = inject(SalaRepository);
  const documento = inject(DOCUMENT);
  const instante = signal(Date.now());
  // O relógio monotônico não salta se o celular ajustar a hora no meio da pausa.
  let origem = Date.now() - performance.now();
  const agora = () => origem + performance.now();

  // Recalcular pelo horário de término também funciona quando o navegador suspende a aba.
  // O total de pedidos pode mudar várias vezes sem iniciar uma nova sincronização.
  effect(limpar => {
    const fim = prazo();
    const pessoa = contexto();
    if (!fim || !pessoa) return;
    let timer: ReturnType<typeof setTimeout>;
    let versao = 0;
    let sincronizado = false;

    const atualizar = () => {
      clearTimeout(timer);
      const atual = agora();
      instante.set(atual);
      const restante = Math.ceil(fim - atual);
      // Em segundo plano basta um despertar no fim, sem animar o cronômetro.
      if (restante > 0) timer = setTimeout(atualizar, documento.hidden ? restante : restante % 1000 || 1000);
    };
    const sincronizar = async () => {
      atualizar();
      const atual = ++versao;
      if (documento.hidden || !navigator.onLine || (sincronizado && fim <= agora())) return;
      try {
        const servidor = await repositorio.horaServidor(pessoa.uid);
        if (atual !== versao) return;
        sincronizado = true;
        origem = servidor - performance.now();
        atualizar();
      } catch {
        // A última estimativa continua valendo até a conexão voltar.
      }
    };

    void sincronizar();
    documento.addEventListener('visibilitychange', sincronizar);
    window.addEventListener('online', sincronizar);
    limpar(() => {
      ++versao;
      clearTimeout(timer);
      documento.removeEventListener('visibilitychange', sincronizar);
      window.removeEventListener('online', sincronizar);
    });
  });

  return { instante: instante.asReadonly(), agora };
}

/**
 * Só avisa quem viu a pausa correr até o fim. O documento continua "ativo" após o prazo natural,
 * inclusive ao reabrir a sala.
 */
function avisarFimDaPausa({ contexto, registro, pausa }: Acompanhamento, agora: () => number): void {
  const avisos = inject(Avisos);
  const som = inject(SomPausa);
  let acompanhada: string | undefined;

  effect(() => {
    const pessoa = contexto();
    const dados = registro();
    if (!pessoa || !dados) {
      acompanhada = undefined;
      return;
    }
    const chave = [pessoa.codigo, pessoa.ciclo, dados.tentativa, dados.inicio].join('/');
    const emCurso = pausa();
    if (emCurso?.estado === 'ativa' && emCurso.fim > agora()) {
      if (acompanhada !== chave) untracked(() => som.preparar());
      acompanhada = chave;
      return;
    }

    const fim = dados.estado === 'encerrada' ? dados.encerradaEm : prazoPausa(dados);
    const acabouAgora = fim !== undefined && Math.abs(agora() - fim) <= TOLERANCIA_AVISO_MS;
    const avisar = acompanhada === chave && acabouAgora;
    acompanhada = undefined;
    if (!avisar) return;
    untracked(() => {
      avisos.mostrar('Pausa encerrada. Vamos continuar?');
      som.avisar(chave);
    });
  });
}

/** O comprovante diz se esta pessoa pediu a pausa. Só é lido enquanto há uma decisão pendente. */
function acompanharMeuPedido({ contexto, registro, pausa }: Acompanhamento) {
  const repositorio = inject(SalaRepository);
  const pendente = computed(() => (pausa()?.estado === 'pendente' ? contexto() : undefined));
  const comprovante = rxResource({
    params: pendente,
    stream: ({ params: { codigo, ciclo, uid } }) =>
      repositorio.observarComprovante(codigo, ciclo, uid).pipe(map(tentativa => tentativa ?? 0)),
  });

  return {
    aguardando: computed(() => !!pendente() && comprovante.hasValue() && comprovante.value() === registro()?.tentativa),
    verificando: computed(() => !!pendente() && comprovante.isLoading()),
    erro: comprovante.error,
    recarregar: () => {
      if (comprovante.error()) comprovante.reload();
    },
  };
}

/** Quem pediu a pausa fica sabendo quando ela é recusada ou expira. A aprovação já aparece na tela. */
function avisarRespostaAoPedido({ registro, pausa }: Acompanhamento, aguardando: Signal<boolean>): void {
  const avisos = inject(Avisos);
  let pedido: number | undefined;

  effect(() => {
    const dados = registro();
    if (aguardando()) {
      pedido = dados?.tentativa;
      return;
    }
    const emCurso = pausa();
    const meuPedido = pedido !== undefined && dados?.tentativa === pedido ? dados : undefined;
    // O pedido continua aberto; só o comprovante está sendo relido.
    if (meuPedido && emCurso?.estado === 'pendente') return;

    pedido = undefined;
    if (!meuPedido || emCurso) return;
    if (meuPedido.estado === 'recusada') avisos.mostrar('Pausa recusada. Você pode continuar votando.');
    if (meuPedido.estado === 'pendente') avisos.mostrar('O pedido de pausa expirou. Você pode continuar votando.');
  });
}
