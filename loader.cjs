// The `.ftl` loader, for webpack and Turbopack, which both load a CommonJS
// loader. The work is in dist/loader.js.
module.exports = function ftlLoader(source) {
  const callback = this.async()
  import('./dist/loader.js')
    .then(({ default: compile }) => callback(null, compile.call(this, source)))
    .catch(callback)
}
