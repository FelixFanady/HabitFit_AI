import { createRoot, type Root } from "react-dom/client";
import { act, useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ITEM_HEIGHT, WheelTimePicker, formatTime, parseTime } from "./WheelTimePicker";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let saved: string;

function Harness({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  saved = value;
  return <WheelTimePicker id="wake" title="Jam bangun" value={value} onChange={setValue} />;
}

const click = (el: Element) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const button = (text: string) =>
  Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.trim().startsWith(text))!;
const wheel = (name: string) => container.querySelector(`[role="listbox"][aria-label="${name}"]`) as HTMLDivElement;

function spinTo(el: HTMLDivElement, index: number) {
  act(() => {
    el.scrollTop = index * ITEM_HEIGHT;
    el.dispatchEvent(new Event("scroll", { bubbles: true }));
  });
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("parseTime / formatTime", () => {
  it("membaca dan menulis HH:MM", () => {
    expect(parseTime("05:30")).toEqual({ hour: 5, minute: 30 });
    expect(formatTime(5, 3)).toBe("05:03");
  });
  it("jatuh ke 06:00 bila nilai tidak valid", () => {
    expect(parseTime("")).toEqual({ hour: 6, minute: 0 });
    expect(parseTime("25:99")).toEqual({ hour: 6, minute: 0 });
  });
});

describe("WheelTimePicker", () => {
  it("menampilkan jam saat ini pada tombol dan belum menampilkan roda", () => {
    act(() => root.render(<Harness initial="05:30" />));
    expect(container.querySelector("#wake")?.textContent).toContain("05:30");
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it("ditekan: muncul panel dengan dua roda yang berada di posisi jam sekarang", () => {
    act(() => root.render(<Harness initial="05:30" />));
    click(container.querySelector("#wake")!);
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(wheel("Jam").scrollTop).toBe(5 * ITEM_HEIGHT);
    expect(wheel("Menit").scrollTop).toBe(30 * ITEM_HEIGHT);
    expect(wheel("Jam").querySelectorAll('[role="option"]')).toHaveLength(24);
    expect(wheel("Menit").querySelectorAll('[role="option"]')).toHaveLength(60);
  });

  it("memutar roda lalu Simpan menyimpan jam baru", () => {
    act(() => root.render(<Harness initial="05:30" />));
    click(container.querySelector("#wake")!);
    spinTo(wheel("Jam"), 7);
    spinTo(wheel("Menit"), 45);
    click(button("Simpan"));
    expect(saved).toBe("07:45");
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelector("#wake")?.textContent).toContain("07:45");
  });

  it("Batal tidak mengubah jam", () => {
    act(() => root.render(<Harness initial="05:30" />));
    click(container.querySelector("#wake")!);
    spinTo(wheel("Jam"), 12);
    click(button("Batal"));
    expect(saved).toBe("05:30");
  });

  it("menyentuh angka pada roda memilihnya", () => {
    act(() => root.render(<Harness initial="05:30" />));
    click(container.querySelector("#wake")!);
    const option = Array.from(wheel("Jam").querySelectorAll('[role="option"]')).find((o) => o.textContent === "09")!;
    click(option);
    click(button("Simpan"));
    expect(saved).toBe("09:30");
  });

  it("panah atas/bawah pada roda mengubah nilai (keyboard)", () => {
    act(() => root.render(<Harness initial="05:30" />));
    click(container.querySelector("#wake")!);
    act(() => {
      wheel("Jam").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    });
    click(button("Simpan"));
    expect(saved).toBe("06:30");
  });
});
