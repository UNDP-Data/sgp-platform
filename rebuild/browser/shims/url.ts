export const fileURLToPath = (value: string | URL) => decodeURIComponent(new URL(String(value)).pathname);
export default { fileURLToPath };
