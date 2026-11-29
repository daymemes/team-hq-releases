// The release repository is read from package.json -> build.publish.
// Keep one source of truth: set the GitHub owner and repo there before publishing.
const packageConfig = require('../package.json')
const source = Array.isArray(packageConfig.build?.publish) ? packageConfig.build.publish[0] : null
module.exports = {
  owner: source?.owner || 'YOUR_GITHUB_USERNAME',
  repo: source?.repo || 'team-hq-releases',
}
