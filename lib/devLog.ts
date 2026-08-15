/** Debug logging — stripped in production builds. */
export const devLog: typeof console.log = __DEV__
  ? (...args: Parameters<typeof console.log>) => console.log(...args)
  : () => {};
