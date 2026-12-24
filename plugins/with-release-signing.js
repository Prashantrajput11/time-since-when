// Signs release builds with the Play upload key instead of the debug key.
//
// The key stays outside the repo. By default it is read from
// ~/keystores/days-tracker-upload.properties (storeFile, storePassword, keyAlias, keyPassword).
// To use another file, set DAYS_TRACKER_SIGNING=/path/to/file.properties in
// ~/.gradle/gradle.properties. If storeFile points to a path that doesn't exist (for example
// another laptop's home folder), the .jks next to the .properties file is used.
//
// A release build without the key fails with an error, rather than quietly signing with the
// debug key, which Google Play rejects.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// with-release-signing';

const LOADER = `${MARKER}: the Play upload key, kept outside the repo.
def daysTrackerSigning = { ->
    def path = findProperty('DAYS_TRACKER_SIGNING') ?: "\${System.getProperty('user.home')}/keystores/days-tracker-upload.properties"
    def file = new File(path)
    if (!file.exists()) return null
    def props = new Properties()
    file.withInputStream { props.load(it) }
    def store = new File(props.getProperty('storeFile', ''))
    if (!store.exists()) store = new File(file.parentFile, store.name)
    if (!store.exists()) return null
    return [store: store, props: props]
}()

gradle.taskGraph.whenReady { graph ->
    def releaseTask = graph.allTasks.find { it.project == project && it.name ==~ /(bundle|assemble|package)Release/ }
    if (releaseTask != null && daysTrackerSigning == null) {
        throw new GradleException("No Play upload key for a release build. Put days-tracker-upload.properties and days-tracker-upload.jks in ~/keystores, or set DAYS_TRACKER_SIGNING in ~/.gradle/gradle.properties.")
    }
}

android {`;

const RELEASE_CONFIG = `signingConfigs {
        release {
            if (daysTrackerSigning != null) {
                storeFile daysTrackerSigning.store
                storePassword daysTrackerSigning.props.getProperty('storePassword')
                keyAlias daysTrackerSigning.props.getProperty('keyAlias')
                keyPassword daysTrackerSigning.props.getProperty('keyPassword')
            }
        }`;

function replaceOnce(contents, search, replacement, what) {
  const index = contents.indexOf(search);
  if (index === -1) {
    throw new Error(`with-release-signing: could not find ${what} in android/app/build.gradle`);
  }
  return contents.slice(0, index) + replacement + contents.slice(index + search.length);
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    let contents = config.modResults.contents;
    if (contents.includes(MARKER)) return config;

    contents = replaceOnce(contents, '\nandroid {', `\n${LOADER}`, 'the android block');
    contents = replaceOnce(contents, 'signingConfigs {', RELEASE_CONFIG, 'signingConfigs');

    // The release build type is the second "signingConfig signingConfigs.debug" in the file.
    const releaseStart = contents.indexOf('release {', contents.indexOf('buildTypes {'));
    if (releaseStart === -1) {
      throw new Error('with-release-signing: could not find the release build type');
    }
    const head = contents.slice(0, releaseStart);
    const tail = replaceOnce(
      contents.slice(releaseStart),
      'signingConfig signingConfigs.debug',
      'signingConfig signingConfigs.release',
      'the release signingConfig',
    );
    config.modResults.contents = head + tail;
    return config;
  });
};
