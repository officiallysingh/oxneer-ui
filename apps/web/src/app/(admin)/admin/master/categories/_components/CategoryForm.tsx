'use client';

import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@oxneer/ui';
import { useController, type Control } from 'react-hook-form';

import { ChangedDot } from '@/components/common/admin/ChangedDot';
import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { SaveButton } from '@/components/common/admin/SaveButton';
import EmojiPicker from '@/components/common/EmojiPicker';

import { useCategoryForm } from '../_hooks/useCategoryForm';
import { CATEGORIES, KEEP_THEIR_NAME } from '../_lib/category-actions';
import { fieldId, nounOf, type CategoryFormValues } from '../_lib/category-form';
import type { CategoryFormTarget, CategoryRow } from '../_lib/category-tree';

interface CategoryFormProps {
  target: CategoryFormTarget;
  /** Every category with its sub-categories: the names that are taken, and where a sub-category can move. */
  tree: readonly CategoryRow[];
}

const SAVE_LABEL: Record<CategoryFormTarget['kind'], string> = {
  newCategory: 'Add category',
  newSubCategory: 'Add sub-category',
  category: 'Save changes',
  subCategory: 'Save changes',
};

/** The one form of this feature: a name and an icon, and for a saved sub-category its category. */
export function CategoryForm({ target, tree }: CategoryFormProps) {
  const { form, submit, isSaving } = useCategoryForm(target, tree);
  const editing = target.kind === 'category' || target.kind === 'subCategory';
  const noun = nounOf(target);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="space-y-5"
    >
      <ControlledFormField
        control={form.control}
        name="name"
        id={fieldId('name')}
        label="Name"
        required
        marksChange={editing}
        maxLength={100}
        placeholder={noun === 'category' ? 'Electronics' : 'Mobile phones'}
        hint={editing ? `A rename shows from now on. ${KEEP_THEIR_NAME}` : undefined}
      />

      {target.kind === 'subCategory' && <ParentField control={form.control} tree={tree} />}

      <IconField control={form.control} noun={noun} marksChange={editing} />

      <div className="flex flex-wrap gap-3 pt-1">
        <SaveButton saving={isSaving} label={SAVE_LABEL[target.kind]} />
        <Button asChild type="button" variant="outline">
          <Link href={CATEGORIES}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}

interface FieldProps {
  control: Control<CategoryFormValues>;
}

/** The category a sub-category belongs to: picking another moves it. */
function ParentField({ control, tree }: FieldProps & { tree: readonly CategoryRow[] }) {
  const { field, fieldState } = useController({ control, name: 'categoryId' });
  const id = fieldId('categoryId');

  return (
    <div id={`${id}-field`} className="scroll-mt-24 space-y-1.5">
      <Label htmlFor={id}>
        Category
        {fieldState.isDirty && <ChangedDot />}
      </Label>
      <Select value={field.value} onValueChange={field.onChange}>
        <SelectTrigger id={id} onBlur={field.onBlur} aria-describedby={`${id}-hint`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {tree.map((category) => (
            <SelectItem key={category.id} value={category.id}>
              {category.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p id={`${id}-hint`} className="text-[12.5px] text-muted-foreground">
        Pick another category to move the sub-category there.
      </p>
    </div>
  );
}

function IconField({
  control,
  noun,
  marksChange,
}: FieldProps & { noun: string; marksChange: boolean }) {
  const { field, fieldState } = useController({ control, name: 'icon' });
  const id = fieldId('icon');
  const problem = fieldState.error?.message;

  return (
    <div id={`${id}-field`} className="scroll-mt-24 space-y-1.5">
      <p className="text-sm font-medium leading-none">
        Icon <span className="ml-1 font-normal text-muted-foreground">(optional)</span>
        {marksChange && fieldState.isDirty && <ChangedDot />}
      </p>
      <EmojiPicker
        value={field.value}
        onChange={field.onChange}
        placeholder={`Pick an icon for this ${noun}`}
      />
      {problem && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {problem}
        </p>
      )}
    </div>
  );
}
