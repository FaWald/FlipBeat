#!/usr/bin/env bash
set -euo pipefail

: "${IOS_CERTIFICATE:?Configure DISTRIBUTION_CERTIFICATE_BASE64 in ios-release}"
: "${IOS_CERT_PASSWORD:?Configure DISTRIBUTION_CERTIFICATE_PASSWORD in ios-release}"
: "${IOS_PROFILE:?Configure APP_STORE_PROFILE_BASE64 in ios-release}"
: "${IOS_TEAM:?Configure APPLE_TEAM_ID in ios-release}"
[[ "$IOS_TEAM" =~ ^[A-Z0-9]{10}$ ]]

bundle_id=com.waldhuber.flipbeat.flipbeatPlayer
output="$RUNNER_TEMP/flipbeat-ios-output"
work=$(mktemp -d "$RUNNER_TEMP/flipbeat-ios-sign.XXXXXX")
keychain="$work/build.keychain-db"
profile_path=''
signing_config=ios/Flutter/Signing.xcconfig
umask 077
cleanup() {
  if [[ -n "$profile_path" ]]; then rm -f "$profile_path"; fi
  rm -f "$signing_config"
  security delete-keychain "$keychain" || true
  rm -rf "$work"
}
trap cleanup EXIT

printf '%s' "$IOS_CERTIFICATE" | base64 -D > "$work/certificate.p12"
printf '%s' "$IOS_PROFILE" | base64 -D > "$work/profile.mobileprovision"
unset IOS_CERTIFICATE IOS_PROFILE
security cms -D -i "$work/profile.mobileprovision" > "$work/profile.plist"
plist=/usr/libexec/PlistBuddy
[[ "$($plist -c 'Print :Entitlements:application-identifier' "$work/profile.plist")" == "$IOS_TEAM.$bundle_id" ]]
[[ "$($plist -c 'Print :Entitlements:get-task-allow' "$work/profile.plist")" == false ]]
if "$plist" -c 'Print :ProvisionedDevices' "$work/profile.plist" >/dev/null 2>&1; then
  printf 'An App Store Connect profile is required.\n' >&2
  exit 1
fi
profile_uuid=$($plist -c 'Print :UUID' "$work/profile.plist")
[[ "$profile_uuid" =~ ^[A-Fa-f0-9-]{36}$ ]]
profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$profiles" "$output"
profile_path="$profiles/$profile_uuid.mobileprovision"
cp "$work/profile.mobileprovision" "$profile_path"

keychain_password=$(openssl rand -hex 24)
security create-keychain -p "$keychain_password" "$keychain"
security set-keychain-settings -lut 3600 "$keychain"
security unlock-keychain -p "$keychain_password" "$keychain"
security import "$work/certificate.p12" -k "$keychain" -P "$IOS_CERT_PASSWORD" -T /usr/bin/codesign >/dev/null
unset IOS_CERT_PASSWORD
security set-key-partition-list -S apple-tool:,apple: -s -k "$keychain_password" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain"
unset keychain_password

cat > "$signing_config" <<EOF
CODE_SIGN_STYLE = Manual
CODE_SIGN_IDENTITY = Apple Distribution
CODE_SIGN_IDENTITY[sdk=iphoneos*] = Apple Distribution
DEVELOPMENT_TEAM = $IOS_TEAM
PROVISIONING_PROFILE_SPECIFIER = $profile_uuid
EOF
archive="$work/FlipBeat.xcarchive"
xcodebuild -quiet -workspace ios/Runner.xcworkspace -scheme Runner -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$archive" archive

cat > "$work/export.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>export</string>
<key>signingStyle</key><string>manual</string>
<key>signingCertificate</key><string>Apple Distribution</string>
<key>teamID</key><string>$IOS_TEAM</string>
<key>manageAppVersionAndBuildNumber</key><false/>
<key>provisioningProfiles</key><dict><key>$bundle_id</key><string>$profile_uuid</string></dict>
</dict></plist>
EOF
xcodebuild -quiet -exportArchive -archivePath "$archive" \
  -exportOptionsPlist "$work/export.plist" -exportPath "$work/export"
shopt -s nullglob
ipas=("$work/export/"*.ipa)
[[ ${#ipas[@]} -eq 1 ]]
unzip -q "${ipas[0]}" -d "$work/validation"
app="$work/validation/Payload/Runner.app"
codesign --verify --deep --strict "$app"
[[ "$($plist -c 'Print :CFBundleIdentifier' "$app/Info.plist")" == "$bundle_id" ]]
[[ "$($plist -c 'Print :CFBundleVersion' "$app/Info.plist")" == "$GITHUB_RUN_NUMBER" ]]
codesign -dvv "$app" 2> "$work/signature.txt"
grep -Fxq "TeamIdentifier=$IOS_TEAM" "$work/signature.txt"
grep -Fq 'Authority=Apple Distribution:' "$work/signature.txt"
cp "${ipas[0]}" "$output/FlipBeat.ipa"
cp ../../LICENSE "$output/LICENSE"
version=$($plist -c 'Print :CFBundleShortVersionString' "$app/Info.plist")
printf 'revision=%s\nbundle=%s\nversion=%s\nbuild=%s\n' \
  "$GITHUB_SHA" "$bundle_id" "$version" "$GITHUB_RUN_NUMBER" > "$output/build.txt"
(cd "$output" && shasum -a 256 FlipBeat.ipa >> build.txt)
