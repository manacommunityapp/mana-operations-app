import type { ApiClient, RequestOptions } from '@manacommunityapp/api-sdk';

export type HandoverView = 'today' | 'history';
export const handoverCategories = ['OTHER', 'OPEN_VISITOR', 'UNCOLLECTED_PARCEL', 'INCIDENT', 'OFFLINE_HARDWARE'] as const;
export type HandoverCategory = typeof handoverCategories[number];
export type HandoverPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type HandoverItem = { id: number; category: string; description: string; priority: string; resolvedBefore: boolean };
export type ShiftHandover = { id: number; shiftDate: string; date?: string; shiftType: string; status: string; notes?: string | null; items: HandoverItem[] };
export type HandoverDraftItem = { category: HandoverCategory; description: string; priority: HandoverPriority; resolvedBefore: boolean };
export type CreateHandover = { shiftType: string; notes?: string; items: HandoverDraftItem[] };

export function createHandoverPayload(shiftType: string, notes: string, items: HandoverDraftItem[]): CreateHandover {
  if (!['MORNING', 'AFTERNOON', 'NIGHT'].includes(shiftType)) throw new Error('Choose a valid shift.');
  if (notes.trim().length > 4000) throw new Error('Keep shift notes within 4,000 characters.');
  if (items.length > 50) throw new Error('Include at most 50 handover items.');
  return {
    shiftType, notes: notes.trim() || undefined,
    items: items.map((item) => {
      const description = item.description.trim();
      if (!description || description.length > 1000) throw new Error('Describe each item using 1 to 1,000 characters, or remove it.');
      if (!handoverCategories.includes(item.category) || !['LOW', 'MEDIUM', 'HIGH'].includes(item.priority)) {
        throw new Error('Choose a valid category and priority for each item.');
      }
      return { category: item.category, description, priority: item.priority, resolvedBefore: item.resolvedBefore === true };
    }),
  };
}

/** Require explicit receipt of every unresolved item; never acknowledge an unknown item ID. */
export function acknowledgedItemIds(handover: ShiftHandover, selected: ReadonlySet<number>): number[] {
  if (handover.status !== 'PENDING') throw new Error('Only pending handovers can be acknowledged.');
  return handover.items.filter((item) => !item.resolvedBefore).map((item) => {
    if (!Number.isSafeInteger(item.id) || item.id <= 0 || !selected.has(item.id)) {
      throw new Error('Confirm receipt of every unresolved item before acknowledging this handover.');
    }
    return item.id;
  });
}

export function createHandoverApi(client: Pick<ApiClient, 'get' | 'post'>) {
  return {
    list: (view: HandoverView, options?: RequestOptions) => client.get<ShiftHandover[]>(`/guard/handovers/${view}`, options),
    create: (payload: CreateHandover) => client.post<ShiftHandover>('/guard/handovers', payload),
    acknowledge: (handover: ShiftHandover, selected: ReadonlySet<number>) => {
      if (!Number.isSafeInteger(handover.id) || handover.id <= 0) throw new Error('Invalid handover. Reload the handovers.');
      const acknowledgedOpenItemIds = acknowledgedItemIds(handover, selected);
      return client.post<ShiftHandover>(`/guard/handovers/${handover.id}/acknowledge`, { acknowledgedOpenItemIds });
    },
  };
}
