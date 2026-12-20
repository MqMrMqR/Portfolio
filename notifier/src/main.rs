#![cfg_attr(not(test), windows_subsystem = "windows")]

use serde::Deserialize;
use std::{env, fs, os::windows::fs::OpenOptionsExt, path::Path, thread, time::Duration};
use ureq::tls::{RootCerts, TlsConfig, TlsProvider};
use windows::{
    Data::Xml::Dom::XmlDocument,
    Security::Cryptography::{
        BinaryStringEncoding,
        Core::{HashAlgorithmNames, HashAlgorithmProvider},
        CryptographicBuffer as Buffer,
    },
    UI::Notifications::{ToastNotification, ToastNotificationManager, ToastNotifier},
    Win32::{
        Security::Credentials::*,
        System::WinRT::{RO_INIT_MULTITHREADED, RoInitialize},
        UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL},
    },
    core::{HSTRING, PWSTR, w},
};
type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
const APP: &str = "MqR.Inbox";
const TARGET: windows::core::PCWSTR = w!("MqR.Inbox.Notifications");

fn credential() -> Result<String> {
    let mut ptr = std::ptr::null_mut();
    // Only read this application's dedicated generic credential.
    unsafe {
        CredReadW(TARGET, CRED_TYPE_GENERIC, None, &mut ptr)?;
        let blob = if (*ptr).CredentialBlobSize == 64 && !(*ptr).CredentialBlob.is_null() {
            std::slice::from_raw_parts((*ptr).CredentialBlob, 64).to_vec()
        } else {
            vec![]
        };
        CredFree(ptr.cast());
        if blob.len() != 64 || !blob.iter().all(u8::is_ascii_hexdigit) {
            return Err("Invalid credential".into());
        }
        Ok(String::from_utf8(blob)?)
    }
}
fn pair(dir: &Path) -> Result<()> {
    let token = match credential() {
        Ok(key) => key,
        Err(e)
            if e.downcast_ref::<windows::core::Error>()
                .is_some_and(|e| e.code().0 as u32 == 0x80070490) =>
        {
            let mut key = Buffer::EncodeToHexString(&Buffer::GenerateRandom(32)?)?.to_string();
            let item = CREDENTIALW {
                Type: CRED_TYPE_GENERIC,
                TargetName: PWSTR(TARGET.0.cast_mut()),
                Persist: CRED_PERSIST_LOCAL_MACHINE,
                CredentialBlobSize: key.len() as u32,
                CredentialBlob: key.as_mut_ptr(),
                ..Default::default()
            };
            unsafe { CredWriteW(&item, 0)? };
            credential()?
        }
        Err(error) => return Err(error),
    };
    let sha = HashAlgorithmProvider::OpenAlgorithm(&HashAlgorithmNames::Sha256()?)?;
    let bytes = Buffer::ConvertStringToBinary(&HSTRING::from(token), BinaryStringEncoding::Utf8)?;
    let digest = Buffer::EncodeToHexString(&sha.HashData(&bytes)?)?.to_string();
    fs::write(dir.join("pair.sha256"), digest.to_ascii_lowercase())?;
    Ok(())
}

#[derive(Deserialize)]
struct Page {
    messages: Vec<Alert>,
}
#[derive(Deserialize)]
struct Alert {
    seq: u64,
    id: String,
    sender: String,
    subject: String,
}

