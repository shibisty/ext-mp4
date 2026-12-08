/* jsdom stand-ins for browser features it does not have: <dialog> modality and layout. */
import { vi } from 'vitest';

export function installDomStubs(): void {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & { __stubbed?: boolean };
  if (!proto.__stubbed) {
    proto.__stubbed = true;
    proto.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
    proto.close = function (this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
  // Every element is 100×20 at (10, 10), except inside [data-invisible] (treated as not laid out).
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const hidden = this.closest('[data-invisible]');
    const w = hidden ? 0 : 100, h = hidden ? 0 : 20;
    return { x: 10, y: 10, top: 10, left: 10, right: 10 + w, bottom: 10 + h, width: w, height: h, toJSON: () => ({}) } as DOMRect;
  });
  Element.prototype.scrollIntoView = () => {};
  URL.createObjectURL = vi.fn(() => 'blob:test');
}
