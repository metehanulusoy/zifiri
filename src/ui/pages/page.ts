/** One page of the notebook. It is drawn anew only when its sign has changed. */
export interface Page {
  draw(): HTMLElement;
  sign(): string;
  /** Writes what goes on by itself, like the clock, into the page as it is. A button drawn anew loses its press. */
  live?(): void;
}
