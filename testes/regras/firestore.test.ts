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
  it('aceita todas as cartas do baralho e nenhuma outra', async () => {
    for (const carta of CARTAS) await assertSucceeds(votar(bruno, 'bruno', carta));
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
