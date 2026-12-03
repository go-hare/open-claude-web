import { lazy, type ComponentType, type LazyExoticComponent } from "react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyNamed<T extends ComponentType<any>>(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string,
): LazyExoticComponent<T> {
  return lazy(async () => {
    const mod = await loader();
    const exported = mod[exportName];
    if (!exported) {
      throw new Error(`Lazy module did not export "${exportName}"`);
    }
    return { default: exported as T };
  });
}
