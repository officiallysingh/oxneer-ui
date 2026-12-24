import { useSyncExternalStore } from 'react';

import { deviceTimeZone } from '@/lib/format';

const neverChanges = () => () => {};
/** The server does not know the viewer's zone; the browser shows the device's once it has the page. */
const onTheServer = () => 'UTC';

/** The zone times are shown in: the device's. */
export function useViewerTimeZone(): string {
  return useSyncExternalStore(neverChanges, deviceTimeZone, onTheServer);
}
