import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  Firestore,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { CORES } from '../../src/app/domain/sala/cores';
import { LIMITES } from '../../src/app/domain/sala/validacao';
import { CARTAS } from '../../src/app/domain/sala/votacao';

const SALA = 'salas/K7QM2XPD';
let ambiente: RulesTestEnvironment;
/** Ana criou a sala, Bruno participa, Elisa só assiste e Dora não entrou. */
let ana: Firestore, bruno: Firestore, elisa: Firestore, dora: Firestore, anonimo: Firestore;

beforeAll(async () => {
  setLogLevel('silent');
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-squad-poker',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
  const como = (uid: string) => ambiente.authenticatedContext(uid).firestore() as unknown as Firestore;
  [ana, bruno, elisa, dora] = ['ana', 'bruno', 'elisa', 'dora'].map(como);
  anonimo = ambiente.unauthenticatedContext().firestore() as unknown as Firestore;
});

beforeEach(async () => {
  await ambiente.clearFirestore();
  await criarSala(ana);
  await setDoc(doc(bruno, SALA, 'participantes/bruno'), participante('Bruno'));
  await setDoc(doc(elisa, SALA, 'participantes/elisa'), participante('Elisa', 'espectador'));
});

afterAll(() => ambiente.cleanup());

describe('sala', () => {
  it('é lida por quem tem o código, desde que identificado', async () => {
    await assertSucceeds(getDoc(doc(dora, SALA)));
    await assertFails(getDoc(doc(anonimo, SALA)));
  });

  it('não pode ser descoberta por listagem', async () => {
    await assertFails(getDocs(collection(dora, 'salas')));
    await assertFails(getDocs(collectionGroup(dora, 'participantes')));
  });

  it.each([
    ['em nome de outra pessoa', { donoId: 'ana' }],
    ['já revelada', { status: 'revelada' }],
    ['com descrição curta demais', { descricao: 'ab' }],
    ['com descrição longa demais', { descricao: 'x'.repeat(LIMITES.descricao.maximo + 1) }],
    ['com campo extra', { admin: true }],
  ])('não é criada %s', async (_, dados) => {
    await assertFails(setDoc(doc(dora, 'salas/ABCD2345'), { ...sala('dora'), ...dados }));
  });

  it('não é criada fora do formato de código', async () => {
    await assertSucceeds(setDoc(doc(dora, 'salas/ABCD2345'), sala('dora')));
    await assertFails(setDoc(doc(dora, 'salas/curto'), sala('dora')));
  });

  it('não é tomada por quem tenta criar outra com o mesmo código', async () => {
    await assertFails(setDoc(doc(dora, SALA), sala('dora')));
  });

  it('só é alterada pelo criador, mesmo que outro use o nome dele', async () => {
    await setDoc(doc(dora, SALA, 'participantes/dora'), participante('Ana'));
    await assertFails(updateDoc(doc(dora, SALA), { status: 'revelada' }));
    await assertFails(updateDoc(doc(bruno, SALA), { status: 'encerrada' }));
    await assertSucceeds(updateDoc(doc(ana, SALA), { status: 'revelada' }));
  });

  it('não muda de dono', async () => {
    await assertFails(updateDoc(doc(ana, SALA), { status: 'revelada', donoId: 'bruno' }));
  });

  it('só volta a votar em um ciclo novo com pontuação limpa e mesma descrição ao repetir', async () => {
    await updateDoc(doc(ana, SALA), { status: 'revelada' });
    await updateDoc(doc(ana, SALA), {
      pontuacaoFinal: '5',
      ajustePontuacao: { sugestaoOriginal: '8', justificativa: '' },
    });
    await assertFails(updateDoc(doc(ana, SALA), { status: 'votando', pontuacaoFinal: '' }));
    await assertFails(updateDoc(doc(ana, SALA), { status: 'votando', ciclo: 2 }));
    await assertFails(
      updateDoc(doc(ana, SALA), { status: 'votando', ciclo: 2, pontuacaoFinal: '', descricao: 'Outra' })
    );
    await assertFails(updateDoc(doc(ana, SALA), { status: 'votando', ciclo: 2, pontuacaoFinal: '', rodada: 3 }));
    await assertFails(updateDoc(doc(ana, SALA), { status: 'votando', ciclo: 2, pontuacaoFinal: '' }));
    await assertSucceeds(
      updateDoc(doc(ana, SALA), { status: 'votando', ciclo: 2, pontuacaoFinal: '', ajustePontuacao: deleteField() })
    );
  });

  it('só o moderador pode ajustar a pontuação depois da revelação', async () => {
    const ajuste = { pontuacaoFinal: '8', ajustePontuacao: { sugestaoOriginal: '13', justificativa: 'Reuso' } };
    await assertFails(updateDoc(doc(ana, SALA), ajuste));
    await assertFails(updateDoc(doc(ana, SALA), { ...ajuste, status: 'revelada' }));
    await updateDoc(doc(ana, SALA), { status: 'revelada' });
    await assertFails(updateDoc(doc(bruno, SALA), ajuste));
    await assertFails(updateDoc(doc(ana, SALA), { pontuacaoFinal: '8' }));
    await assertSucceeds(updateDoc(doc(ana, SALA), ajuste));
    await assertFails(updateDoc(doc(ana, SALA), { 'ajustePontuacao.sugestaoOriginal': '3' }));
    await assertFails(updateDoc(doc(ana, SALA), { 'ajustePontuacao.justificativa': 'x'.repeat(201) }));
    await assertFails(updateDoc(doc(ana, SALA), { 'ajustePontuacao.extra': true }));
    await assertFails(updateDoc(doc(ana, SALA), { pontuacaoFinal: '' }));
    await assertSucceeds(updateDoc(doc(ana, SALA), { pontuacaoFinal: '', ajustePontuacao: deleteField() }));
  });

  it('valida cartas e números normalizados no servidor', async () => {
    await updateDoc(doc(ana, SALA), { status: 'revelada' });
    const gravar = (pontuacaoFinal: string) =>
      updateDoc(doc(ana, SALA), {
        pontuacaoFinal,
        ajustePontuacao: { sugestaoOriginal: '', justificativa: 'a'.repeat(200) },
      });
    for (const valor of ['0', '0,01', '6,5', '99,99', '100', '?', '☕']) await assertSucceeds(gravar(valor));
    for (const valor of ['101', '100,01', '-1', '1,234', 'abc', '6.5', '']) await assertFails(gravar(valor));
  });

  it('não reabre nem é apagada depois de encerrada', async () => {
    await updateDoc(doc(ana, SALA), { status: 'encerrada' });
    await assertFails(updateDoc(doc(ana, SALA), { status: 'revelada' }));
    await assertFails(deleteDoc(doc(ana, SALA)));
  });
});

