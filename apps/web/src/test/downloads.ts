import { vi } from "vitest";

/** Les fichiers que le navigateur aurait téléchargés, et leurs noms. */
export function captureDownloads() {
  const files: Blob[] = [];
  const names: string[] = [];
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: (blob: Blob) => {
      files.push(blob);
      return "blob:export";
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: () => undefined });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return { files, names };
}
