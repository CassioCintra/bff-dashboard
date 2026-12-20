import Bowser from 'bowser';
import { requestContext } from '../common/context/request-context.js';
import type { Origin } from './session.types.js';

const MAXIMUM_LENGTH = 512;

export function describeOrigin(userAgent: string): Origin {
  const { browser, os } = Bowser.parse(
    userAgent.slice(0, MAXIMUM_LENGTH) || 'unknown',
  );
  return {
    browser: browser.name || null,
    system: os.name || null,
    address: requestContext.current()?.clientAddress ?? '',
    openedAt: Date.now(),
  };
}
