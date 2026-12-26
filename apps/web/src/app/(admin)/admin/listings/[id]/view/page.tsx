'use client';

import { useParams } from 'next/navigation';

import { ListingViewScreen } from '../../_components/view/ListingViewScreen';

export default function ListingViewPage() {
  const { id } = useParams<{ id: string }>();
  return <ListingViewScreen id={id} />;
}
