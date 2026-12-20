import type { GuestbookEntry } from "../types/memorial";

export interface GuestbookRepository {
  list(dogId: string): Promise<GuestbookEntry[]>;
  add(dogId: string, author: string, message: string): Promise<GuestbookEntry>;
}

function getStorageKey(dogId: string) {
  return `starlight_guestbook_${dogId}`;
}

export const localGuestbookRepo: GuestbookRepository = {
  async list(dogId) {
    try {
      const raw = localStorage.getItem(getStorageKey(dogId));
      return raw ? (JSON.parse(raw) as GuestbookEntry[]) : [];
    } catch {
      return [];
    }
  },

  async add(dogId, author, message) {
    const now = new Date();
    const createdAt = `${now.getMonth() + 1}/${now.getDate()} ${String(
      now.getHours()
    ).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    const entry: GuestbookEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author: author.trim() || "익명",
      message: message.trim(),
      createdAt,
    };

    const current = await this.list(dogId);
    const next = [entry, ...current];
    try {
      localStorage.setItem(getStorageKey(dogId), JSON.stringify(next));
    } catch {
      // 저장 공간 제한 시 무시
    }
    return entry;
  },
};