require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "ReactAmwalPay"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  # iOS 13.0 is the real floor of this SDK: the bridge in ios/ReactAmwalPay.swift
  # only uses iOS 13+ API (connectedScenes / UIWindow(windowScene:)) and the
  # amwalsdk pod it wraps declares :ios => '13.0'. Do NOT use
  # min_ios_version_supported here — that follows the *host* React Native version
  # (15.1 on RN 0.79) and would refuse to install into apps whose deployment
  # target is lower. Host apps still get their own React Native floor applied on
  # top of this by react_native_post_install.
  s.platforms    = { :ios => "13.0" }
  s.source       = { :git => "https://github.com/amwal-pay/AnwalPaySDKReactNative.git", :tag => "#{s.version}" }

  s.source_files = "ios/**/*.{h,m,mm,swift}"
  s.private_header_files = "ios/**/*.h"

  # amwalsdk is pinned to an exact version so every install gets the same binary.
  # - 1.1.93 to 1.1.99 ship a simulator-only objective_c.framework: on a real
  #   iPhone the SDK fails with "Couldn't resolve native function
  #   'DOBJC_initializeApi'" and never renders. Fixed in 1.1.104 and later.
  # - 1.1.94 also had a "Communicating on a dead channel" regression in React
  #   Native (onResponse(nil) at launch). Not present in 1.1.114.
  # - CocoaPods Trunk is read-only since 2026-12-02 and stops at 1.1.114. Newer
  #   versions ship their podspec on the GitHub release, so the app's Podfile
  #   must point at it (see README, "Update Podfile").
  # Release is the default subspec (needed for devices). Set AMWAL_SUBSPEC=Debug
  # to run on the iOS Simulator.
  amwal_subspec = ENV['AMWAL_SUBSPEC'] || 'Release'
  s.dependency "amwalsdk/#{amwal_subspec}", "1.1.125"
  install_modules_dependencies(s)
end
