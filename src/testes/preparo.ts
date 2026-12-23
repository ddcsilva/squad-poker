// O jsdom ainda não abre nem fecha <dialog>; isto cobre o que o app usa. O comportamento real fica com o Playwright.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement, resposta = '') {
  this.open = false;
  this.returnValue = resposta;
  this.dispatchEvent(new Event('close'));
};
