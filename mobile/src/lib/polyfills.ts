/*
  The shared API client checks `error instanceof DOMException` when a request is cancelled.
  Some React Native runtimes have no global DOMException, which would turn that check into a crash.
*/
const g = globalThis as { DOMException?: unknown };

if (typeof g.DOMException === "undefined") {
  class DOMExceptionShim extends Error {
    constructor(message?: string, name = "Error") {
      super(message);
      this.name = name;
    }
  }
  g.DOMException = DOMExceptionShim;
}

export {};
