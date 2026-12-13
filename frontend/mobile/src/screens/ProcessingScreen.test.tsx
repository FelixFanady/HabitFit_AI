import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProcessingScreen } from "./ProcessingScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Layar proses AI", () => {
  it("Shiba berada di tengah orbit lima agen dan deliberasi dimulai sekali", () => {
    const start = vi.fn();
    act(() =>
      root.render(<ProcessingScreen isDeliberating={true} onStartDeliberation={start} onComplete={() => undefined} />)
    );
    expect(container.querySelector("img[data-pose]")?.getAttribute("data-pose")).toBe("conducting_orbs");
    expect(container.querySelectorAll("[aria-label$=' AI']").length).toBe(5);
    expect(container.textContent).toContain("Lima AI sedang berpikir");
    expect(start).toHaveBeenCalledTimes(1);
  });
});
