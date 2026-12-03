import { test } from '@playwright/test';
import { checkHistoryRestoration } from './guide-history-cases.mjs';

test.use({ reducedMotion: 'reduce' });
test.describe('历史重新加载', checkHistoryRestoration);
