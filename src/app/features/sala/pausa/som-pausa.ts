import { DestroyRef, inject, Service, signal } from '@angular/core';
import { Armazenamento } from '@core/armazenamento/armazenamento';

const PREFERENCIA = 'som-pausa';
const ULTIMO_AVISO = 'ultimo-aviso-pausa';

/** Duas notas curtas geradas no navegador. O áudio nunca bloqueia a volta à sala. */
@Service()
export class SomPausa {
  private readonly memoria = inject(Armazenamento);
  private contexto?: AudioContext;
  readonly ligado = signal(this.memoria.ler(PREFERENCIA) !== 'off');
  readonly bloqueado = signal(false);

  constructor() {
    const sincronizar = (evento: StorageEvent) => {
      if (evento.key === 'squad-poker:' + PREFERENCIA) this.ligado.set(evento.newValue !== 'off');
    };
    window.addEventListener('storage', sincronizar);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('storage', sincronizar);
      void this.contexto?.close().catch(() => undefined);
    });
  }

  preparar(): void {
    if (!this.ligado()) return;
    try {
      if (!this.contexto || this.contexto.state === 'closed') {
        this.contexto = new AudioContext();
        this.contexto.onstatechange = () => this.bloqueado.set(this.contexto?.state !== 'running');
      }
      this.bloqueado.set(this.contexto.state !== 'running');
    } catch {
      this.bloqueado.set(true);
    }
  }

  alternar(): void {
    this.ligado.update(ligado => !ligado);
    this.memoria.gravar(PREFERENCIA, this.ligado() ? 'on' : 'off');
    if (this.ligado()) this.testar();
  }

  testar(): void {
    this.preparar();
    const audio = this.contexto;
    if (!this.ligado() || !audio) return;
    if (audio.state === 'running') this.tocar(audio);
    else {
      // Alguns navegadores só liberam o áudio durante um gesto explícito.
      const inicio = performance.now();
      void audio
        .resume()
        .then(() => {
          if (this.ligado() && performance.now() - inicio < 1500) this.tocar(audio);
        })
        .catch(() => this.bloqueado.set(true));
    }
  }

  avisar(chave: string): void {
    if (!this.ligado() || this.contexto?.state !== 'running') return;
    const emitir = () => {
      if (!this.ligado() || this.contexto?.state !== 'running' || this.memoria.ler(ULTIMO_AVISO) === chave) return;
      if (this.tocar(this.contexto)) this.memoria.gravar(ULTIMO_AVISO, chave);
    };
    // Duas abas da mesma sala disputam o mesmo toque, sem fazer leituras no Firestore.
    if (navigator.locks)
      void navigator.locks
        .request('squad-poker:aviso', { ifAvailable: true }, lock => {
          if (lock) emitir();
        })
        .catch(emitir);
    else emitir();
  }

  private tocar(audio: AudioContext): boolean {
    try {
      const inicio = audio.currentTime;
      for (const [atraso, frequencia] of [
        [0, 659.25],
        [0.21, 880],
      ]) {
        const nota = audio.createOscillator();
        const volume = audio.createGain();
        const t = inicio + atraso;
        nota.frequency.value = frequencia;
        volume.gain.setValueAtTime(0, t);
        volume.gain.linearRampToValueAtTime(0.15, t + 0.018);
        volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
        nota.connect(volume).connect(audio.destination);
        nota.start(t);
        nota.stop(t + 0.5);
      }
      this.bloqueado.set(false);
      return true;
    } catch {
      this.bloqueado.set(true);
      return false;
    }
  }
}
