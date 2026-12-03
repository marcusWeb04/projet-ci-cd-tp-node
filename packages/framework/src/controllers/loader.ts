export async function loadController(name: string) {
  const module = await import(`./Controllers/${name}.js`);
  return module.default;
}
