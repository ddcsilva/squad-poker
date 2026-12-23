import { Component, computed, inject, injectAsync, input, linkedSignal, onIdle, signal } from '@angular/core';
import { form, FormField, FormRoot, hidden, TreeValidationResult } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { Armazenamento } from '@core/armazenamento/armazenamento';
import { mensagemDoErro } from '@core/erros/erro-amigavel';
import { Instalacao } from '@core/pwa/instalacao';
import { BotaoTema } from '@core/tema/botao-tema';
import { formatarCodigoSala, normalizarCodigoSala } from '@domain/sala/codigo-sala';
import { SalaEncerradaError, SalaNaoEncontradaError } from '@domain/sala/sala-errors';
import { TipoParticipacao } from '@domain/sala/sala.model';
import { limparTexto, validarCodigo, validarDescricao, validarNome } from '@domain/sala/validacao';
import { focarPrimeiroErro, validarTexto } from '@shared/formulario/formulario';
import { Avisos } from '@shared/ui/avisos/avisos';
import { Botao } from '@shared/ui/botao/botao';
import { CampoTexto } from '@shared/ui/campo-texto/campo-texto';
import { CartaPoker } from '@shared/ui/carta-poker/carta-poker';
import { Icone } from '@shared/ui/icone/icone';

interface DadosEntrada {
  nome: string;
  tipo: TipoParticipacao;
  descricao: string;
  codigo: string;
}

/** Tela inicial: cria uma sala ou entra em uma existente. */
@Component({
  selector: 'app-entrada',
  host: { class: 'relative flex flex-1 flex-col px-4 sm:px-7' },
  imports: [Botao, BotaoTema, CampoTexto, CartaPoker, FormField, FormRoot, Icone, RouterLink],
  templateUrl: './entrada.html',
  styleUrl: './entrada.css',
})
export class Entrada {
  protected readonly instalacao = inject(Instalacao);
  private readonly router = inject(Router);
  private readonly avisos = inject(Avisos);
  private readonly armazenamento = inject(Armazenamento);
  private readonly acesso = injectAsync(() => import('./acesso-sala').then(m => m.AcessoSala), { prefetch: onIdle });

  /** Código do convite, em /?sala=CODIGO. Presente, mesmo vazio, mostra a entrada em uma sala. */
  readonly sala = input<string>();
  protected readonly entrando = computed(() => this.sala() !== undefined);
  protected readonly abrirLeque = signal(!this.armazenamento.jaExibidoNaAba('leque'));

  /** A ilustração oculta no celular não consome a primeira abertura da aba. */
  protected aoAbrirLeque(): void {
    this.armazenamento.registrarExibicao('leque');
  }

  private readonly dados = linkedSignal<string, DadosEntrada>({
    source: () => formatarCodigoSala(normalizarCodigoSala(this.sala() ?? '')),
    computation: (codigo, anterior) => ({
      ...(anterior?.value ?? this.dadosIniciais()),
      codigo: codigo || anterior?.value.codigo || '',
    }),
  });

  protected readonly formulario = form(
    this.dados,
    campos => {
      validarTexto(campos.nome, validarNome);
      validarTexto(campos.descricao, validarDescricao);
      validarTexto(campos.codigo, validarCodigo);
      hidden(campos.descricao, () => this.entrando());
      hidden(campos.codigo, () => !this.entrando());
    },
    { submission: { action: () => this.enviar(), onInvalid: focarPrimeiroErro } }
  );

  private async enviar(): Promise<TreeValidationResult> {
    const { nome, tipo, descricao, codigo } = this.dados();
    const pessoa = { nome: limparTexto(nome), tipo };
    this.armazenamento.gravar('nome', pessoa.nome);
    this.armazenamento.gravar('tipo', tipo);

    try {
      const acesso = await this.acesso();
      let destino = normalizarCodigoSala(codigo);
      if (this.entrando()) await acesso.entrar(pessoa, destino);
      else destino = await acesso.criar(pessoa, limparTexto(descricao));
      await this.router.navigate(['/sala', destino]);
    } catch (erro) {
      if (erro instanceof SalaNaoEncontradaError || erro instanceof SalaEncerradaError) {
        return { kind: 'sala', message: erro.message, fieldTree: this.formulario.codigo };
      }
      console.error(erro);
      this.avisos.mostrar(mensagemDoErro(erro), { tipo: 'erro' });
    }
    return undefined;
  }

  /** Quem já usou o app encontra o nome e o tipo de participação da última vez. */
  private dadosIniciais(): DadosEntrada {
    return {
      nome: this.armazenamento.ler('nome') ?? '',
      tipo: this.armazenamento.ler('tipo') === 'espectador' ? 'espectador' : 'participante',
      descricao: '',
      codigo: '',
    };
  }
}
