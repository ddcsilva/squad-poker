/** Sem 0, 1, I, L e O, que se confundem ao ditar o código. */
const ALFABETO = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const TAMANHO = 8;
const FORMATO = new RegExp(`^[${ALFABETO}]{${TAMANHO}}$`);

export function gerarCodigoSala(): string {
  const sorteio = crypto.getRandomValues(new Uint32Array(TAMANHO));
  return Array.from(sorteio, numero => ALFABETO[numero % ALFABETO.length]).join('');
}

/** Agrupa o código para leitura: K7QM2XPD → K7QM-2XPD. */
export function formatarCodigoSala(codigo: string): string {
  return codigo.replace(/^(.{4})(.{4})$/, '$1-$2');
}

/** Aceita o código como a pessoa colou ou digitou, inclusive o link de convite inteiro. */
export function normalizarCodigoSala(texto: string): string {
  const doLink = /sala[/=]([^/?#&\s]+)/i.exec(texto)?.[1];
  return (doLink ?? texto).toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export function codigoSalaValido(codigo: string): boolean {
  return FORMATO.test(codigo);
}
