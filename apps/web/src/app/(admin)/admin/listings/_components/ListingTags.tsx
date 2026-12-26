import { TagList } from '@/components/common/admin/TagList';

/** The words a listing is found by. Nothing when it has none. */
export function ListingTags({ tags }: { tags: readonly string[] }) {
  if (tags.length === 0) return null;
  return <TagList tags={tags.map((tag) => ({ id: tag, label: tag }))} variant="muted" />;
}
