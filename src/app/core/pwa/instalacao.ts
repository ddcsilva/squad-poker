import { computed, DestroyRef, DOCUMENT, inject, Service, signal } from '@angular/core';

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
    const aoOferecer = (evento: Event) => {
      evento.preventDefault();
      this.oferta.set(evento as OfertaDeInstalacao);
    };
    const aoInstalar = () => this.oferta.set(undefined);
    window.addEventListener('beforeinstallprompt', aoOferecer);
    window.addEventListener('appinstalled', aoInstalar);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('beforeinstallprompt', aoOferecer);
      window.removeEventListener('appinstalled', aoInstalar);
    });
  }

  /** Cada oferta só pode ser usada uma vez. */
  async instalar(): Promise<void> {
    const oferta = this.oferta();
    this.oferta.set(undefined);
    await oferta?.prompt();
  }
}
