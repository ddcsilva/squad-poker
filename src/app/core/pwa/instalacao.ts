import { computed, DOCUMENT, inject, Service, signal } from '@angular/core';

/** Só navegadores baseados em Chromium oferecem; por isso não está nos tipos do TypeScript. */
interface OfertaDeInstalacao extends Event {
  prompt(): Promise<unknown>;
}

/** Guarda a oferta de instalação do navegador para o app mostrá-la em um botão próprio. */
@Service()
export class Instalacao {
  private readonly oferta = signal<OfertaDeInstalacao | undefined>(undefined);

  readonly disponivel = computed(() => !!this.oferta());

  constructor() {
    const window = inject(DOCUMENT).defaultView!;
    window.addEventListener('beforeinstallprompt', evento => {
      evento.preventDefault();
      this.oferta.set(evento as OfertaDeInstalacao);
    });
    window.addEventListener('appinstalled', () => this.oferta.set(undefined));
  }

  /** Cada oferta só pode ser usada uma vez. */
  async instalar(): Promise<void> {
    const oferta = this.oferta();
    this.oferta.set(undefined);
    await oferta?.prompt();
  }
}
