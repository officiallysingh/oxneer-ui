'use client';

import {
  TemplateSheet,
  TemplateSheetBody,
  TemplateSheetHeader,
} from '../../../_components/list/TemplateSheet';
import { revisionLabel, type KindWords } from '../../_lib/kinds';
import { RevisionFields } from './RevisionFields';

interface RevisionSheetProps {
  typeId: string;
  typeName: string;
  words: KindWords;
  /** The revision to show. Null when the sheet is closed. */
  revision: number | null;
  onClose: () => void;
}

/** One revision of a type, read-only: the fields a record saved with it is shown by. */
export function RevisionSheet({ typeId, typeName, words, revision, onClose }: RevisionSheetProps) {
  return (
    <TemplateSheet open={revision !== null} onClose={onClose}>
      {revision !== null && (
        <>
          <TemplateSheetHeader
            name={`${revisionLabel(revision)} of ${typeName}`}
            description={`The fields ${words.takenBy} saved with this revision is shown by.`}
            tags={[]}
          />
          <TemplateSheetBody>
            <RevisionFields typeId={typeId} revision={revision} />
          </TemplateSheetBody>
        </>
      )}
    </TemplateSheet>
  );
}
