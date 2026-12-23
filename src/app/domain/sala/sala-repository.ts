import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { FirestoreSalaRepository } from './firestore-sala-repository';
import { DecisaoPausa, RegistroPausa } from './pausa';
import { EdicaoPontuacao } from './pontuacao';
import { Identificacao, Participante, Rodada, Sala, VotoDaRodada } from './sala.model';

export interface Historico {
  concluidas: Rodada[];
  aRefinar: string[];
}

export type DestinoDaRodada = { ciclo: number } & (
  { tipo: 'concluir'; resultado: ResultadoDaRodada } | { tipo: 'refinar'; participanteComDuvida: string }
);

/** O que vai para o histórico junto com o que a sala já guarda. */
export interface ResultadoDaRodada {
  votos: VotoDaRodada[];
  /** Vale como pontuação final se o moderador não escolheu outra. */
  sugestao: string;
}

/**
 * Leitura e escrita de salas. Quem injeta recebe a versão do Firestore;
 * os testes trocam por uma em memória.
 */
@Service({ factory: () => inject(FirestoreSalaRepository) })
export abstract class SalaRepository {
  /** Falha com SalaNaoEncontradaError quando o código não existe. */
  abstract observarSala(codigo: string): Observable<Sala>;
  /** Na ordem em que entraram. */
  abstract observarParticipantes(codigo: string): Observable<Participante[]>;
  /** O próprio voto, legível antes da revelação. Os dos outros, só depois. */
  abstract lerMeuVoto(codigo: string, ciclo: number, uid: string): Promise<string | undefined>;
  /** Votos por participante. Só pode ser lido depois da revelação. */
  abstract observarVotos(codigo: string, ciclo: number): Observable<Record<string, string>>;
  abstract observarRodadas(codigo: string): Observable<Historico>;
  abstract observarPausa(codigo: string, ciclo: number): Observable<RegistroPausa | undefined>;
  abstract observarComprovante(codigo: string, ciclo: number, uid: string): Observable<number | undefined>;
  abstract horaServidor(uid: string): Promise<number>;
  abstract pedirPausa(codigo: string, ciclo: number, uid: string, tentativa: number): Promise<void>;
  abstract responderPausa(codigo: string, ciclo: number, tentativa: number, decisao: DecisaoPausa): Promise<void>;

  abstract criar(codigo: string, descricao: string, dono: Identificacao): Promise<void>;
  /** Quem já estava na sala retoma o próprio lugar. */
  abstract entrar(codigo: string, pessoa: Identificacao): Promise<void>;
  abstract removerParticipante(codigo: string, id: string): Promise<void>;
  /** Sem valor, retira o voto. */
  abstract votar(codigo: string, ciclo: number, uid: string, valor: string | undefined): Promise<void>;

  abstract revelar(codigo: string): Promise<void>;
  abstract votarDeNovo(codigo: string): Promise<void>;
  abstract definirPontuacao(codigo: string, edicao: EdicaoPontuacao): Promise<void>;
  abstract iniciarRodada(codigo: string, descricao: string, destino: DestinoDaRodada): Promise<void>;
  /** Guarda a rodada em andamento no histórico quando os votos já foram revelados. */
  abstract encerrar(codigo: string, resultado: ResultadoDaRodada | undefined): Promise<void>;
}
