'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserProblemRoutes, createQueryClient } from '@/lib/query-client';

/** What the whole app needs from the client side: the server state and its problem routing. */
export function Providers({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [queryClient] = useState(() =>
    createQueryClient((client) => browserProblemRoutes(client, (url) => router.replace(url))),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
