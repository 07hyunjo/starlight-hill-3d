export type MemorialPlanTier = "free" | "plus" | "pro";

export interface MemorialDog {
  id: string;
  name: string;
  breed?: string;
  photoUrl?: string;
  photoUrls?: string[];
  videoUrl?: string;
  epitaph?: string;
  planTier?: MemorialPlanTier;
}

export interface GuestbookEntry {
  id: string;
  author: string;
  message: string;
  createdAt: string;
}