export type NotificationRow = {
  id: string;
  text: string;
  href: string;
  read: boolean;
  createdAt: string | null;
};

/** Something waiting for this person right now (worked out live, not stored). */
export type WaitingItem = { text: string; href: string; count: number };

export type Badges = { total: number; byHref: Record<string, number> };
