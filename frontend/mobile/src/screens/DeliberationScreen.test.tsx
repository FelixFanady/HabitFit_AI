import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DeliberationScreen } from "./DeliberationScreen";
import type { DeliberationMessage } from "../types/habitfit";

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
});
