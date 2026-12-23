import { FieldTree, SchemaPath, validate } from '@angular/forms/signals';

/** Liga a um campo uma função que devolve a mensagem de erro, ou undefined quando o texto é válido. */
export function validarTexto(campo: SchemaPath<string>, validar: (texto: string) => string | undefined): void {
  validate(campo, ({ value }) => {
    const message = validar(value());
    return message ? { kind: 'texto', message } : undefined;
  });
}

export function focarPrimeiroErro(formulario: FieldTree<unknown>): void {
  formulario().errorSummary()[0]?.fieldTree().focusBoundControl();
}
