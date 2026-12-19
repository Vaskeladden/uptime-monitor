const config = require("@koj/config").releaseMaster;

module.exports = {
  ...config,
  plugins: config.plugins.map((plugin) => {
    const name = Array.isArray(plugin) ? plugin[0] : plugin;

    // semantic-release-gitmoji only supports releases before v26. Keep KOJ's rules and templates.
    if (name === "semantic-release-gitmoji") {
      return ["./tooling/release-gitmoji.cjs", plugin[1]];
    }

    if (name === "@semantic-release/github") {
      return [
        "@semantic-release/github",
        {
          successComment: false,
          failComment: false,
          failTitle: false,
        },
      ];
    }

    if (name === "@semantic-release/npm") {
      return "@semantic-release/npm";
    }

    return plugin;
  }),
};