describe('participante', () => {
  it('entra só em nome próprio', async () => {
    await assertSucceeds(setDoc(doc(dora, SALA, 'participantes/dora'), participante('Dora')));
    await assertFails(setDoc(doc(dora, SALA, 'participantes/outra'), participante('Outra')));
  });

  it('não entra em sala encerrada nem inexistente', async () => {
    await updateDoc(doc(ana, SALA), { status: 'encerrada' });
    await assertFails(setDoc(doc(dora, SALA, 'participantes/dora'), participante('Dora')));
    await assertFails(setDoc(doc(dora, 'salas/ABCD2345/participantes/dora'), participante('Dora')));
  });

  it('muda o próprio nome, mas não o de outra pessoa', async () => {
    await assertSucceeds(updateDoc(doc(bruno, SALA, 'participantes/bruno'), { nome: 'Bruno S.' }));
    await assertFails(updateDoc(doc(bruno, SALA, 'participantes/ana'), { nome: 'Outra' }));
    await assertFails(updateDoc(doc(bruno, SALA, 'participantes/bruno'), { nome: 'x'.repeat(51) }));
  });

  it('não aparece como votante sem ter votado', async () => {
    await assertFails(updateDoc(doc(bruno, SALA, 'participantes/bruno'), { cicloVotado: 1 }));
  });

  it('sai sozinho ou é removido pelo criador, e por mais ninguém', async () => {
    await assertFails(deleteDoc(doc(elisa, SALA, 'participantes/bruno')));
    await assertSucceeds(deleteDoc(doc(elisa, SALA, 'participantes/elisa')));
    await assertSucceeds(deleteDoc(doc(ana, SALA, 'participantes/bruno')));
  });

  it('aceita todas as cores que o app sorteia', async () => {
    for (const cor of CORES) {
      await assertSucceeds(updateDoc(doc(bruno, SALA, 'participantes/bruno'), { cor }));
    }
  });
});

