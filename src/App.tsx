import { useEffect, useState } from "react";
import { SAMPLE_MEMORIAL_DOG } from "./data/sampleMemorial";
import type { GuestbookEntry, MemorialDog } from "./types/memorial";
import { localGuestbookRepo } from "./services/guestbookRepo";
import { HudOverlay } from "./components/HudOverlay";
import { GuestbookPanel } from "./components/GuestbookPanel";
import { StarlightHillScene } from "./components/StarlightHillScene";

function getDogFromQuery(): MemorialDog {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id")?.trim();
  const name = params.get("name")?.trim();
  const breed = params.get("breed")?.trim();
  const epitaph = params.get("epitaph")?.trim();
  const photo = params.get("photo")?.trim();

  if (!id && !name && !breed && !epitaph && !photo) {
    return SAMPLE_MEMORIAL_DOG;
  }

  return {
    id: id || `query-${name || "dog"}`,
    name: name || SAMPLE_MEMORIAL_DOG.name,
    breed: breed || undefined,
    epitaph: epitaph || undefined,
    photoUrl: photo || undefined,
  };
}

export default function App() {
  const [dog] = useState<MemorialDog>(() => getDogFromQuery());
  const [offeringCount, setOfferingCount] = useState(0);
  const [isNearStone, setIsNearStone] = useState(false);
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);

  useEffect(() => {
    let active = true;
    localGuestbookRepo.list(dog.id).then((list) => {
      if (active) setEntries(list);
    });
    return () => {
      active = false;
    };
  }, [dog.id]);

  const handleAddEntry = async (author: string, message: string) => {
    const created = await localGuestbookRepo.add(dog.id, author, message);
    setEntries((prev) => [created, ...prev]);
  };

  return (
    <main style={{ position: "relative", overflow: "hidden" }}>
      <HudOverlay
        dog={dog}
        offeringCount={offeringCount}
        isNearStone={isNearStone}
      />
      <GuestbookPanel
        dogName={dog.name}
        entries={entries}
        onAddEntry={handleAddEntry}
      />
      <StarlightHillScene
        dog={dog}
        offeringCount={offeringCount}
        onNearStoneChange={setIsNearStone}
        onOffer={() => setOfferingCount((prev) => prev + 1)}
      />
    </main>
  );
}