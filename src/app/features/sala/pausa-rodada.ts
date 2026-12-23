import { computed, DOCUMENT, effect, inject, Signal, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { contarPausa, prazoPausa } from '@domain/sala/pausa';
import { SalaRepository } from '@domain/sala/sala-repository';
import { Avisos } from '@shared/ui/avisos/avisos';
import { map } from 'rxjs';
import { SomPausa } from './pausa/som-pausa';

const TOLERANCIA_AVISO_MS = 5000;

interface Contexto {
  codigo: string;
  ciclo: number;
  uid: string;
}

/** Acompanha a votação até no histórico. Os votos e a pausa têm ciclos de vida independentes. */
export function acompanharPausa(contexto: Signal<Contexto | undefined>) {
  const repositorio = inject(SalaRepository);
  const avisos = inject(Avisos);
  const som = inject(SomPausa);
  const documento = inject(DOCUMENT);
  const registro = rxResource({
    params: contexto,
    stream: ({ params: { codigo, ciclo } }) => repositorio.observarPausa(codigo, ciclo),
  });
  const resumo = computed(() => (registro.hasValue() ? registro.value() : undefined));
  const prazo = computed(() => {
    const dados = resumo();
    return dados && prazoPausa(dados);
  });

  const instante = signal(Date.now());
  // O relógio monotônico não salta se o celular ajustar a hora no meio da pausa.
  let origem = Date.now() - performance.now();
  const pausa = computed(() => contarPausa(resumo(), instante()));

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
      const agora = origem + performance.now();
      instante.set(agora);
      const restante = Math.ceil(fim - agora);
      // Em segundo plano basta um despertar no fim, sem animar o cronômetro.
      if (restante > 0) timer = setTimeout(atualizar, documento.hidden ? restante : restante % 1000 || 1000);
    };
    const sincronizar = async () => {
      atualizar();
      const atual = ++versao;
      if (documento.hidden || !navigator.onLine || (sincronizado && fim <= origem + performance.now())) return;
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

  // Apenas a transição de uma pausa acompanhada pode disparar o aviso.
  // O documento continua "ativo" após o prazo natural, inclusive ao reabrir a sala.
  let acompanhando: string | undefined;
  effect(() => {
    const pessoa = contexto();
    const dados = resumo();
    if (!pessoa || !dados) {
      acompanhando = undefined;
      return;
    }
    const chave = [pessoa.codigo, pessoa.ciclo, dados.tentativa, dados.inicio].join('/');
    const agora = origem + performance.now();
    const ativa = pausa();
    if (ativa?.estado === 'ativa' && ativa.fim > agora) {
      if (acompanhando !== chave) untracked(() => som.preparar());
      acompanhando = chave;
      return;
    }
    const fim = dados.estado === 'encerrada' ? dados.encerradaEm : prazo();
    const avisar = acompanhando === chave && fim !== undefined && Math.abs(agora - fim) <= TOLERANCIA_AVISO_MS;
    acompanhando = undefined;
    if (avisar) {
      untracked(() => {
        avisos.mostrar('Pausa encerrada. Vamos continuar?');
        som.avisar(chave);
      });
    }
  });

  // O comprovante só é necessário enquanto ainda há uma decisão pendente.
  const pendente = computed(() => (pausa()?.estado === 'pendente' ? contexto() : undefined));
  const comprovante = rxResource({
    params: pendente,
    stream: ({ params: { codigo, ciclo, uid } }) =>
      repositorio.observarComprovante(codigo, ciclo, uid).pipe(map(valor => valor ?? 0)),
  });
  const aguardando = computed(
    () => !!pendente() && comprovante.hasValue() && comprovante.value() === resumo()?.tentativa
  );
  const bloqueado = computed(
    () => pausa()?.estado === 'ativa' || aguardando() || (!!pendente() && comprovante.isLoading())
  );

  let pedido: number | undefined;
  effect(() => {
    const dados = resumo();
    if (aguardando()) pedido = dados?.tentativa;
    else if (pedido && dados?.tentativa === pedido && !pausa()) {
      if (dados.estado === 'recusada') avisos.mostrar('Pausa recusada. Você pode continuar votando.');
      if (dados.estado === 'pendente') avisos.mostrar('O pedido de pausa expirou. Você pode continuar votando.');
      pedido = undefined;
    } else if (!dados || dados.tentativa !== pedido || dados.estado === 'ativa') pedido = undefined;
  });

  return {
    pausa,
    aguardando,
    bloqueado,
    tentativa: computed(() => pausa()?.tentativa ?? (resumo()?.tentativa ?? 0) + 1),
    carregando: registro.isLoading,
    erro: computed(() => registro.error() ?? comprovante.error()),
    recarregar: () => {
      if (registro.error()) registro.reload();
      if (comprovante.error()) comprovante.reload();
    },
  };
}
