import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Armazenamento } from '@core/armazenamento/armazenamento';
import { SalaRepositoryFake } from '@domain/sala/sala-repository.fake';
import { abrirApp } from '../../../testes/sala-em-memoria';

const CODIGO = 'K7QM2XPD';

describe('Entrada', () => {
  beforeEach(() => localStorage.clear());

  it('lembra a abertura do leque mesmo com o armazenamento de sessão bloqueado', () => {
    const bloqueio = vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('Acesso bloqueado', 'SecurityError');
    });
    try {
      const armazenamento = TestBed.inject(Armazenamento);
      expect(armazenamento.jaExibidoNaAba('leque')).toBe(false);
      armazenamento.registrarExibicao('leque');
      expect(armazenamento.jaExibidoNaAba('leque')).toBe(true);
    } finally {
      bloqueio.mockRestore();
    }
  });

  it('mostra o que falta só depois de tentar enviar, com foco no primeiro campo', async () => {
    const { tela } = await abrirApp('ana', '/');
    expect(tela.texto).not.toContain('Digite seu nome.');

    await tela.clicar('Criar sala');

    expect(tela.texto).toContain('Digite seu nome.');
    expect(tela.texto).toContain('Descreva o que o time vai estimar.');
    expect(document.activeElement).toBe(tela.campo('Seu nome'));
    expect(tela.campo('Seu nome').getAttribute('aria-invalid')).toBe('true');
  });

  it('cria a sala e abre a votação', async () => {
    const { tela } = await abrirApp('ana', '/');

    await tela.preencher('Seu nome', '  Ana   Maria ');
    await tela.preencher('O que o time vai estimar?', 'Resposta em <200ms');
    await tela.clicar('Criar sala');

    expect(TestBed.inject(Router).url).toMatch(/^\/sala\/[2-9A-Z]{8}$/);
    expect(tela.texto).toMatch(/Ana Maria ?\(você\)/);
    expect(tela.texto).toContain('Resposta em <200ms');
  });

  it('abre o convite com o código preenchido', async () => {
    const { tela } = await abrirApp('bruno', `/?sala=${CODIGO}`);

    expect(tela.campo('Código da sala').value).toBe('K7QM-2XPD');
  });

  it('entra na sala do convite', async () => {
    const { tela } = await abrirApp('bruno', `/?sala=${CODIGO}`, await salaDaAna());

    await tela.preencher('Seu nome', 'Bruno');
    await tela.clicar('Entrar na sala');

    expect(TestBed.inject(Router).url).toBe(`/sala/${CODIGO}`);
    expect(tela.texto).toMatch(/Bruno ?\(você\)/);
  });

  it('avisa junto do campo que a sala não existe', async () => {
    const { tela } = await abrirApp('bruno', '/?sala=ABCD2345');

    await tela.preencher('Seu nome', 'Bruno');
    await tela.clicar('Entrar na sala');

    expect(tela.texto).toContain('Nenhuma sala com esse código.');
    expect(tela.campo('Código da sala').getAttribute('aria-invalid')).toBe('true');
  });

  it('abre o histórico de uma sala já encerrada em vez de só recusar a entrada', async () => {
    const repositorio = await salaDaAna();
    await repositorio.encerrar(CODIGO, undefined);
    const { tela } = await abrirApp('bruno', `/?sala=${CODIGO}`, repositorio);

    await tela.preencher('Seu nome', 'Bruno');
    await tela.clicar('Entrar na sala');

    expect(TestBed.inject(Router).url).toBe(`/sala/${CODIGO}`);
    expect(tela.texto).toContain('Sala encerrada');
    expect(tela.texto).toContain('Ver histórico');
  });

  it('lembra o nome e o tipo de participação', async () => {
    localStorage.setItem('squad-poker:nome', 'Davi');
    localStorage.setItem('squad-poker:tipo', 'espectador');
    const { tela } = await abrirApp('davi', '/');

    expect(tela.campo('Seu nome').value).toBe('Davi');
    expect(tela.campo('Espectador').checked).toBe(true);
  });

  async function salaDaAna(): Promise<SalaRepositoryFake> {
    const repositorio = new SalaRepositoryFake();
    await repositorio.criar(CODIGO, 'Login com Google', { id: 'ana', nome: 'Ana', tipo: 'participante' });
    return repositorio;
  }
});
