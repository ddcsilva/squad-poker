/**
 * Quando o elemento em foco sai da tela, o foco cai no `body` e quem usa teclado ou leitor de tela
 * perde o lugar. Nesse caso, leva o foco ao destino; se alguém já o tem, não mexe.
 */
export function recuperarFoco(document: Document, destino = document.querySelector<HTMLElement>('main')): void {
  const semFoco = !document.activeElement || document.activeElement === document.body;
  if (semFoco) destino?.focus({ preventScroll: true });
}
