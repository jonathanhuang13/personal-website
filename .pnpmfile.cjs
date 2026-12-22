// These tools still use the TypeScript 6 compiler API. Keep tsc on TypeScript 7.
module.exports = {
  hooks: {
    readPackage(pkg) {
      if (
        pkg.peerDependencies?.typescript &&
        (pkg.name === "@astrojs/check" ||
          pkg.name === "@volar/language-service" ||
          pkg.name === "typescript-eslint" ||
          pkg.name.startsWith("@typescript-eslint/") ||
          pkg.name === "ts-api-utils")
      ) {
        delete pkg.peerDependencies.typescript;
        pkg.dependencies ??= {};
        pkg.dependencies.typescript = "6.0.3";
      }

      return pkg;
    },
  },
};
