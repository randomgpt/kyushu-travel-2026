import { mountGuide } from './guide-ui.mjs';

mountGuide(document);
document.querySelector('[data-motion-toggle]').closest('label').hidden = false;