describe('voto', () => {
  it('aceita apenas as cartas de voto e reserva o café para pedir uma pausa', async () => {
    for (const carta of CARTAS.filter(valor => valor !== '☕')) await assertSucceeds(votar(bruno, 'bruno', carta));
    await assertFails(votar(bruno, 'bruno', '☕'));
    await assertFails(votar(bruno, 'bruno', '4'));
  });

  it('fica escondido até a revelação, inclusive do criador', async () => {
    await votar(bruno, 'bruno', '5');

    await assertFails(getDoc(doc(ana, SALA, 'votacoes/1/votos/bruno')));
    await assertFails(getDocs(collection(ana, SALA, 'votacoes/1/votos')));
    await assertSucceeds(getDoc(doc(bruno, SALA, 'votacoes/1/votos/bruno')));

    await updateDoc(doc(ana, SALA), { status: 'revelada' });
    const votos = await assertSucceeds(getDocs(collection(elisa, SALA, 'votacoes/1/votos')));
    expect(votos.docs.map(voto => [voto.id, voto.data()['valor']])).toEqual([['bruno', '5']]);
  });

  it('não pode ser dado em nome de outra pessoa', async () => {
    await votar(bruno, 'bruno', '5');

    await assertFails(setDoc(doc(dora, SALA, 'votacoes/1/votos/bruno'), { valor: '21' }));
    await assertFails(deleteDoc(doc(dora, SALA, 'votacoes/1/votos/bruno')));
  });

  it('não pode ser dado por espectador nem por quem não entrou', async () => {
    await assertFails(votar(elisa, 'elisa', '5'));
    await assertFails(setDoc(doc(dora, SALA, 'votacoes/1/votos/dora'), { valor: '5' }));
  });

  it('precisa marcar o participante como votante no mesmo lote', async () => {
    await assertFails(setDoc(doc(bruno, SALA, 'votacoes/1/votos/bruno'), { valor: '5' }));
  });

  it('não muda depois da revelação', async () => {
    await votar(bruno, 'bruno', '5');
    await updateDoc(doc(ana, SALA), { status: 'revelada' });

    await assertFails(votar(bruno, 'bruno', '8'));
    await assertFails(deleteDoc(doc(bruno, SALA, 'votacoes/1/votos/bruno')));
  });

  it('pode virar espectador apagando o próprio voto no mesmo lote', async () => {
    await votar(bruno, 'bruno', '5');
    const lote = writeBatch(bruno);
    lote.update(doc(bruno, SALA, 'participantes/bruno'), { tipo: 'espectador', cicloVotado: 0 });
    lote.delete(doc(bruno, SALA, 'votacoes/1/votos/bruno'));
    await assertSucceeds(lote.commit());
  });

  it('atrasado não cai no ciclo seguinte', async () => {
    await updateDoc(doc(ana, SALA), { status: 'revelada' });
    await updateDoc(doc(ana, SALA), { status: 'votando', ciclo: 2 });

    await assertFails(votar(bruno, 'bruno', '5', 1));
    await assertSucceeds(votar(bruno, 'bruno', '5', 2));
  });
});

