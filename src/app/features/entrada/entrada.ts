import { Component, computed, inject, Injector, input, linkedSignal, onIdle, signal } from '@angular/core';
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
  private readonly injector = inject(Injector);

  protected readonly participacoes = [
    { tipo: 'participante', nome: 'Participante', descricao: 'Vota nas rodadas', icone: 'cartas' },
    { tipo: 'espectador', nome: 'Espectador', descricao: 'Só acompanha', icone: 'olho' },
  ] as const;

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

  constructor() {
    // Adianta o download do Firebase. Se falhar, o envio tenta de novo.
    onIdle()
      .then(() => import('./acesso-sala'))
      .catch(() => undefined);
  }

  private async enviar(): Promise<TreeValidationResult> {
    const { nome, tipo, descricao, codigo } = this.dados();
    const pessoa = { nome: limparTexto(nome), tipo };
    this.armazenamento.gravar('nome', pessoa.nome);
    this.armazenamento.gravar('tipo', tipo);

    // A pessoa pode trocar de aba durante a espera. Vale o que ela enviou.
    const entrando = this.entrando();
    let destino = normalizarCodigoSala(codigo);
    try {
      const acesso = await this.carregarAcesso();
      if (entrando) await acesso.entrar(pessoa, destino);
      else destino = await acesso.criar(pessoa, limparTexto(descricao));
    } catch (erro) {
      if (erro instanceof SalaNaoEncontradaError) {
        return { kind: 'sala', message: erro.message, fieldTree: this.formulario.codigo };
      }
      // Na sala encerrada ninguém entra, mas quem tem o código vê o histórico.
      if (!(erro instanceof SalaEncerradaError)) {
        console.error(erro);
        this.avisos.mostrar(mensagemDoErro(erro), { tipo: 'erro' });
        return undefined;
      }
    }
    await this.router.navigate(['/sala', destino]);
    return undefined;
  }

  /** Importa a cada envio porque `injectAsync` guarda a primeira falha e a repete até recarregar a página. */
  private async carregarAcesso() {
    const { AcessoSala } = await import('./acesso-sala');
    return this.injector.get(AcessoSala);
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
