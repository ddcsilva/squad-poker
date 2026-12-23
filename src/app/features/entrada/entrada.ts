import { Component, OnInit, computed, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SafeHtml } from '@angular/platform-browser';
import { Icones } from '@shared/ui/icone/icones';
import { normalizarCodigoSala } from '@domain/sala/codigo-sala';
import { mensagemDoErro } from '@domain/sala/sala-errors';
import { limparTexto, validarCodigo, validarDescricao, validarNome } from '@domain/sala/validacao';
import { AcessoSala } from './acesso-sala';

@Component({
    selector: 'app-entrada',
    imports: [FormsModule],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './entrada.html'
})
export class Entrada implements OnInit {
  private iconesService = inject(Icones);
  private acesso = inject(AcessoSala);
  private router = inject(Router);

  /** Código vindo do convite, em /?sala=CODIGO. */
  readonly sala = input<string>();

  modo = signal<'criar' | 'entrar'>('criar');
  nomeUsuario = signal<string>('');
  tipoUsuario = signal<'participante' | 'espectador'>('participante');
  descricaoSala = signal<string>('');
  codigoSala = signal<string>('');
  criandoSala = signal<boolean>(false);
  entrandoSala = signal<boolean>(false);
  erroMensagem = signal<string | null>(null);
  tempoErroExibicao = 4000;

  botaoCriarHabilitado = computed(
    () => !this.criandoSala() && this.nomeUsuario().trim() !== '' && this.descricaoSala().trim() !== ''
  );

  botaoEntrarHabilitado = computed(
    () => !this.entrandoSala() && this.nomeUsuario().trim() !== '' && this.codigoSala().trim() !== ''
  );

  get iconeCarregando(): SafeHtml {
    return this.iconesService.iconeCarregando;
  }

  ngOnInit(): void {
    const codigo = this.sala();
    if (codigo) {
      this.modo.set('entrar');
      this.codigoSala.set(codigo);
    }
  }

  alternarModo(novoModo: 'criar' | 'entrar'): void {
    this.modo.set(novoModo);
  }

  selecionarTipoUsuario(tipo: 'participante' | 'espectador'): void {
    this.tipoUsuario.set(tipo);
  }

  atualizarNome(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.nomeUsuario.set(input.value);
  }

  atualizarDescricao(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.descricaoSala.set(input.value);
  }

  atualizarCodigo(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.codigoSala.set(input.value);
  }

  mostrarErro(mensagem: string): void {
    this.erroMensagem.set(mensagem);
    setTimeout(() => {
      this.erroMensagem.set(null);
    }, this.tempoErroExibicao);
  }

  async criarSala(): Promise<void> {
    const erro = validarNome(this.nomeUsuario()) ?? validarDescricao(this.descricaoSala());
    if (erro) return this.mostrarErro(erro);

    this.criandoSala.set(true);
    try {
      const codigo = await this.acesso.criar(this.pessoa(), limparTexto(this.descricaoSala()));
      await this.router.navigate(['/sala', codigo]);
    } catch (error) {
      this.mostrarErro(mensagemDoErro(error));
    } finally {
      this.criandoSala.set(false);
    }
  }

  async entrarEmSala(): Promise<void> {
    const erro = validarNome(this.nomeUsuario()) ?? validarCodigo(this.codigoSala());
    if (erro) return this.mostrarErro(erro);

    this.entrandoSala.set(true);
    try {
      const codigo = normalizarCodigoSala(this.codigoSala());
      await this.acesso.entrar(this.pessoa(), codigo);
      await this.router.navigate(['/sala', codigo]);
    } catch (error) {
      this.mostrarErro(mensagemDoErro(error));
    } finally {
      this.entrandoSala.set(false);
    }
  }

  private pessoa() {
    return { nome: limparTexto(this.nomeUsuario()), tipo: this.tipoUsuario() };
  }
}
