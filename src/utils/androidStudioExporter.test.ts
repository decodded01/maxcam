import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAndroidStudioFileMap } from './androidStudioExporter';

test('buildAndroidStudioFileMap generates valid Gradle, Manifest, and Kotlin Camera2 WebView host', () => {
  const files = buildAndroidStudioFileMap({
    appName: 'MaxCam',
    applicationId: 'com.maxcam.spoof',
    versionName: '7.9.2',
  });

  assert.ok(files['settings.gradle.kts'].includes('rootProject.name = "MaxCam"'));
  assert.ok(files['app/build.gradle.kts'].includes('applicationId = "com.maxcam.spoof"'));
  assert.ok(files['app/src/main/AndroidManifest.xml'].includes('android.permission.CAMERA'));
  assert.ok(files['app/src/main/res/xml/network_security_config.xml'].includes('cleartextTrafficPermitted="true"'));

  const kt = files['app/src/main/java/com/maxcam/spoof/MainActivity.kt'];
  assert.ok(kt);
  assert.ok(kt.includes('onPermissionRequest'));
  assert.ok(kt.includes('onShowFileChooser'));
  assert.ok(kt.includes('enableEdgeToEdge()'));
});
