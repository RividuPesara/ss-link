// PROTOTIPO (#544). Hace de preload: da a la ventana su `window.sslink` y su MessagePort, sin cambiar su código.
import type { SslinkApi } from '../src/preload/preload';
import { pipe } from './pipe';

declare const window: Window & { __ENGINE__: { port: number; token: string; worker: boolean }; sslink: SslinkApi };

const nothing = async () => {};
window.sslink = {
  library: {
    cover: async () => null,
    catalog: async () => ({ games: [], entries: [] }),
    preview: async () => null,
    accept: async () => null,
    remove: nothing,
    path: async (id) => id,
  },
  language: { choice: 'es', locale: 'es' } as unknown as SslinkApi['language'],
  setLanguage: async () => window.sslink.language,
  changeGame: nothing,
  loadRom: async () => {
    const { port, token, worker } = window.__ENGINE__;
    const url = `ws://127.0.0.1:${port}/${token}`;
    const { port1, port2 } = new MessageChannel();
    if (worker) {
      const thread = new Worker('pipe-worker.js');
      thread.postMessage(url, [port1]);
      const failure = await new Promise((r) => (thread.onmessage = (e) => r(e.data)));
      if (failure) throw new Error(String(failure));
    } else await pipe(url, port1);
    window.postMessage('engine-port', '*', [port2]);
    return 'prototipo';
  },
  onEngineCrashed() {},
  onAutoload: (cb) => void setTimeout(() => cb('prototipo'), 0),
  appInfo: async () => ({ version: 'prototipo-tauri', roomsUrl: null, joinRoom: null, speed: null }),
  onUpdateReady() {},
  openUpdateNews: nothing,
  openDiscord: nothing,
  restartToUpdate: nothing,
  reportFailure: (f) => console.error(f),
};
