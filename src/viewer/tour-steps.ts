import { N_ } from '../i18n';
import type { TourStep } from './tour';

export interface TourContext {
  /** Opens the sample file when no file is shown, so the result steps have something to point at. */
  ensureSample: () => Promise<void>;
}

const firstCard = (sel: string) => () => document.querySelector(`#out .card ${sel}`);

/** Steps of the screen tour, in order. Texts are English source strings. */
export function TOUR_STEPS(ctx: TourContext): TourStep[] {
  return [
    { target: '#drop', title: N_('Open files'), text: N_('Drop MP4, MOV, M4A or 3GP files here, or choose them. You can open several at once. Nothing is uploaded.') },
    { target: '#sample', title: N_('Sample file'), text: N_('No video at hand? The sample shows what the viewer can read.') },
    {
      target: firstCard('[data-sec="container"]'), before: ctx.ensureSample,
      title: N_('Summary'), text: N_('The most useful facts first: duration, creation date, brands and the boxes at the top level.'),
    },
    { target: firstCard('[data-sec="track"]'), title: N_('Tracks'), text: N_('One block per track: codec, resolution, frame rate, sample rate and bitrate.') },
    { target: firstCard('[data-sec="tags"]'), title: N_('Tags'), text: N_('Title, author, date, GPS location, cover art and any other tags the file has.') },
    { target: firstCard('.btns'), title: N_('Export'), text: N_('Expand or collapse the whole tree, copy it as JSON, or save the JSON to a file.') },
    { target: firstCard('.tree'), title: N_('Full structure'), text: N_('Every box with its size, offset and decoded fields. Open a box with Enter or a click.') },
    { target: '#lang', title: N_('Language'), text: N_('Switch the language of the interface. Auto follows the browser.') },
    { target: '#btnA11y', title: N_('Accessibility'), text: N_('Text size, high contrast, a readable font, less motion and a visible focus outline.') },
    { target: '#btnTour', title: N_('Tour'), text: N_('Run this tour again at any time.') },
  ];
}
