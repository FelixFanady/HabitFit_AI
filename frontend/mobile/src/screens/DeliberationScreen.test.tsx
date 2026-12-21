import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DeliberationScreen } from "./DeliberationScreen";
import type { AgentDeliberationState, DeliberationMessage } from "../types/habitfit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const messages: DeliberationMessage[] = [
  { agent: "coordinator", tag: "Baru saja", message: "Profil diterima." },
  { agent: "medical", tag: "Tidak tersedia", message: "Belum tersedia saat ini, dilewati.", unavailable: true },
  { agent: "nutrition", tag: "Usulan", message: "Porsi kecil tapi sering." },
];

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <DeliberationScreen
        messages={messages}
        isDeliberating={false}
        onStartDeliberation={() => undefined}
        onViewSummary={() => undefined}
      />
    )
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Diskusi Agen", () => {
  it("agen yang gagal tampil netral dengan pesan ramah, bukan error provider", () => {
    const text = container.textContent ?? "";
    expect(text).toContain("Belum tersedia saat ini, dilewati.");
    expect(text).toContain("Tidak tersedia");
    expect(text).not.toMatch(/HTTP|OpenRouter|403|Management key/);
    // Gelembung Medical AI yang gagal tidak merah seperti koreksi medis.
    expect(container.querySelectorAll(".bg-brand-redTint").length).toBe(0);
  });

  it("agen yang berhasil tetap tampil normal", () => {
    expect(container.textContent).toContain("Porsi kecil tapi sering.");
  });

  it("menampilkan skeleton loading untuk AI yang belum balas dan status antrean ulang saat gagal", () => {
    const partialStates: AgentDeliberationState[] = [
      {
        domain: "medical",
        status: "done",
        attempts: 1,
        message: { agent: "medical", tag: "Koreksi", message: "Aman untuk olahraga ringan." },
      },
      { domain: "nutrition", status: "queued", attempts: 2 },
      { domain: "fitness", status: "pending", attempts: 1 },
      { domain: "behavioral", status: "pending", attempts: 1 },
      { domain: "progress", status: "pending", attempts: 1 },
    ];
    act(() =>
      root.render(
        <DeliberationScreen
          messages={[{ agent: "coordinator", tag: "Baru saja", message: "Profil diterima." }]}
          agentStates={partialStates}
          isDeliberating={true}
          onStartDeliberation={() => undefined}
          onViewSummary={() => undefined}
        />
      )
    );
    const text = container.textContent ?? "";
    expect(text).toContain("Aman untuk olahraga ringan.");
    expect(text).toContain("Antrean ulang #2");
    expect(text).toContain("1 AI dalam antrean ulang otomatis");
    expect(container.querySelectorAll("[data-testid^='agent-skeleton-']").length).toBe(4);
  });

  it("kartu dengan fullRationale bisa dibuka dan ditutup serta menampilkan kesimpulan akhir", () => {
    const richMessages: DeliberationMessage[] = [
      { agent: "coordinator", tag: "Baru saja", message: "Profil diterima." },
      {
        agent: "nutrition",
        tag: "Usulan",
        message: "Fokus protein cukup.",
        latencyMs: 1800,
        fullRationale: "Pertimbangan auditabel\n- **Asupan** seimbang.\n\nRingkasan utama\nFokus protein cukup.",
      },
      { agent: "coordinator", tag: "Kesimpulan", message: "Jalan pagi dan makan teratur." },
    ];
    act(() =>
      root.render(
        <DeliberationScreen
          messages={richMessages}
          isDeliberating={false}
          onStartDeliberation={() => undefined}
          onViewSummary={() => undefined}
        />
      )
    );

    const textBefore = container.textContent ?? "";
    expect(textBefore).toContain("Rencana siap dari diskusi lima AI");
    expect(textBefore).toContain("Kesimpulan Coordinator AI");
    expect(textBefore).toContain("1,8 dtk");
    expect(textBefore).not.toContain("Asupan seimbang.");

    const toggleBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Lihat alasan audit")
    )!;
    act(() => toggleBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(container.textContent).toContain("Asupan seimbang.");
    expect(toggleBtn.textContent).toContain("Sembunyikan alasan");
  });
});
