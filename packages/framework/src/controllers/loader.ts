export async function loadController(name: string) {
  const module = await import(`@ohrapif/api/src/Controllers/${name}.js`);
  return module.default;
}
