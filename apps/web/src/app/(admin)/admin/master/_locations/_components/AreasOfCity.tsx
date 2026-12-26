'use client';

import { useMemo, useState } from 'react';
import { Button, Input } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { locationQueries } from '../_hooks/locationQueries';
import { areaRowOf, countOf, searchedAreas, type CityRow } from '../_lib/location-rows';
import { AreaLine } from './AreaLine';
import { BranchNote, BranchProblem, BranchSkeleton } from '../../_components/RowParts';

/** A large city has some hundreds of areas: they come in steps, and can be narrowed. */
const STEP = 50;
const NARROWED_FROM = 12;

/** The areas of a city, under its row. */
export function AreasOfCity({ city }: { city: CityRow }) {
  const read = useQuery(locationQueries.areasOfCity(city.id));
  const areas = useMemo(
    () => (read.data ?? []).map((area) => areaRowOf(area, city)),
    [read.data, city],
  );
  const [narrowedBy, setNarrowedBy] = useState('');
  const [shownCount, setShownCount] = useState(STEP);

  if (read.isPending) return <BranchSkeleton what={`the areas of ${city.name}`} />;
  if (read.error && !read.data) {
    return <BranchProblem what="areas" onRetry={() => void read.refetch()} />;
  }
  if (areas.length === 0) return <BranchNote>No areas yet.</BranchNote>;

  const found = searchedAreas(areas, narrowedBy);
  const shown = found.slice(0, shownCount);
  const hidden = found.length - shown.length;

  return (
    <div>
      {areas.length > NARROWED_FROM && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
          <Input
            value={narrowedBy}
            onChange={(event) => {
              setNarrowedBy(event.target.value);
              setShownCount(STEP);
            }}
            placeholder="Name or PIN code"
            aria-label={`Narrow the areas of ${city.name}`}
            className="h-9 max-w-64"
          />
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {narrowedBy.trim()
              ? `${found.length} of ${countOf(areas.length, 'area', 'areas')}`
              : countOf(areas.length, 'area', 'areas')}
          </p>
        </div>
      )}
      {found.length === 0 ? (
        <BranchNote>No area of {city.name} matches.</BranchNote>
      ) : (
        <ul className="divide-y divide-border border-t border-border first:border-t-0">
          {shown.map((area) => (
            <AreaLine key={area.id} area={area} />
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <div className="border-t border-border px-2 py-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-11 text-primary hover:bg-primary/10 hover:text-primary md:h-9"
            onClick={() => setShownCount((before) => before + STEP)}
          >
            Show {Math.min(STEP, hidden)} more of {hidden}
          </Button>
        </div>
      )}
    </div>
  );
}
