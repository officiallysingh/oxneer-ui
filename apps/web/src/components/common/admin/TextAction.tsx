import { Button, cn } from '@oxneer/ui';

interface TextActionProps extends Omit<React.ComponentProps<typeof Button>, 'variant' | 'size'> {
  /** `muted` for an action that takes something back ("Clear all", "Undo"). */
  tone?: 'primary' | 'muted';
}

/** A small action written as underlined text, beside what it acts on: "Clear all", "Manage". */
export function TextAction({ tone = 'primary', className, ...props }: TextActionProps) {
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      data-slot="text-action"
      className={cn(
        'h-auto px-0 text-[13px] underline disabled:no-underline',
        tone === 'muted' && 'text-muted-foreground hover:text-foreground',
        className,
      )}
      {...props}
    />
  );
}
