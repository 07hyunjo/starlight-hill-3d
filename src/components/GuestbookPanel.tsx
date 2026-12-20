import { useState, type FormEvent } from "react";
import type { GuestbookEntry } from "../types/memorial";

interface Props {
  dogName: string;
  entries: GuestbookEntry[];
  onAddEntry: (author: string, message: string) => void;
}

export function GuestbookPanel({ dogName, entries, onAddEntry }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [author, setAuthor] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedMsg = message.trim();
    if (!trimmedMsg) return;
    onAddEntry(author.trim() || "익명", trimmedMsg);
    setMessage("");
  };

  return (
    <div
      style={{
        position: "fixed",
        right: 20,
        top: 20,
        zIndex: 20,
        color: "#f8fafc",
        maxWidth: 320,
        width: isOpen ? "calc(100vw - 40px)" : "auto",
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        style={{
          padding: "10px 14px",
          borderRadius: 12,
          border: "1px solid rgba(253, 230, 138, 0.35)",
          background: "rgba(9, 13, 26, 0.78)",
          color: "#fde68a",
          fontWeight: 600,
          fontSize: 13,
          cursor: "pointer",
          backdropFilter: "blur(8px)",
        }}
      >
        {isOpen ? "방명록 닫기" : `추모 한마디 (${entries.length})`}
      </button>

      {isOpen && (
        <div
          style={{
            marginTop: 10,
            padding: 14,
            borderRadius: 14,
            background: "rgba(9, 13, 26, 0.88)",
            border: "1px solid rgba(148, 163, 184, 0.25)",
            backdropFilter: "blur(10px)",
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
            {dogName}에게 남기는 한마디
          </div>

          <form onSubmit={handleSubmit} style={{ display: "grid", gap: 8 }}>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="이름 (선택)"
              maxLength={20}
              style={{
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid rgba(148, 163, 184, 0.3)",
                background: "rgba(15, 23, 42, 0.9)",
                color: "#f8fafc",
                fontSize: 12,
              }}
            />
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="오늘 생각난 기억을 짧게 적어보세요"
              rows={2}
              maxLength={140}
              style={{
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid rgba(148, 163, 184, 0.3)",
                background: "rgba(15, 23, 42, 0.9)",
                color: "#f8fafc",
                fontSize: 12,
                resize: "none",
              }}
            />
            <button
              type="submit"
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                border: "none",
                background: "#f59e0b",
                color: "#0f172a",
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              남기기
            </button>
          </form>

          <div
            style={{
              marginTop: 12,
              maxHeight: 220,
              overflowY: "auto",
              display: "grid",
              gap: 8,
            }}
          >
            {entries.length === 0 ? (
              <div style={{ fontSize: 12, opacity: 0.65 }}>
                아직 남겨진 추모 한마디가 없어요.
              </div>
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: "rgba(30, 41, 59, 0.65)",
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", opacity: 0.75 }}>
                    <strong>{entry.author}</strong>
                    <span>{entry.createdAt}</span>
                  </div>
                  <div style={{ marginTop: 4, lineHeight: 1.45 }}>{entry.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}