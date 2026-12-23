import { Component, computed, input } from '@angular/core';

/** Desenhos em uma grade de 24×24: `traco` é contornado, `cheio` é preenchido. */
const ICONES = {
  alerta: { traco: 'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  avancar: { traco: 'M9 5l7 7-7 7' },
  baixar: { traco: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4' },
  cafe: { traco: 'M17 9h1a3 3 0 010 6h-1M4 9h13v6a4 4 0 01-4 4H8a4 4 0 01-4-4V9zM8 3v2M12.5 3v2' },
  carregando: { traco: 'M21 12a9 9 0 11-6.2-8.56' },
  cartas: {
    traco: 'M10 7h8a2 2 0 012 2v10a2 2 0 01-2 2h-8a2 2 0 01-2-2V9a2 2 0 012-2zM4 16V5a2 2 0 012-2h8M14 11l2 3-2 3-2-3z',
  },
  certo: { traco: 'M5 13l4 4L19 7' },
  coroa: { cheio: 'M4 17L2 7l6 5 4-8 4 8 6-5-2 10H4zm0 2h16v2H4v-2z' },
  espada: {
    cheio:
      'M9.84 3.06a2.8 2.8 0 0 1 4.31 0l6.89 8.14a4.26 4.26 0 0 1-3.31 6.99c-2.46 0-3.92-1.68-4.26-3.47v2.35c0 1.57 1.12 2.63 2.63 2.63h0.14a1.15 1.15 0 0 1 0 2.3h-8.46a1.15 1.15 0 0 1 0-2.3h0.14c1.51 0 2.63-1.06 2.63-2.63v-2.35c-0.34 1.79-1.85 3.47-4.31 3.47a4.26 4.26 0 0 1-3.31-6.99z',
  },
  fechar: { traco: 'M6 18L18 6M6 6l12 12' },
  info: { traco: 'M12 16v-4m0-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  lapis: { traco: 'M4 20h4L19 9a2.1 2.1 0 00-3-3L5 17l-1 3zM14.5 7.5l3 3' },
  link: {
    traco: 'M13.8 10.2a4 4 0 00-5.6 0l-4 4a4 4 0 105.6 5.6l1.1-1.1m-.7-4.9a4 4 0 005.6 0l4-4a4 4 0 00-5.6-5.6l-1.1 1.1',
  },
  lua: { traco: 'M20.4 15.4A9 9 0 018.6 3.6 9 9 0 1020.4 15.4z' },
  mais: { traco: 'M12 5v14m7-7H5' },
  olho: {
    traco:
      'M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.5 12C3.7 7.9 7.5 5 12 5s8.3 2.9 9.5 7c-1.2 4.1-5 7-9.5 7s-8.3-2.9-9.5-7z',
  },
  repetir: {
    traco: 'M4 4v5h.6m15.3 2A8 8 0 004.6 9m0 0H9m11 11v-5h-.6m0 0a8 8 0 01-15.3-2m15.3 2H15',
  },
  sair: { traco: 'M17 16l4-4m0 0l-4-4m4 4H9m4 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1' },
  sol: {
    traco:
      'M12 3v1m0 16v1m9-9h-1M4 12H3m15.4 6.4l-.7-.7M6.3 6.3l-.7-.7m12.8 0l-.7.7M6.3 17.7l-.7.7M16 12a4 4 0 11-8 0 4 4 0 018 0z',
  },
  voltar: { traco: 'M15 19l-7-7 7-7' },
} satisfies Record<string, { traco: string } | { cheio: string }>;

export type NomeIcone = keyof typeof ICONES;

/** Ícone decorativo, do tamanho do texto ao redor. O significado fica no texto ou no aria-label de quem o usa. */
@Component({
  selector: 'app-icone',
  template: `
    <svg viewBox="0 0 24 24" class="size-full" fill="none" aria-hidden="true">
      <path
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        [attr.d]="desenho().d"
        [attr.fill]="desenho().cheio ? 'currentColor' : null"
        [attr.stroke]="desenho().cheio ? null : 'currentColor'" />
    </svg>
  `,
  host: { class: 'inline-block size-[1.25em] shrink-0 align-[-0.25em]' },
})
export class Icone {
  readonly nome = input.required<NomeIcone>();

  protected readonly desenho = computed(() => {
    const icone = ICONES[this.nome()];
    return 'cheio' in icone ? { d: icone.cheio, cheio: true } : { d: icone.traco, cheio: false };
  });
}
