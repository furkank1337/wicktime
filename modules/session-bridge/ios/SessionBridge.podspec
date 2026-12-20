Pod::Spec.new do |s|
  s.name           = 'SessionBridge'
  s.version        = '1.0.0'
  s.summary        = 'Seans native bridge: shared storage, alarms (AlarmKit / UserNotifications), Live Activities, sounds, widget reload'
  s.description    = s.summary
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'

  s.frameworks      = 'UserNotifications', 'WidgetKit', 'ActivityKit', 'AVFoundation', 'SwiftUI'
  s.weak_frameworks = 'AlarmKit'

  # Built-in alarm sounds are copied into the main app bundle (UNNotificationSound / AlarmKit look there).
  s.resources = ['Sounds/*.caf']

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "*.{h,m,mm,swift}"
end
