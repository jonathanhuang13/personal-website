// Astro's checker uses the legacy compiler API. Keep its compiler private.
module.exports = {
  hooks: {
    readPackage(pkg) {
      if (pkg.name === "@astrojs/check" && pkg.version === "0.9.12") {
        delete pkg.peerDependencies.typescript;
        pkg.dependencies.typescript = "6.0.3";
      }
      return pkg;
    },
  },
};
