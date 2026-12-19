declare module 'nepalify' {
  interface NepalifyApi {
    format: (text: string, options?: { layout?: string }) => string;
  }
  const nepalify: NepalifyApi;
  export default nepalify;
}
