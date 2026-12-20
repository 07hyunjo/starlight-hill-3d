import type { MemorialDog } from "../types/memorial";

interface Props {
  dog: MemorialDog;
  offeringCount: number;
  isNearStone: boolean;
}

export function HudOverlay({ dog, offeringCount, isNearStone }: Props) {
  return (
    <>
      <div
        style={{
          position: "fixed",
          top: 20,
          left: 20,
          color: "#f8fafc",
          background: "rgba(9, 13, 26, 0.65)",
          padding: "12px 16px",
          borderRadius: 12,
          backdropFilter: "blur(6px)",
          pointerEvents: "none",
        }}
      >
        <div style={{ fontSize: 18, fontWeight: 700 }}>{dog.name}의 별빛언덕</div>
        {dog.breed && (
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>{dog.breed}</div>
        )}
        {dog.epitaph && (
          <div style={{ fontSize: 13, marginTop: 6, opacity: 0.92 }}>
            “{dog.epitaph}”
          </div>
        )}
        <div style={{ fontSize: 12, color: "#fde68a", marginTop: 8 }}>
          헌화·참배 {offeringCount}회
        </div>
        <div style={{ fontSize: 11, opacity: 0.7, marginTop: 6 }}>
          클릭 시점 고정(ESC 해제) · WASD 이동 · Shift 달리기 · Space 점프 · E 참배
        </div>
      </div>

      {isNearStone && (
        <div
          style={{
            position: "fixed",
            bottom: 36,
            left: "50%",
            transform: "translateX(-50%)",
            color: "#fef3c7",
            background: "rgba(15, 23, 42, 0.82)",
            border: "1px solid rgba(253, 230, 138, 0.45)",
            padding: "10px 18px",
            borderRadius: 999,
            fontSize: 14,
            fontWeight: 600,
            pointerEvents: "none",
          }}
        >
          [E] {dog.name}의 비석에 참배하기
        </div>
      )}
    </>
  );
}