fn clean(value: &str, fallback: &str) -> String {
    let text:String=value.chars().filter(|&c| !c.is_control() && !matches!(c,'\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}'|'\u{fffe}'|'\u{ffff}')).take(240).collect();
    let text = text.trim();
    if text.is_empty() {
        return fallback.to_owned();
    }
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}
fn xml(m: &Alert) -> Result<String> {
    if m.id.len() != 36
        || !m.id.bytes().enumerate().all(|(i, b)| {
            if matches!(i, 8 | 13 | 18 | 23) {
                b == b'-'
            } else {
                b.is_ascii_hexdigit()
            }
        })
    {
        return Err("Invalid id".into());
    }
    Ok(format!(
        r#"<toast activationType="protocol" launch="https://mqmr.bio/inbox.html#message={}"><visual><binding template="ToastGeneric"><text>{}</text><text>{}</text></binding></visual></toast>"#,
        m.id.to_ascii_lowercase(),
        clean(&m.sender, "Unknown sender"),
        clean(&m.subject, "(No subject)")
    ))
}
fn toast(m: &Alert) -> Result<ToastNotification> {
    let doc = XmlDocument::new()?;
    doc.LoadXml(&HSTRING::from(xml(m)?))?;
    let toast = ToastNotification::CreateToastNotification(&doc)?;
    toast.SetTag(&HSTRING::from(format!("{:x}", m.seq)))?;
    Ok(toast)
}
fn fetch(agent: &ureq::Agent, token: &str, after: u64) -> Result<Page> {
    let mut res = agent
        .post("https://mqmr.bio/api/device-session/alerts")
        .header("Origin", "https://mqmr.bio")
        .header("Authorization", format!("Bearer {token}"))
        .send_json(serde_json::json!({"after":after}))?;
    if res.status() != 200 {
        return Err("Feed unavailable".into());
    }
    Ok(res.body_mut().with_config().limit(128 * 1024).read_json()?)
}
fn deliver(
    page: Page,
    after: &mut u64,
    path: &Path,
    show: impl Fn(&Alert) -> Result<()>,
) -> Result<bool> {
    let more = page.messages.len() == 25;
    for m in page.messages {
        if m.seq <= *after {
            continue;
        }
        show(&m)?;
        *after = m.seq;
        let tmp = path.with_extension("tmp");
        fs::write(&tmp, after.to_string())?;
        fs::rename(tmp, path)?;
    }
    Ok(more)
}
fn notifier() -> Result<ToastNotifier> {
    Ok(ToastNotificationManager::CreateToastNotifierWithId(
        &HSTRING::from(APP),
    )?)
}
// Register an ordinary Start menu app for protocol activation, without a COM server.
fn register() -> Result<()> {
    use windows::{
        Win32::{
            Storage::EnhancedStorage::{
                PKEY_AppUserModel_ID, PKEY_AppUserModel_ToastActivatorCLSID,
            },
            System::Com::{
                CLSCTX_INPROC_SERVER, CoCreateInstance, IPersistFile,
                StructuredStorage::{InitPropVariantFromCLSID, PROPVARIANT},
            },
            UI::Shell::{IShellLinkW, PropertiesSystem::IPropertyStore, ShellLink},
        },
        core::{GUID, Interface},
    };
    let programs = std::path::PathBuf::from(env::var_os("APPDATA").ok_or("Missing path")?)
        .join(r"Microsoft\Windows\Start Menu\Programs");
    let path = programs.join("MqR Inbox.lnk");
    unsafe {
        let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
        link.SetPath(&HSTRING::from(env::current_exe()?.as_path()))?;
        link.SetDescription(w!("MqR Inbox mail notifications"))?;
        let props: IPropertyStore = link.cast()?;
        props.SetValue(&PKEY_AppUserModel_ID, &PROPVARIANT::from(APP))?;
        let stub =
            InitPropVariantFromCLSID(&GUID::from_u128(0x27d83152_d0ba_4833_bbbd_d0e0bd30370a))?;
        props.SetValue(&PKEY_AppUserModel_ToastActivatorCLSID, &stub)?;
        props.Commit()?;
        link.cast::<IPersistFile>()?
            .Save(&HSTRING::from(path.as_path()), true)?;
    }
    Ok(())
}
fn run() -> Result<()> {
    let arg = env::args().nth(1).unwrap_or_default();
    if arg.is_empty() {
        unsafe {
            ShellExecuteW(
                None,
                w!("open"),
                w!("https://mqmr.bio/inbox.html"),
                None,
                None,
                SW_SHOWNORMAL,
            );
        }
    }
    unsafe {
        RoInitialize(RO_INIT_MULTITHREADED)?;
        windows::Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID(w!("MqR.Inbox"))?;
    }
    let dir = std::path::PathBuf::from(env::var_os("LOCALAPPDATA").ok_or("Missing path")?)
        .join("MqR Inbox");
    fs::create_dir_all(&dir)?;
    if arg == "--register" {
        return register();
    }
    if arg == "--pair" {
        return pair(&dir);
    }
    let token = credential()?;
    let agent = ureq::config::Config::builder()
        .tls_config(
            TlsConfig::builder()
                .provider(TlsProvider::NativeTls)
                .root_certs(RootCerts::PlatformVerifier)
                .build(),
        )
        .timeout_global(Some(Duration::from_secs(15)))
        .max_redirects(0)
        .build()
        .new_agent();
    if arg == "--check" {
        let log = dir.join("check.txt");
        fs::write(&log, "Connecting")?;
        if let Err(err) = fetch(&agent, &token, 9_007_199_254_740_991) {
            let reason = match err.downcast_ref::<ureq::Error>() {
                Some(ureq::Error::StatusCode(code)) => format!("HTTP {code}"),
                Some(e) => format!("Network error: {e}"),
                None => "Invalid service response".to_owned(),
            };
            fs::write(&log, reason)?;
            return Err(err);
        }
        fs::write(&log, "Connected. Checking Windows notification settings.")?;
        let channel = notifier().inspect_err(|e| {
            let _ = fs::write(&log, format!("Windows channel: {e}"));
        })?;
        let setting = channel.Setting().inspect_err(|e| {
            let _ = fs::write(&log, format!("Windows setting: {e}"));
        })?;
        fs::write(
            dir.join("check.txt"),
            format!("Connected. Windows notification setting: {}", setting.0),
        )?;
        return Ok(());
    }
    let _lock = match fs::OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(false)
        .share_mode(0)
        .open(dir.join("instance.lock"))
    {
        Ok(file) => file,
        Err(e) if e.raw_os_error() == Some(32) => return Ok(()),
        Err(e) => return Err(e.into()),
    };
    let path = dir.join("cursor");
    let mut after = match fs::read_to_string(&path) {
        Ok(s) => s.trim().parse()?,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => 0,
        Err(e) => return Err(e.into()),
    };
    let mut backoff = 10;
    loop {
        let result = fetch(&agent, &token, after).and_then(|page| {
            deliver(page, &mut after, &path, |m| {
                notifier()?.Show(&toast(m)?)?;
                Ok(())
            })
        });
        let wait = match result {
            Ok(more) => {
                backoff = 10;
                if more { 1 } else { 20 }
            }
            Err(_) => {
                backoff = (backoff * 2).min(180);
                backoff
            }
        };
        thread::sleep(Duration::from_secs(wait));
    }
}
fn main() {
    if run().is_err() {
        std::process::exit(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture(seq: u64) -> Alert {
        Alert {
            seq,
            id: "aaaaaaaa-1234-4321-abcd-123456789abc".into(),
            sender: "Alice & Bob".into(),
            subject: "<hello>\u{202e}".into(),
        }
    }
    #[test]
    fn windows_parses_notification_without_displaying_it() -> Result<()> {
        unsafe { RoInitialize(RO_INIT_MULTITHREADED)? };
        let mut m = fixture(1);
        let s = xml(&m)?;
        assert!(s.contains("Alice &amp; Bob") && s.contains("&lt;hello&gt;</text>"));
        assert!(s.contains(&format!("inbox.html#message={}", m.id)));
        toast(&m)?;
        m.id = "https://example.org".into();
        assert!(xml(&m).is_err());
        Ok(())
    }
    #[test]
    #[ignore = "Windows shell integration, run manually after registration"]
    fn silent_windows_delivery() -> Result<()> {
        unsafe {
            RoInitialize(RO_INIT_MULTITHREADED)?;
            windows::Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID(w!("MqR.Inbox"))?;
        }
        let history = ToastNotificationManager::History()?;
        let channel = notifier()?;
        let doc = XmlDocument::new()?;
        doc.LoadXml(windows::core::h!(r#"<toast activationType="protocol" launch="https://mqmr.bio/inbox.html"><visual><binding template="ToastGeneric"><text>MqR Inbox</text></binding></visual><audio silent="true"/></toast>"#))?;
        let note = ToastNotification::CreateToastNotification(&doc)?;
        note.SetTag(windows::core::h!("check"))?;
        note.SetGroup(windows::core::h!("setup"))?;
        note.SetSuppressPopup(true)?;
        channel.Show(&note)?;
        thread::sleep(Duration::from_millis(400));
        let items = history.GetHistoryWithId(&HSTRING::from(APP));
        history.RemoveGroupWithId(windows::core::h!("setup"), &HSTRING::from(APP))?;
        assert!(
            items?
                .into_iter()
                .any(|n| n.Tag().is_ok_and(|s| s == "check"))
        );
        Ok(())
    }
    #[test]
    fn resume_after_failure_without_repeating() -> Result<()> {
        let path = env::temp_dir().join(format!("mqr-test-{}", std::process::id()));
        let mut after = 3;
        let page = || Page {
            messages: vec![fixture(3), fixture(5), fixture(8)],
        };
        assert!(
            deliver(page(), &mut after, &path, |m| if m.seq == 8 {
                Err("offline".into())
            } else {
                Ok(())
            })
            .is_err()
        );
        assert_eq!(fs::read_to_string(&path)?, "5");
        deliver(page(), &mut after, &path, |m| {
            assert_eq!(m.seq, 8);
            Ok(())
        })?;
        assert_eq!(fs::read_to_string(&path)?, "8");
        fs::remove_file(path)?;
        Ok(())
    }
}
