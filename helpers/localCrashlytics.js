// The personal iOS build has no Firebase project or reporting endpoint.
const disabled = {
  log() {},
  recordError() {},
  async setAttributes() {},
  async setCrashlyticsCollectionEnabled() {},
};

module.exports = () => disabled;
