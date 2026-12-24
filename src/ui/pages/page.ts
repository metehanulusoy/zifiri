/** One page of the notebook. It is drawn anew only when its sign has changed. */
export interface Page {
  draw(): HTMLElement;
  sign(): string;
}
