/** Computes sounds beside the game, so that no frame has to wait for one. */
import { cargo, Work, type Ask } from './work.ts';

interface Scope {
  onmessage: ((e: MessageEvent<Ask>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
}
const scope = self as unknown as Scope;

const work = new Work();
const turn = new MessageChannel();
let running = false;

turn.port1.onmessage = () => {
  const answer = work.step();
  if (!answer) {
    running = false;
    scope.postMessage({ kind: 'done' }, []);
    return;
  }
  scope.postMessage(answer, cargo(answer));
  turn.port2.postMessage(0);
};

scope.onmessage = e => {
  work.add(e.data);
  if (running) return;
  running = true;
  turn.port2.postMessage(0);
};
