/** Entrega um arquivo gerado no navegador, como se a pessoa tivesse clicado em um link para ele. */
export function baixarArquivo(conteudo: Blob, nome: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(conteudo);
  link.download = nome;
  link.click();
  // O download começa depois do clique; liberar o endereço na hora o cancela em alguns navegadores.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

export function formatarDataHora(data: Date): string {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(data);
}

/** AAAA-MM-DD no fuso da pessoa, para os arquivos ficarem em ordem. */
export function dataParaArquivo(data: Date): string {
  return new Intl.DateTimeFormat('sv-SE').format(data);
}
