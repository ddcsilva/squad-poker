/** Todas têm contraste mínimo de 4,5:1 com a inicial em branco. */
export const CORES = ['#c2410c', '#1d6fb8', '#2e7d32', '#a3336f', '#7b4bc4', '#0f766e', '#b3261e', '#8a5a00'] as const;

/** Prefere uma cor que ninguém na sala esteja usando. */
export function escolherCor(emUso: readonly string[]): string {
  const livres = CORES.filter(cor => !emUso.includes(cor));
  const opcoes = livres.length ? livres : CORES;
  return opcoes[Math.floor(Math.random() * opcoes.length)];
}
