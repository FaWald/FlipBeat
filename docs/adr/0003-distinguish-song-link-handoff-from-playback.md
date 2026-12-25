# Distinguish song link handoff from playback

The first Player experiment should work with ordinary song links a creator can share. A successful handoff means that the phone accepted the link; verifying the destination is part of the device test. The group accepts a possible extra tap on Play in exchange for being able to use an existing music app.

## Consequences

[iOS URL opening](https://developer.apple.com/documentation/uikit/uiapplication/open(_:options:completionhandler:)) and [Android ACTION_VIEW](https://developer.android.com/reference/android/content/Intent#ACTION_VIEW) provide no confirmation that a track is playing. Treat handoff separately from confirmed playback: a link alone cannot guarantee automatic start, stop, excerpt timing or safe retries. Check service-specific terms before including a service.
