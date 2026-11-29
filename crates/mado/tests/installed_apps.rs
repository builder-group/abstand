#[cfg(target_os = "macos")]
#[test]
fn get_installed_app_resolves_registered_system_application() {
    let config = mado::InstalledAppsConfig::default();

    let preview = mado::get_installed_app("com.apple.Preview", config)
        .expect("Preview should resolve as an installed system application");
    assert_eq!(preview.bundle_id, "com.apple.Preview");
    assert!(preview.path.ends_with("/Preview.app"));
}

#[cfg(target_os = "macos")]
#[test]
fn get_installed_app_returns_none_for_unknown_bundle_identifier() {
    let app = mado::get_installed_app(
        "com.buildergroup.mado.test.missing",
        mado::InstalledAppsConfig::default(),
    );

    assert!(app.is_none());
}

#[cfg(target_os = "macos")]
#[test]
fn get_installed_apps_scans_nested_system_application_directories() {
    let apps = mado::get_installed_apps(mado::InstalledAppsConfig::default());

    let terminal = apps
        .iter()
        .find(|app| app.bundle_id == "com.apple.Terminal")
        .expect("Terminal should be discovered in the system Utilities directory");

    assert!(terminal.path.ends_with("/Utilities/Terminal.app"));
}

#[cfg(target_os = "macos")]
#[test]
fn get_installed_apps_includes_finder() {
    let apps = mado::get_installed_apps(mado::InstalledAppsConfig::default());

    let finder = apps
        .iter()
        .find(|app| app.bundle_id == "com.apple.finder")
        .expect("Finder should be discovered outside the standard application directories");

    assert!(finder.path.ends_with("/Finder.app"));
}

#[cfg(target_os = "macos")]
#[test]
fn get_installed_apps_scans_core_services_application_directory() {
    let apps = mado::get_installed_apps(mado::InstalledAppsConfig::default());

    let archive_utility = apps
        .iter()
        .find(|app| app.bundle_id == "com.apple.archiveutility")
        .expect("Archive Utility should be discovered in the CoreServices Applications directory");

    assert!(archive_utility.path.ends_with("/Archive Utility.app"));
}
