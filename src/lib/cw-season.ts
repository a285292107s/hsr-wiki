interface SeasonMembership {
  season_ids?: number[] | null;
  season_id?: number | null;
}

export function isCurrentSeason(item: SeasonMembership, season?: { id: number | null }): boolean {
  const current = season?.id;
  if (current == null) return false;
  return item.season_ids?.includes(current) ?? item.season_id === current;
}