describe('relógio', () => {
  it('permite a cada pessoa sincronizar somente o próprio relógio com a hora do servidor', async () => {
    const ref = doc(bruno, 'relogios/bruno');
    await assertSucceeds(setDoc(ref, { agora: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { agora: serverTimestamp() }));
    await assertSucceeds(getDoc(ref));
    await assertFails(setDoc(ref, { agora: Timestamp.fromMillis(0) }));
    await assertFails(setDoc(ref, { agora: serverTimestamp(), extra: true }));
    await assertFails(setDoc(doc(ana, 'relogios/bruno'), { agora: serverTimestamp() }));
    await assertFails(getDoc(doc(ana, 'relogios/bruno')));
    await assertFails(getDocs(collection(bruno, 'relogios')));
    await assertFails(getDoc(doc(anonimo, 'relogios/bruno')));
  });
});

describe('pausa para café', () => {
  const caminho = (ciclo: number) => `${SALA}/votacoes/${ciclo}/pausas/atual`;
  const pausa = (db: Firestore, ciclo = 1) => doc(db, caminho(ciclo));
  const comprovante = (db: Firestore, uid: string, ciclo = 1) => doc(pausa(db, ciclo), 'comprovantes', uid);
  const pedido = (tentativa = 1) => ({
    tentativa,
    estado: 'pendente',
    total: 1,
    inicio: serverTimestamp(),
    minutos: 0,
  });
  const aprovar = (minutos: number) => ({ estado: 'ativa', minutos, inicio: serverTimestamp() });
  const recusar = () => updateDoc(pausa(ana), { estado: 'recusada' });
  const revelar = () => updateDoc(doc(ana, SALA), { status: 'revelada' });

  function pedir(db: Firestore, uid: string, tentativa = 1, ciclo = 1, alteracoes = {}) {
    const lote = writeBatch(db);
    lote.set(pausa(db, ciclo), { ...pedido(tentativa), ...alteracoes });
    lote.set(comprovante(db, uid, ciclo), { tentativa });
    return lote.commit();
  }

  function aderir(db: Firestore, uid: string, tentativa = 1, total = 2) {
    const lote = writeBatch(db);
    lote.update(pausa(db), { total });
    lote.set(comprovante(db, uid), { tentativa });
    return lote.commit();
  }

  async function adiantarRelogio(segundos: number) {
    await ambiente.withSecurityRulesDisabled(async contexto => {
      const db = contexto.firestore() as unknown as Firestore;
      await updateDoc(pausa(db), { inicio: Timestamp.fromMillis(Date.now() - segundos * 1000) });
    });
  }

  it('só permite solicitar durante a votação atual, em nome próprio e como participante', async () => {
    await assertFails(pedir(dora, 'dora'));
    await assertFails(pedir(elisa, 'elisa'));
    await assertFails(pedir(bruno, 'ana'));
    await assertFails(pedir(bruno, 'bruno', 2));
    await assertFails(pedir(bruno, 'bruno', 1, 2));
    await revelar();
    await assertFails(pedir(bruno, 'bruno'));
    await updateDoc(doc(ana, SALA), { status: 'votando', ciclo: 2 });
    await assertFails(pedir(bruno, 'bruno'));
    await assertSucceeds(pedir(bruno, 'bruno', 1, 2));
  });

  it('exige o início do servidor, o total inicial correto e nenhum campo extra', async () => {
    for (const alteracoes of [
      { total: 2 },
      { uid: 'bruno' },
      { minutos: 5 },
      { inicio: Timestamp.fromMillis(0) },
      { estado: 'ativa' },
    ]) {
      await assertFails(pedir(bruno, 'bruno', 1, 1, alteracoes));
    }
  });

  it('permite ler o resumo, mas não identifica os solicitantes nem depois da revelação', async () => {
    await pedir(bruno, 'bruno');
    await assertSucceeds(getDoc(pausa(ana)));
    await assertSucceeds(getDoc(pausa(elisa)));
    await assertFails(getDoc(pausa(anonimo)));
    await assertSucceeds(getDoc(comprovante(bruno, 'bruno')));
    await assertFails(getDoc(comprovante(ana, 'bruno')));
    await assertFails(getDocs(collection(pausa(ana), 'comprovantes')));
    await assertFails(getDocs(collectionGroup(bruno, 'comprovantes')));
    await recusar();
    await revelar();
    await assertFails(getDoc(comprovante(ana, 'bruno')));
    await assertFails(getDoc(comprovante(elisa, 'bruno')));
  });

  it('exige comprovante e incremento juntos, uma só vez por tentativa e por pessoa', async () => {
    await assertFails(setDoc(pausa(bruno), pedido()));
    await assertFails(setDoc(comprovante(bruno, 'bruno'), { tentativa: 1 }));
    await assertSucceeds(pedir(bruno, 'bruno'));
    await assertFails(aderir(bruno, 'bruno'));
    await assertFails(deleteDoc(comprovante(bruno, 'bruno')));
    await assertFails(deleteDoc(pausa(ana)));
    await assertFails(setDoc(comprovante(ana, 'ana'), { tentativa: 1 }));
    await assertFails(updateDoc(pausa(ana), { total: 2 }));
    await assertFails(aderir(ana, 'ana', 1, 3));
    await assertFails(aderir(ana, 'ana', 2));
    await assertFails(aderir(elisa, 'elisa'));
    await assertFails(pedir(ana, 'ana', 1, 1, { total: 2 }));
    await assertSucceeds(aderir(ana, 'ana'));
    await assertFails(aderir(ana, 'ana', 1, 3));
    await assertFails(pedir(ana, 'ana', 2));
    await recusar();
    await assertFails(aderir(bruno, 'bruno', 1, 3));
    await assertFails(pedir(bruno, 'bruno', 1));
    await assertSucceeds(pedir(bruno, 'bruno', 2));
    await assertSucceeds(aderir(ana, 'ana', 2));
  });

  it('bloqueia a revelação e só congela as escolhas de quem pediu enquanto aguarda', async () => {
    await votar(bruno, 'bruno', '8');
    await pedir(bruno, 'bruno');
    await assertFails(revelar());
    await assertFails(votar(bruno, 'bruno', '5'));
    await assertFails(deleteDoc(doc(bruno, SALA, 'votacoes/1/votos/bruno')));
    await assertFails(updateDoc(doc(bruno, SALA, 'participantes/bruno'), { cicloVotado: 0 }));
    await assertFails(updateDoc(doc(bruno, SALA, 'participantes/bruno'), { tipo: 'espectador' }));
    await assertSucceeds(votar(ana, 'ana', '13'));
    await assertSucceeds(recusar());
    await assertFails(updateDoc(pausa(ana), aprovar(10)));
    await assertSucceeds(votar(bruno, 'bruno', '5'));
    await assertSucceeds(revelar());
  });

  it('impede o primeiro voto junto com o pedido e libera quem ainda não votou após a recusa', async () => {
    const lote = writeBatch(bruno);
    lote.set(pausa(bruno), pedido());
    lote.set(comprovante(bruno, 'bruno'), { tentativa: 1 });
    lote.set(doc(bruno, SALA, 'votacoes/1/votos/bruno'), { valor: '8' });
    lote.update(doc(bruno, SALA, 'participantes/bruno'), { cicloVotado: 1 });
    await assertFails(lote.commit());
    await pedir(bruno, 'bruno');
    await assertFails(votar(bruno, 'bruno', '8'));
    await recusar();
    await assertSucceeds(votar(bruno, 'bruno', '8'));
  });

  it('mantém a decisão com o moderador mesmo quando ele só assiste', async () => {
    await updateDoc(doc(ana, SALA, 'participantes/ana'), { tipo: 'espectador' });
    await assertFails(pedir(ana, 'ana'));
    await pedir(bruno, 'bruno');
    await assertSucceeds(updateDoc(pausa(ana), aprovar(5)));
    await assertSucceeds(updateDoc(pausa(ana), { estado: 'encerrada' }));
  });

  it('expira em 60 segundos sem precisar de outra escrita para liberar votos e revelação', async () => {
    await pedir(bruno, 'bruno');
    await adiantarRelogio(61);
    await assertFails(recusar());
    await assertFails(updateDoc(pausa(ana), aprovar(5)));
    await assertFails(aderir(ana, 'ana'));
    await assertSucceeds(votar(bruno, 'bruno', '5'));
    await assertSucceeds(revelar());
  });

  it('permite iniciar outro pedido depois da expiração', async () => {
    await pedir(bruno, 'bruno');
    await adiantarRelogio(61);
    await assertSucceeds(pedir(ana, 'ana', 2));
    await assertSucceeds(votar(bruno, 'bruno', '3'));
  });

  it('só o moderador decide e não pode mudar o contador, escolher outra duração ou reiniciar a pausa', async () => {
    await pedir(bruno, 'bruno');
    await assertFails(updateDoc(pausa(bruno), { estado: 'recusada' }));
    await assertFails(updateDoc(pausa(bruno), aprovar(5)));
    await assertFails(updateDoc(pausa(ana), { estado: 'recusada', total: 0 }));
    await assertFails(updateDoc(pausa(ana), aprovar(7)));
    await assertFails(updateDoc(pausa(ana), { ...aprovar(10), tentativa: 2 }));
    await assertFails(updateDoc(pausa(ana), { ...aprovar(10), inicio: Timestamp.fromMillis(0) }));
    await assertSucceeds(updateDoc(pausa(ana), aprovar(10)));
    await assertFails(updateDoc(pausa(ana), aprovar(10)));
    await assertFails(updateDoc(pausa(bruno), { estado: 'encerrada' }));
    await assertFails(updateDoc(pausa(ana), { estado: 'encerrada', encerradaEm: Timestamp.fromMillis(1) }));
    await assertFails(recusar());
    await assertFails(pedir(ana, 'ana', 2));
    await assertSucceeds(updateDoc(pausa(ana), { estado: 'encerrada' }));
    await assertSucceeds(votar(bruno, 'bruno', '5'));
    await assertSucceeds(pedir(ana, 'ana', 2));
  });

  it.each([5, 10, 15])('suspende a votação para todos por %i minutos e retoma no prazo', async minutos => {
    await votar(bruno, 'bruno', '8');
    await pedir(bruno, 'bruno');
    await assertSucceeds(updateDoc(pausa(ana), aprovar(minutos)));
    await adiantarRelogio(minutos * 60 - 10);
    await assertFails(votar(ana, 'ana', '5'));
    await assertFails(votar(bruno, 'bruno', '5'));
    await assertFails(deleteDoc(doc(bruno, SALA, 'votacoes/1/votos/bruno')));
    await assertFails(updateDoc(doc(bruno, SALA, 'participantes/bruno'), { cicloVotado: 0 }));
    await assertFails(revelar());
    await adiantarRelogio(minutos * 60 + 1);
    await assertSucceeds(votar(ana, 'ana', '5'));
    await assertSucceeds(revelar());
    expect((await getDoc(doc(ana, SALA, 'votacoes/1/votos/bruno'))).data()?.['valor']).toBe('8');
  });
});

describe('rodada', () => {
  const rodada = () => ({
    descricao: 'Login com Google',
    pontuacaoFinal: '5',
    votos: [{ participanteId: 'bruno', nome: 'Bruno', cor: CORES[0], valor: '5' }],
    encerradaEm: serverTimestamp(),
  });

  it('só vai ao histórico depois da revelação e pelas mãos do criador', async () => {
    await assertFails(setDoc(doc(ana, SALA, 'rodadas/1'), rodada()));
    await updateDoc(doc(ana, SALA), { status: 'revelada' });
    await assertFails(setDoc(doc(bruno, SALA, 'rodadas/1'), rodada()));
    await assertFails(setDoc(doc(ana, SALA, 'rodadas/2'), rodada()));
    await assertSucceeds(setDoc(doc(ana, SALA, 'rodadas/1'), rodada()));
  });

  it('registra somente o título a refinar junto com a nova rodada, pelo moderador', async () => {
    const titulo = { descricao: 'Login com Google' };
    const ref = doc(ana, SALA, 'refinamentos/1');
    const trocar = (db: Firestore, dados = {}, duplicar = false) => {
      const lote = writeBatch(db);
      lote.set(doc(db, SALA, 'refinamentos/1'), { ...titulo, ...dados });
      lote.update(doc(db, SALA), { status: 'votando', rodada: 2, ciclo: 2, descricao: 'Nova história' });
      if (duplicar) lote.set(doc(db, SALA, 'rodadas/1'), rodada());
      return lote.commit();
    };
    await votar(bruno, 'bruno', '?');
    await assertFails(trocar(ana));
    await updateDoc(doc(ana, SALA), { status: 'revelada' });
    await assertFails(setDoc(ref, titulo));
    await assertFails(trocar(bruno));
    await assertFails(trocar(ana, { votos: [] }));
    await assertFails(trocar(ana, { descricao: 'Troca indevida' }));
    await assertFails(trocar(ana, {}, true));
    await assertSucceeds(trocar(ana));
    expect((await getDoc(doc(bruno, SALA, 'refinamentos/1'))).data()).toEqual(titulo);
    await assertFails(getDoc(doc(anonimo, SALA, 'refinamentos/1')));
    await assertFails(deleteDoc(ref));
  });

  it('exige a mesma decisão e justificativa no histórico', async () => {
    await updateDoc(doc(ana, SALA), { status: 'revelada' });
    const ajustePontuacao = { sugestaoOriginal: '5', justificativa: 'Já implementado' };
    await updateDoc(doc(ana, SALA), { pontuacaoFinal: '3', ajustePontuacao });
    const ref = doc(ana, SALA, 'rodadas/1');
    await assertFails(setDoc(ref, { ...rodada(), pontuacaoFinal: '3' }));
    await assertFails(setDoc(ref, { ...rodada(), ajustePontuacao }));
    await assertSucceeds(setDoc(ref, { ...rodada(), pontuacaoFinal: '3', ajustePontuacao }));
  });

  it('não é reescrita', async () => {
    await updateDoc(doc(ana, SALA), { status: 'revelada' });
    await setDoc(doc(ana, SALA, 'rodadas/1'), rodada());

    await assertFails(updateDoc(doc(ana, SALA, 'rodadas/1'), { pontuacaoFinal: '8' }));
    await assertFails(deleteDoc(doc(ana, SALA, 'rodadas/1')));
  });
});

function sala(donoId: string) {
  return {
    donoId,
    descricao: 'Login com Google',
    status: 'votando',
    rodada: 1,
    ciclo: 1,
    pontuacaoFinal: '',
    criadaEm: serverTimestamp(),
  };
}

function participante(nome: string, tipo = 'participante') {
  return { nome, tipo, cor: CORES[0], cicloVotado: 0, entrouEm: serverTimestamp() };
}

function criarSala(firestore: Firestore): Promise<void> {
  const lote = writeBatch(firestore);
  lote.set(doc(firestore, SALA), sala('ana'));
  lote.set(doc(firestore, SALA, 'participantes/ana'), participante('Ana'));
  return lote.commit();
}

function votar(firestore: Firestore, uid: string, valor: string, ciclo = 1): Promise<void> {
  const lote = writeBatch(firestore);
  lote.set(doc(firestore, SALA, `votacoes/${ciclo}/votos/${uid}`), { valor });
  lote.update(doc(firestore, SALA, `participantes/${uid}`), { cicloVotado: ciclo });
  return lote.commit();
}
