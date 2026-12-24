'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSession, useSignOut } from '@/hooks/useSession';
import { isSuperadmin } from '@/lib/permissions';
import { ROUTES, signInUrl } from '@/lib/routes';
import { useUIStore } from '@/store/uiStore';
import { Button, Sheet, SheetContent, SheetTitle, cn } from '@oxneer/ui';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminTopbar } from '@/components/admin/AdminTopbar';
import { PageLoadingScreen } from '@/components/common/PageLoadingScreen';
import { PageErrorProvider } from '@/components/common/admin/PageErrorBanner';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading, isError, refresh } = useSession();
  const { signOut, hasSignedOut } = useSignOut();
  const mayEnter = isSuperadmin(user);
  const { sidebarOpen, sidebarCollapsed, toggleSidebar, toggleSidebarCollapsed, closeSidebar } =
    useUIStore();

  React.useEffect(() => {
    // After a sign-out the person is already on the way to the sign-in page, with no page to return to.
    if (isLoading || isError || hasSignedOut) return;
    if (!user) router.replace(signInUrl(pathname));
    else if (!mayEnter) router.replace(ROUTES.home);
  }, [isLoading, isError, hasSignedOut, user, mayEnter, pathname, router]);

  if (isError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <p className="text-sm text-muted-foreground">
          The server could not be reached. Check your connection and try again.
        </p>
        <Button variant="outline" onClick={() => void refresh().catch(() => undefined)}>
          Try again
        </Button>
      </div>
    );
  }

  if (isLoading || !user || !mayEnter) {
    return <PageLoadingScreen message="Checking access..." />;
  }

  const sidebarProps = {
    username: user.username,
    userInfo: user,
    collapsed: sidebarCollapsed,
    onSignOut: signOut,
  };

  return (
    <div className="h-screen flex overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col h-full border-r border-border bg-card shrink-0 transition-[width] duration-200 ease-out',
          sidebarCollapsed ? 'w-16' : 'w-64',
        )}
      >
        <AdminSidebar {...sidebarProps} />
      </aside>

      {/* Mobile sidebar drawer: Esc, overlay click, close button and focus trap via Sheet */}
      <Sheet open={sidebarOpen} onOpenChange={(open) => !open && closeSidebar()}>
        <SheetContent side="left" className="md:hidden w-72 sm:max-w-72 p-0 gap-0 bg-card">
          <SheetTitle className="sr-only">Admin navigation</SheetTitle>
          <AdminSidebar {...sidebarProps} collapsed={false} onNavClick={closeSidebar} />
        </SheetContent>
      </Sheet>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden h-full">
        <AdminTopbar
          username={user.username}
          userInfo={user}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={toggleSidebar}
          onToggleCollapse={toggleSidebarCollapsed}
          onSignOut={signOut}
        />
        <PageErrorProvider>
          {/* `relative` keeps absolutely positioned descendants (e.g. Radix's hidden form inputs)
              inside this scroller instead of stretching the document and scrolling the shell. */}
          <div className="relative flex-1 p-6 overflow-y-auto">{children}</div>
        </PageErrorProvider>
      </main>
    </div>
  );
}
