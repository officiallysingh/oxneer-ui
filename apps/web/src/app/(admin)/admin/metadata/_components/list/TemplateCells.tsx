import { TagList } from '@/components/common/admin/TagList';

interface NameCellProps {
  name: string;
  description?: string | null;
}

/** What a template is called, with its description on one line under it. */
export function NameCell({ name, description }: NameCellProps) {
  return (
    <div className="min-w-0">
      <div className="font-semibold text-foreground">{name}</div>
      {description && (
        <div className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">{description}</div>
      )}
    </div>
  );
}

/** The tags a template is found by. A dash when it has none. */
export function TagsCell({ tags }: { tags: readonly string[] }) {
  if (tags.length === 0) return <span className="text-muted-foreground">—</span>;
  return <TagList tags={tags.map((tag) => ({ id: tag, label: tag }))} variant="muted" max={3} />;
}
