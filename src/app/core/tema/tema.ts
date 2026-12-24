import { computed, DestroyRef, DOCUMENT, effect, inject, Service, signal } from '@angular/core';
import { Armazenamento } from '@core/armazenamento/armazenamento';

type NomeTema = 'claro' | 'escuro';

/** Cor da barra do navegador e do app instalado: a mesma do fundo da página (--color-fundo). */
const COR_DA_BARRA = { claro: '#f2f5fa', escuro: '#151d30' };

/** Acompanha o tema do sistema até a pessoa escolher outro. */
@Service()
export class Tema {
  private readonly armazenamento = inject(Armazenamento);
  private readonly document = inject(DOCUMENT);

  private readonly doSistema = signal<NomeTema>('claro');
  private readonly escolhido = signal(comoTema(this.armazenamento.ler('tema')));

  readonly atual = computed(() => this.escolhido() ?? this.doSistema());

  constructor() {
    const sistemaEscuro = this.document.defaultView!.matchMedia('(prefers-color-scheme: dark)');
    const acompanhar = () => this.doSistema.set(sistemaEscuro.matches ? 'escuro' : 'claro');
    acompanhar();
    sistemaEscuro.addEventListener('change', acompanhar);
    inject(DestroyRef).onDestroy(() => sistemaEscuro.removeEventListener('change', acompanhar));

    this.armazenamento.acompanharOutrasAbas('tema', valor => this.escolhido.set(comoTema(valor)));

    effect(() => {
      // index.html aplica o mesmo atributo antes da primeira pintura.
      const escolhido = this.escolhido();
      if (escolhido) this.document.documentElement.dataset['tema'] = escolhido;
      else delete this.document.documentElement.dataset['tema'];

      const cor = COR_DA_BARRA[this.atual()];
      this.document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute('content', cor));
    });
  }

  /** Escolher o mesmo tema do sistema volta a acompanhá-lo. */
  alternar(): void {
    const novo = this.atual() === 'claro' ? 'escuro' : 'claro';
    const escolhido = novo === this.doSistema() ? undefined : novo;
    this.escolhido.set(escolhido);
    if (escolhido) this.armazenamento.gravar('tema', escolhido);
    else this.armazenamento.remover('tema');
  }
}

function comoTema(valor: string | undefined): NomeTema | undefined {
  return valor === 'claro' || valor === 'escuro' ? valor : undefined;
}
