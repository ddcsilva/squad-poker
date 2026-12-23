import { CORES, escolherCor } from './cores';

describe('escolherCor', () => {
  it('evita cores já usadas na sala', () => {
    const [livre, ...emUso] = CORES;

    expect(escolherCor(emUso)).toBe(livre);
  });

  it('repete uma cor do conjunto quando todas estão em uso', () => {
    expect(CORES).toContain(escolherCor(CORES));
  });

  it.each(CORES)('%s tem contraste suficiente com a inicial em branco', cor => {
    expect(contrasteComBranco(cor)).toBeGreaterThanOrEqual(4.5);
  });
});

/** Razão de contraste da WCAG 2.2. */
function contrasteComBranco(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const canal = parseInt(hex.slice(i, i + 2), 16) / 255;
    return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}
