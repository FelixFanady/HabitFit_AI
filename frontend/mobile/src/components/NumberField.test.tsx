import { createRoot, type Root } from "react-dom/client";
import { act, useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NumberField } from "./NumberField";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let committed: number[];

// Harness terkontrol seperti pemakaian nyata: nilai induk ikut berubah saat onCommit dipanggil.
function Harness({ initial, min, max, decimal }: { initial: number; min: number; max: number; decimal?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <NumberField
      value={value}
      min={min}
      max={max}
      decimal={decimal}
      className="x"
      onCommit={(v) => {
        committed.push(v);
        setValue(v);
      }}
    />
  );
}

function mount(value: number, props: { min: number; max: number; decimal?: boolean }) {
  committed = [];
  act(() => {
    root.render(<Harness initial={value} {...props} />);
  });
  return container.querySelector("input") as HTMLInputElement;
}

const last = (list: number[]) => list[list.length - 1];

function type(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function focus(input: HTMLInputElement) {
  act(() => {
    input.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
  });
}

function blur(input: HTMLInputElement) {
  act(() => {
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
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

describe("NumberField", () => {
  it("bisa mengetik usia digit demi digit tanpa dipaksa ke batas bawah", () => {
    const input = mount(25, { min: 13, max: 120 });
    focus(input);
    type(input, "");
    expect(input.value).toBe("");
    type(input, "2");
    expect(input.value).toBe("2"); // sebelumnya langsung berubah menjadi 13
    expect(committed).toEqual([]); // 2 di bawah batas, belum disimpan
    type(input, "27");
    expect(input.value).toBe("27");
    expect(committed).toEqual([27]);
  });

  it("mengoreksi ke batas saat kolom ditinggalkan", () => {
    const input = mount(25, { min: 13, max: 120 });
    focus(input);
    type(input, "5");
    blur(input);
    expect(last(committed)).toBe(13);
    expect(input.value).toBe("13");
  });

  it("kolom dikosongkan lalu ditinggalkan mengembalikan nilai sebelumnya", () => {
    const input = mount(170, { min: 80, max: 250 });
    focus(input);
    type(input, "");
    blur(input);
    expect(input.value).toBe("170");
    expect(last(committed)).toBe(170);
  });

  it("menolak huruf dan menerima desimal untuk berat", () => {
    const input = mount(72, { min: 20, max: 400, decimal: true });
    focus(input);
    type(input, "6a");
    expect(input.value).toBe("72"); // ditolak, nilai lama bertahan
    type(input, "65,5");
    expect(input.value).toBe("65,5");
    expect(last(committed)).toBe(65.5);
  });
});
