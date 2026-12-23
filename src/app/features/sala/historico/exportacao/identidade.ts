/** O PDF e a imagem usam papel branco, mesmo se o app estiver no tema escuro. */
export const COR = {
  marca: '#274fca',
  selecionada: '#254ecb',
  nevoa: '#e9effc',
  texto: '#182745',
  textoSuave: '#51617c',
  borda: '#d4ddeb',
  fundo: '#f2f5fa',
  papel: '#ffffff',
};

/** Rasteriza a marca local para o PDF e o PNG. A exportação ainda funciona se a imagem não carregar. */
export async function carregarMarca(): Promise<HTMLCanvasElement | undefined> {
  const imagem = new Image();
  try {
    const resposta = await fetch('/marca.svg');
    if (!resposta.ok) return undefined;
    // Uma imagem fora da página usaria o tema do sistema. Para papel, mantemos as cores base do SVG.
    const svg = new DOMParser().parseFromString(await resposta.text(), 'image/svg+xml');
    svg.querySelector('style')?.remove();
    imagem.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.documentElement.outerHTML)}`;
    await imagem.decode();
  } catch {
    return undefined;
  }
  const marca = document.createElement('canvas');
  marca.width = 152;
  marca.height = 144;
  marca.getContext('2d')!.drawImage(imagem, 0, 0, marca.width, marca.height);
  return marca;
}
