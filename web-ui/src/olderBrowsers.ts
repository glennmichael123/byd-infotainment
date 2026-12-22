/*
 * The 3D library uses these two only to tidy up its memory, but doesn't start without them. Chrome has
 * them since version 84, and Android 10 comes with 74. Without real ones nothing is tidied up early,
 * which costs nothing here: there is one scene, and it lives as long as the page.
 */
const page = globalThis as unknown as Record<'WeakRef' | 'FinalizationRegistry', unknown>;

page.WeakRef ??= class {
  private readonly target: object;
  constructor(target: object) {
    this.target = target;
  }
  deref() {
    return this.target;
  }
};

page.FinalizationRegistry ??= class {
  register() {}
  unregister() {
    return false;
  }
};

export {};
