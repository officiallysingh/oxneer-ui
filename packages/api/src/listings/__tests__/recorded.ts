/** The answers this folder recorded from the real backend (`answers/`), for its tests. */
import path from 'node:path';

import { clientAnsweringFrom } from '../../testing/recorded-folder';

/** A client whose backend answers the given recorded answers of this folder, in order. */
export function listingsClientAnswering(...files: string[]) {
  return clientAnsweringFrom(path.join(__dirname, 'answers'), ...files);
}
